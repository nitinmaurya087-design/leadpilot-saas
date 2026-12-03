import type {
  AgentRun,
  AnalyticsOverview,
  ApprovalRequest,
  AuthSession,
  BillingOverview,
  CallRecord,
  Campaign,
  ChannelType,
  ConversationThread,
  Deal,
  DiscoveryCandidate,
  DiscoverySearchRequest,
  IndustryConfig,
  IntegrationStatus,
  Lead,
  LeadActivity,
  LeadCategory,
  LeadStage,
  MeetingEvent,
  NotificationItem,
  Pipeline,
  PropertyListing,
  TaskItem,
  UpdateProfileInput,
  UserRole,
  WorkflowDefinition,
  WorkspaceSummary,
} from '@leadpilot/shared-types';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getToken: () => string | null;
  getRefreshToken?: () => string | null;
  onSessionRefreshed?: (session: AuthSession) => void;
  onUnauthorized?: () => void;
}

export class LeadPilotApiClient {
  private readonly baseUrl: string;
  private readonly getToken: () => string | null;
  private readonly getRefreshToken?: () => string | null;
  private readonly onSessionRefreshed?: (session: AuthSession) => void;
  private readonly onUnauthorized?: () => void;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.getToken = config.getToken;
    this.getRefreshToken = config.getRefreshToken;
    this.onSessionRefreshed = config.onSessionRefreshed;
    this.onUnauthorized = config.onUnauthorized;
  }

  private async tryRefreshAccessToken(): Promise<string | null> {
    const rt = this.getRefreshToken?.();
    if (!rt) return null;
    if (this.refreshPromise) return this.refreshPromise;
    this.refreshPromise = (async () => {
      try {
        const res = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: rt }),
        });
        if (!res.ok) return null;
        const nextSession = (await res.json()) as AuthSession;
        this.onSessionRefreshed?.(nextSession);
        return nextSession.accessToken;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();
    return this.refreshPromise;
  }

  private async request<T>(
    path: string,
    options: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> } = {},
    retried = false
  ): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });

    if (res.status === 401 && !retried && !path.startsWith('/auth/')) {
      const refreshedToken = await this.tryRefreshAccessToken();
      if (refreshedToken) {
        return this.request<T>(
          path,
          {
            ...options,
            headers: {
              ...(options.headers ?? {}),
              Authorization: `Bearer ${refreshedToken}`,
            },
          },
          true
        );
      }
    }

    if (res.status === 401 && this.onUnauthorized) {
      this.onUnauthorized();
    }

    const text = await res.text();
    let data: { message?: string; code?: string; details?: unknown } | null = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }

    if (!res.ok) {
      throw new ApiError(
        data?.message ?? `Request failed (${res.status})`,
        res.status,
        data?.code ?? 'HTTP_ERROR',
        data?.details
      );
    }

    return data as T;
  }

  // Health
  health() {
    return this.request<{
      status: string;
      mode: string;
      demoMode: boolean;
      allowExternalOutbound: boolean;
      ollamaAvailable: boolean;
      database: string;
    }>('/health');
  }

  // Auth
  login(email: string, password: string) {
    return this.request<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  signup(payload: { fullName: string; email: string; password: string; organizationName: string; industryCode: string }) {
    return this.request<AuthSession>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  me() {
    return this.request<AuthSession>('/auth/me');
  }

  switchWorkspace(workspaceId: string) {
    return this.request<AuthSession>('/auth/switch-workspace', {
      method: 'POST',
      body: JSON.stringify({ workspaceId }),
    });
  }

  // Leads
  listLeads(params?: { search?: string; category?: string; stage?: string; page?: number; pageSize?: number }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category) qs.set('category', params.category);
    if (params?.stage) qs.set('stage', params.stage);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
    const q = qs.toString();
    return this.request<{ items: Lead[]; total: number; page: number; pageSize: number }>(`/leads${q ? `?${q}` : ''}`);
  }

  getLead(id: string) {
    return this.request<{ lead: Lead; activities: LeadActivity[]; approvals: ApprovalRequest[]; deals: Deal[] }>(`/leads/${id}`);
  }

  createLead(payload: Partial<Lead> & { fullName: string; category: LeadCategory }) {
    return this.request<Lead>('/leads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateLead(id: string, payload: Partial<Lead> & { assignedAgentId?: string; assignedAgentName?: string; tags?: string[]; customFields?: Record<string, unknown> }) {
    return this.request<Lead>(`/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  addLeadNote(id: string, content: string) {
    return this.request<LeadActivity>(`/leads/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  scoreLead(id: string, override?: { overallScore: number; reason: string }) {
    return this.request<Lead>(`/leads/${id}/score`, {
      method: 'POST',
      body: JSON.stringify(override ?? {}),
    });
  }

  unsubscribeLead(id: string, reason?: string) {
    return this.request<Lead>(`/leads/${id}/unsubscribe`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason ?? 'User requested opt-out' }),
    });
  }

  importCsvLeads(rows: Array<Record<string, string>>) {
    return this.request<{ importedCount: number; duplicateCount: number; errors: Array<{ row: number; message: string }>; leads: Lead[] }>('/leads/import-csv', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
  }

  // Discovery
  searchDiscovery(payload: DiscoverySearchRequest) {
    return this.request<{
      jobId: string;
      configured?: boolean;
      provider?: string;
      mode: string;
      message?: string;
      requiredCredentials?: string[];
      candidates: DiscoveryCandidate[];
    }>('/discovery/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  importDiscoveryCandidate(candidateId: string) {
    return this.request<Lead>(`/discovery/candidates/${candidateId}/import`, {
      method: 'POST',
    });
  }

  // Approvals & Outbound Gate
  listApprovals(status?: string) {
    return this.request<{ items: ApprovalRequest[] }>(`/approvals${status ? `?status=${encodeURIComponent(status)}` : ''}`);
  }

  createApprovalDraft(payload: {
    leadId: string;
    channel: ChannelType;
    actionType: ApprovalRequest['actionType'];
    recipientAddress: string;
    subject?: string;
    content: string;
    aiRationale?: string;
  }) {
    return this.request<ApprovalRequest>('/approvals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  editApprovalPayload(id: string, payload: { recipientAddress?: string; channel?: ChannelType; subject?: string; content: string }) {
    return this.request<ApprovalRequest>(`/approvals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  decideApproval(id: string, decision: 'APPROVE' | 'REJECT', comment?: string) {
    return this.request<ApprovalRequest>(`/approvals/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision, comment }),
    });
  }

  executeApproval(id: string, idempotencyKey: string) {
    return this.request<ApprovalRequest>(`/approvals/${id}/execute`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({}),
    });
  }

  // Public Inquiries (Website Contact & Book Demo)
  submitPublicInquiry(payload: {
    inquiryType: 'CONTACT' | 'BOOK_DEMO' | 'SUPPORT';
    fullName: string;
    email: string;
    industry?: string;
    subject?: string;
    message?: string;
    workflowGoals?: string;
    sourcePage?: string;
    website?: string;
  }) {
    return this.request<{ id: string; inquiryType: string; status: string; createdAt: string; message?: string }>('/public/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // AI Studio & Specialist Agents
  getAiStatus() {
    return this.request<{
      enabled: boolean;
      reachable: boolean;
      baseUrl: string;
      configuredModel: string;
      installedModels: string[];
      error: string | null;
    }>('/agents/status');
  }

  generateAiEmailDraft(payload: { leadId: string; channel?: 'EMAIL' | 'WHATSAPP'; tone: 'FORMAL' | 'PROFESSIONAL' | 'FRIENDLY'; goal: string; templateId?: string }) {
    return this.request<{
      subject: string;
      body: string;
      rationale: string;
      missingDataWarnings: string[];
      provider: string;
      model?: string;
      tokensUsed?: number;
      isSimulated: boolean;
      agentRunId: string;
    }>('/agents/email-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  rewriteAiDraft(payload: { channel?: 'EMAIL' | 'WHATSAPP'; mode: 'SHORTEN' | 'IMPROVE'; subject?: string; content: string; goal?: string }) {
    return this.request<{
      subject: string;
      body: string;
      rationale: string;
      provider: string;
      model?: string;
      tokensUsed?: number;
      isSimulated: boolean;
      agentRunId: string;
    }>('/agents/rewrite-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  generateLeadInsights(leadId: string) {
    return this.request<{
      summary: string;
      qualificationAssessment?: string;
      buyerOrSellerInsights?: string;
      followUpRecommendation?: string;
      nextBestAction?: string;
      missingInformation?: string[];
      provider: string;
      tokensUsed: number;
      agentRunId: string;
      isSimulated: boolean;
    }>(`/agents/lead-insights/${leadId}`, {
      method: 'POST',
    });
  }

  runAgent(agentType: AgentRun['agentType'], leadId?: string, promptInput?: string) {
    return this.request<AgentRun>('/agents/run', {
      method: 'POST',
      body: JSON.stringify({ agentType, leadId, promptInput }),
    });
  }

  listAgentRuns() {
    return this.request<{ items: AgentRun[] }>('/agents/runs');
  }

  // Inbox & Conversations
  listConversations() {
    return this.request<{ items: ConversationThread[] }>('/conversations');
  }

  simulateInboundReply(leadId: string, body: string, channel: ChannelType = 'EMAIL') {
    return this.request<ConversationThread>('/conversations/simulate-reply', {
      method: 'POST',
      body: JSON.stringify({ leadId, body, channel }),
    });
  }

  // Calling
  listCalls() {
    return this.request<{ items: CallRecord[] }>('/calls');
  }

  prepareCall(payload: { leadId: string; scheduledAt?: string }) {
    return this.request<{ call: CallRecord; approval: ApprovalRequest }>('/calls/prepare', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Pipelines, Deals, Properties
  listPipelines() {
    return this.request<{ pipelines: Pipeline[]; deals: Deal[]; properties: PropertyListing[] }>('/pipelines');
  }

  moveDealStage(dealId: string, stageId: string) {
    return this.request<Deal>(`/deals/${dealId}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stageId }),
    });
  }

  createDeal(payload: { title: string; leadId: string; pipelineId: string; stageId: string; value: number; probability?: number }) {
    return this.request<Deal>('/deals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Campaigns
  listCampaigns() {
    return this.request<{ items: Campaign[] }>('/campaigns');
  }

  createCampaign(payload: { name: string; goal: string; targetCategory: LeadCategory | 'ALL'; channel: ChannelType; subjectTemplate: string; bodyTemplate: string }) {
    return this.request<Campaign>('/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  generateCampaignApprovals(campaignId: string) {
    return this.request<{ createdApprovals: number; campaign: Campaign }>(`/campaigns/${campaignId}/generate-approvals`, {
      method: 'POST',
    });
  }

  // Workflows
  listWorkflows() {
    return this.request<{ items: WorkflowDefinition[] }>('/workflows');
  }

  toggleWorkflowStatus(id: string, status: WorkflowDefinition['status']) {
    return this.request<WorkflowDefinition>(`/workflows/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  // Tasks & Meetings
  listTasksAndMeetings() {
    return this.request<{ tasks: TaskItem[]; meetings: MeetingEvent[] }>('/tasks-meetings');
  }

  createTask(payload: { title: string; description?: string; priority: TaskItem['priority']; dueAt: string; leadId?: string }) {
    return this.request<TaskItem>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  toggleTask(id: string, status: TaskItem['status']) {
    return this.request<TaskItem>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  createMeeting(payload: { title: string; leadId?: string; startAt: string; endAt: string; locationOrLink?: string; notes?: string }) {
    return this.request<MeetingEvent>('/meetings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Analytics, Industry, Team, Integrations, Billing, Notifications, Admin
  getAnalytics() {
    return this.request<AnalyticsOverview>('/analytics');
  }

  getIndustryConfig() {
    return this.request<IndustryConfig>('/industries/current');
  }

  updateIndustryConfig(payload: Partial<IndustryConfig>) {
    return this.request<IndustryConfig>('/industries/current', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  listTeam() {
    return this.request<{
      members: Array<{ id: string; userId: string; fullName: string; email: string; role: UserRole; status: 'ACTIVE' | 'DEACTIVATED'; joinedAt: string }>;
      invitations: Array<{ id: string; email: string; role: UserRole; status: 'PENDING' | 'ACCEPTED'; createdAt: string }>;
    }>('/team');
  }

  inviteMember(email: string, role: UserRole) {
    return this.request<{ id: string; email: string; role: UserRole; status: string }>('/team/invite', {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    });
  }

  listIntegrations() {
    return this.request<{ items: IntegrationStatus[] }>('/integrations');
  }

  getBilling() {
    return this.request<BillingOverview>('/billing');
  }

  switchDemoPlan(planCode: WorkspaceSummary['planCode']) {
    return this.request<BillingOverview>('/billing/demo-plan', {
      method: 'POST',
      body: JSON.stringify({ planCode }),
    });
  }

  listNotifications() {
    return this.request<{ items: NotificationItem[] }>('/notifications');
  }

  markNotificationRead(id: string) {
    return this.request<NotificationItem>(`/notifications/${id}/read`, {
      method: 'POST',
    });
  }

  getAdminOverview() {
    return this.request<{
      tenants: Array<{ id: string; organizationName: string; workspaceName: string; industryCode: string; status: 'ACTIVE' | 'SUSPENDED'; leadCount: number; emergencyKillSwitch: boolean }>;
      auditLogs: Array<{ id: string; actorEmail: string; action: string; resourceType: string; resourceId: string; workspaceId: string; createdAt: string }>;
      systemHealth: { status: string; aiProvider: string; externalOutboundEnabled: boolean };
    }>('/admin/overview');
  }

  toggleKillSwitch(workspaceId: string, enabled: boolean) {
    return this.request<{ workspaceId: string; emergencyKillSwitch: boolean }>('/admin/kill-switch', {
      method: 'POST',
      body: JSON.stringify({ workspaceId, enabled }),
    });
  }

  logout() {
    return this.request<{ revoked: boolean }>('/auth/logout', { method: 'POST' });
  }

  refreshSession(refreshToken: string) {
    return this.request<AuthSession>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  }

  forgotPassword(email: string) {
    return this.request<{ accepted: boolean; simulated?: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  resetPassword(token: string, newPassword: string) {
    return this.request<{ reset: boolean; message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  }

  updateProfile(payload: UpdateProfileInput) {
    return this.request<AuthSession['user']>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  deleteLead(id: string) {
    return this.request<{ deleted: boolean; id: string }>(`/leads/${id}`, { method: 'DELETE' });
  }

  listDuplicates() {
    return this.request<{ clusters: Array<{ matchKey: string; leadIds: string[]; fullNames: string[] }> }>('/leads/duplicates');
  }

  mergeLeads(primaryLeadId: string, duplicateLeadId: string) {
    return this.request<Lead>('/leads/merge', {
      method: 'POST',
      body: JSON.stringify({ primaryLeadId, duplicateLeadId }),
    });
  }

  getApprovalHistory(id: string) {
    return this.request<{
      versions: Array<{ payloadVersion: number; payloadHash: string; recipientAddress: string; channel: string; subject: string | null; content: string; createdAt: string }>;
      decisions: Array<{ decision: string; actorName: string; payloadHash: string; comment: string | null; decidedAt: string }>;
    }>(`/approvals/${id}/history`);
  }

  updateCampaignStatus(id: string, status: Campaign['status']) {
    return this.request<Campaign>(`/campaigns/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  listProperties() {
    return this.request<{ items: PropertyListing[] }>('/properties');
  }

  createProperty(payload: { title: string; propertyType?: string; location: string; neighborhood: string; price: number; areaSqFt: number; bedrooms?: number; bathrooms?: number }) {
    return this.request<PropertyListing>('/properties', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listMatches() {
    return this.request<{
      matches: Array<{ leadId: string; leadName: string; propertyId: string; propertyTitle: string; propertyPrice: number; fitScore: number; reasons: string[] }>;
    }>('/matches');
  }

  exportComplianceBundle() {
    return this.request<{
      exportJobId: string;
      workspaceId: string;
      generatedAt: string;
      leadCount: number;
      leads: Lead[];
      auditEventCount: number;
    }>('/compliance/export');
  }

  requestLeadDeletion(leadId: string, reason?: string) {
    return this.request<{ requestId: string; leadId: string; status: string }>(`/compliance/delete-lead/${leadId}`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason ?? 'User erasure request' }),
    });
  }

  // Operational Extensions: Global Search, Templates, Workflow Execution/Retry, Notification Prefs, Integration Config
  globalSearch(q: string) {
    return this.request<{
      leads: Array<{ id: string; fullName: string; category: string; subtitle: string }>;
      properties: Array<{ id: string; title: string; location: string; price: number }>;
      deals: Array<{ id: string; title: string; value: number }>;
      campaigns: Array<{ id: string; name: string; status: string }>;
    }>(`/search?q=${encodeURIComponent(q)}`);
  }

  listTemplates() {
    return this.request<{
      items: Array<{
        id: string;
        workspaceId: string;
        name: string;
        channel: ChannelType;
        leadCategory: string;
        subjectTemplate?: string;
        bodyTemplate: string;
        createdAt: string;
      }>;
    }>('/templates');
  }

  createTemplate(payload: { name: string; channel?: ChannelType; leadCategory?: string; subjectTemplate?: string; bodyTemplate: string }) {
    return this.request<{
      id: string;
      workspaceId: string;
      name: string;
      channel: ChannelType;
      leadCategory: string;
      subjectTemplate?: string;
      bodyTemplate: string;
      createdAt: string;
    }>('/templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  executeWorkflow(workflowId: string, simulateFailure = false) {
    return this.request<{ id: string; workspaceId: string; workflowId: string; workflowName: string; status: string; startedAt: string }>(
      `/workflows/${workflowId}/execute`,
      {
        method: 'POST',
        body: JSON.stringify({ simulateFailure }),
      },
    );
  }

  listWorkflowExecutions(workflowId: string) {
    return this.request<{
      items: Array<{ id: string; workspaceId: string; workflowId: string; workflowName: string; status: string; startedAt: string }>;
    }>(`/workflows/${workflowId}/executions`);
  }

  retryWorkflowExecution(execId: string) {
    return this.request<{ id: string; workspaceId: string; workflowId: string; workflowName: string; status: string; startedAt: string }>(
      `/workflows/executions/${execId}/retry`,
      { method: 'POST' },
    );
  }

  getNotificationPreferences() {
    return this.request<Record<string, unknown>>('/notifications/preferences');
  }

  updateNotificationPreferences(prefs: Record<string, unknown>) {
    return this.request<Record<string, unknown>>('/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    });
  }

  getIntegrationOAuthConfig(providerCode: string) {
    return this.request<{
      provider: string;
      providerCode?: string;
      displayName?: string;
      configured: boolean;
      enabled?: boolean;
      oauthConfigured?: boolean;
      protocol: string;
      requiredEnvVars: string[];
      missingEnvVars?: string[];
      scopes: string[];
      redirectPath: string;
      redirectUri?: string;
      senderIdentity?: string | null;
      connectedEmail?: string | null;
      hasRefreshToken?: boolean;
      setupInstructions?: string;
      lastTestStatus?: string | null;
      lastTestMessage?: string | null;
    }>(`/integrations/${providerCode}/oauth-config`);
  }

  authorizeGmailOAuth() {
    return this.request<{
      configured: boolean;
      authorizationUrl?: string;
      redirectUri?: string;
      scopes?: string[];
      missingEnvVars?: string[];
      message?: string;
    }>('/integrations/gmail_oauth/authorize');
  }

  disconnectGmailOAuth() {
    return this.request<{ disconnected: boolean; providerCode: string; status: string }>('/integrations/gmail_oauth/disconnect', {
      method: 'POST',
    });
  }

  saveIntegrationConfig(providerCode: string, payload: { enabled: boolean; senderIdentity?: string; credentials: Record<string, string> }) {
    return this.request<Record<string, unknown>>(`/integrations/${providerCode}/config`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  testIntegrationConnection(providerCode: string) {
    return this.request<{ ok: boolean; providerCode: string; message: string }>(`/integrations/${providerCode}/test`, {
      method: 'POST',
    });
  }

  toggleIntegration(providerCode: string) {
    return this.request<{
      id: string;
      providerCode: string;
      displayName: string;
      status: string;
      healthMessage: string;
      isExternalLive: boolean;
    }>(`/integrations/${providerCode}/toggle`, {
      method: 'POST',
    });
  }
}

export type { LeadStage };
