export type UserRole =
  | 'PLATFORM_SUPER_ADMIN'
  | 'ORG_OWNER'
  | 'ADMIN'
  | 'MANAGER'
  | 'SALES_AGENT'
  | 'ANALYST'
  | 'READ_ONLY';

export type Permission =
  | 'LEADS_READ'
  | 'LEADS_WRITE'
  | 'DISCOVERY_RUN'
  | 'CAMPAIGNS_WRITE'
  | 'APPROVALS_READ'
  | 'APPROVALS_DECIDE'
  | 'OUTBOUND_EXECUTE'
  | 'EMAILS_WRITE'
  | 'CALLS_WRITE'
  | 'DEALS_WRITE'
  | 'TASKS_WRITE'
  | 'ANALYTICS_READ'
  | 'EXPORTS_RUN'
  | 'INTEGRATIONS_MANAGE'
  | 'BILLING_MANAGE'
  | 'TEAM_ADMIN'
  | 'PLATFORM_ADMIN';

export type ExecutionMode = 'DEMO' | 'LIVE';

export type LeadCategory =
  | 'BUYER'
  | 'SELLER'
  | 'INVESTOR'
  | 'PROPERTY_OWNER'
  | 'TENANT'
  | 'LANDLORD'
  | 'COMMERCIAL_BUYER'
  | 'COMMERCIAL_SELLER'
  | 'BROKER_PARTNER'
  | 'REFERRAL_PARTNER'
  | 'GENERAL_B2B';

export type LeadStage =
  | 'NEW'
  | 'ENRICHED'
  | 'QUALIFIED'
  | 'NURTURING'
  | 'MEETING_BOOKED'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST';

export type ConsentStatus = 'GRANTED' | 'PENDING' | 'OPTED_OUT' | 'UNSUBSCRIBED' | 'DO_NOT_CONTACT';

export type ChannelType = 'EMAIL' | 'CALL' | 'SMS' | 'WHATSAPP';

export type ApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'INVALIDATED'
  | 'EXPIRED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'FAILED';

export type ApprovalActionType =
  | 'EMAIL_SEND'
  | 'CALL_OUTBOUND'
  | 'SMS_SEND'
  | 'WHATSAPP_SEND'
  | 'CAMPAIGN_STEP_SEND'
  | 'BULK_OUTBOUND';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  title: string;
  avatarInitials: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  isSuperAdmin: boolean;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
  companyName?: string | null;
  industry?: string | null;
  website?: string | null;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface UpdateProfileInput {
  fullName: string;
  title?: string;
  city?: string;
  country?: string;
  phone?: string;
  companyName?: string;
  industry?: string;
  website?: string;
  onboardingCompleted?: boolean;
}

export interface WorkspaceSummary {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  slug: string;
  industryCode: string;
  industryName: string;
  timezone: string;
  locale: string;
  currency: string;
  role: UserRole;
  permissions: Permission[];
  isDemo: boolean;
  planCode: 'FREE_DEMO' | 'STARTER' | 'PROFESSIONAL' | 'BUSINESS' | 'ENTERPRISE';
  emergencyKillSwitch: boolean;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: UserProfile;
  activeWorkspace: WorkspaceSummary;
  workspaces: WorkspaceSummary[];
  demoMode: boolean;
}

export interface BuyerProfile {
  preferredLocation?: string;
  preferredNeighborhood?: string;
  propertyType?: string;
  minBudget?: number;
  maxBudget?: number;
  bedrooms?: number;
  bathrooms?: number;
  propertyAreaSqFt?: number;
  amenities?: string[];
  readyToMovePreference?: boolean;
  underConstructionPreference?: boolean;
  financingStatus?: 'PRE_APPROVED' | 'CASH_READY' | 'EXPLORING' | 'UNKNOWN';
  cashOrMortgagePreference?: 'CASH' | 'MORTGAGE' | 'HYBRID' | 'UNKNOWN';
  buyingTimeline?: string;
  intendedUse?: 'PRIMARY_RESIDENCE' | 'INVESTMENT' | 'SECOND_HOME' | 'COMMERCIAL';
  requirements?: string;
}

export interface SellerProfile {
  propertyLocation?: string;
  propertyType?: string;
  propertySizeSqFt?: number;
  expectedSalePrice?: number;
  estimatedMarketValue?: number | null;
  estimatedValueSource?: string | null;
  ownershipAuthorityStatus?: 'SOLE_OWNER' | 'CO_OWNER' | 'AUTHORIZED_REP' | 'UNVERIFIED';
  sellingMotivation?: string;
  desiredSellingTimeline?: string;
  occupancyStatus?: 'OWNER_OCCUPIED' | 'TENANT_OCCUPIED' | 'VACANT' | 'UNKNOWN';
  propertyListingStatus?: 'OFF_MARKET' | 'LISTED_EXCLUSIVE' | 'LISTED_OPEN' | 'UNDER_CONTRACT';
  documentationStatus?: 'READY' | 'PARTIAL' | 'PENDING_VERIFICATION';
}

export interface LeadScoreBreakdown {
  overallScore: number;
  priority: 'HOT' | 'WARM' | 'NURTURE' | 'LOW';
  dataCompleteness: number;
  budgetFit: number;
  locationFit: number;
  propertyPreferenceFit: number;
  readinessScore: number;
  intentScore: number;
  engagementScore: number;
  dataConfidence: number;
  explanation: string[];
  suggestedNextAction: string;
  humanOverridden: boolean;
  overrideReason?: string;
  scoredAt: string;
}

export interface Lead {
  id: string;
  workspaceId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  category: LeadCategory;
  stage: LeadStage;
  industryCode: string;
  sourceType: 'MANUAL' | 'CSV_IMPORT' | 'PUBLIC_DATASET' | 'DEMO_SYNTHETIC' | 'REFERRAL';
  sourceAttribution: string;
  dataConfidence: number;
  lastVerifiedAt: string | null;
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  contactPreferences: string[];
  consentStatus: ConsentStatus;
  consentSource: string;
  consentTimestamp: string | null;
  doNotContact: boolean;
  tags: string[];
  customFields: Record<string, string | number | boolean | null>;
  buyerProfile: BuyerProfile | null;
  sellerProfile: SellerProfile | null;
  score: LeadScoreBreakdown;
  aiSummary: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  type: 'NOTE' | 'SCORE_UPDATED' | 'EMAIL_DRAFTED' | 'APPROVAL_REQUESTED' | 'APPROVAL_DECIDED' | 'EXECUTION' | 'CALL_LOGGED' | 'STAGE_CHANGED' | 'CONSENT_UPDATED' | 'MEETING_BOOKED';
  title: string;
  description: string;
  actorName: string;
  executionMode: ExecutionMode;
  createdAt: string;
}

export interface ApprovalRequest {
  id: string;
  workspaceId: string;
  leadId: string;
  leadName: string;
  actionType: ApprovalActionType;
  channel: ChannelType;
  recipientAddress: string;
  contactSource: string;
  consentStatus: ConsentStatus;
  suppressionBlocked: boolean;
  subject: string | null;
  content: string;
  aiRationale: string;
  riskWarnings: string[];
  payloadHash: string;
  payloadVersion: number;
  status: ApprovalStatus;
  requestedByName: string;
  approvedByName: string | null;
  decisionComment: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  executedAt: string | null;
  executionMode: ExecutionMode;
  providerResult: string | null;
}

export interface ConversationThread {
  id: string;
  workspaceId: string;
  leadId: string;
  leadName: string;
  channel: ChannelType;
  subject: string;
  status: 'OPEN' | 'CLOSED' | 'NEEDS_REVIEW';
  unreadCount: number;
  assignedToName: string | null;
  aiSummary: string | null;
  intentClassification: string | null;
  suggestedReply: string | null;
  labels: string[];
  isSimulated: boolean;
  lastMessageAt: string;
  messages: ConversationMessage[];
}

export interface ConversationMessage {
  id: string;
  threadId: string;
  direction: 'INBOUND' | 'OUTBOUND';
  channel: ChannelType;
  sender: string;
  recipient: string;
  subject: string | null;
  body: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'SIMULATED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'BOUNCED';
  isSimulated: boolean;
  createdAt: string;
}

export interface CallRecord {
  id: string;
  workspaceId: string;
  leadId: string;
  leadName: string;
  direction: 'INBOUND' | 'OUTBOUND';
  phoneNumber: string;
  provider: 'LocalMockTelephonyProvider' | 'TwilioAdapter' | 'ExotelAdapter';
  status: 'DRAFT_SCRIPT' | 'PENDING_APPROVAL' | 'APPROVED' | 'SIMULATED_COMPLETED' | 'COMPLETED' | 'FAILED' | 'NO_ANSWER';
  durationSeconds: number;
  script: string;
  transcript: string | null;
  aiSummary: string | null;
  nextActionSuggestion: string | null;
  outcome: string | null;
  consentMetadata: string;
  approvalId: string | null;
  isSimulated: boolean;
  scheduledAt: string | null;
  createdAt: string;
}

export interface PropertyListing {
  id: string;
  workspaceId: string;
  title: string;
  propertyType: string;
  location: string;
  neighborhood: string;
  price: number;
  areaSqFt: number;
  bedrooms: number | null;
  bathrooms: number | null;
  status: 'ACTIVE' | 'UNDER_OFFER' | 'SOLD' | 'OFF_MARKET';
  listingSide: 'SELLER_REPRESENTATION' | 'BUYER_REQUIREMENT' | 'INVENTORY';
  ownerLeadId: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface Deal {
  id: string;
  workspaceId: string;
  pipelineId: string;
  pipelineName: string;
  stageId: string;
  stageName: string;
  title: string;
  value: number;
  probability: number;
  expectedCloseDate: string | null;
  leadId: string;
  leadName: string;
  propertyId: string | null;
  propertyTitle: string | null;
  ownerName: string;
  winLossReason: string | null;
  isDemo: boolean;
  updatedAt: string;
}

export interface Pipeline {
  id: string;
  workspaceId: string;
  name: string;
  verticalType: 'BUYER' | 'SELLER' | 'GENERAL';
  stages: { id: string; name: string; position: number; color: string }[];
}

export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  goal: string;
  targetCategory: LeadCategory | 'ALL';
  channel: ChannelType;
  status: 'DRAFT' | 'AWAITING_APPROVAL' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ARCHIVED';
  timezone: string;
  quietHoursStart: string;
  quietHoursEnd: string;
  dailyLimit: number;
  testMode: boolean;
  enrolledCount: number;
  pendingApprovalCount: number;
  simulatedSendCount: number;
  liveSendCount: number;
  steps: {
    id: string;
    stepOrder: number;
    delayHours: number;
    channel: ChannelType;
    subjectTemplate: string;
    bodyTemplate: string;
    requiresHumanApproval: true;
  }[];
  createdAt: string;
}

export interface TaskItem {
  id: string;
  workspaceId: string;
  leadId: string | null;
  leadName: string | null;
  title: string;
  description: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
  dueAt: string;
  assignedToName: string;
  recurringRule: string | null;
}

export interface MeetingEvent {
  id: string;
  workspaceId: string;
  leadId: string | null;
  leadName: string | null;
  title: string;
  startAt: string;
  endAt: string;
  timezone: string;
  attendees: string[];
  locationOrLink: string;
  status: 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'COMPLETED';
  notes: string;
  provider: 'LocalMockCalendarProvider' | 'GoogleCalendarAdapter' | 'MicrosoftCalendarAdapter';
  isSimulated: boolean;
}

export interface WorkflowDefinition {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  status: 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'DISABLED';
  version: number;
  nodes: {
    id: string;
    type: 'TRIGGER' | 'CONDITION' | 'ACTION' | 'DELAY' | 'BRANCH' | 'HUMAN_APPROVAL' | 'END';
    label: string;
    config: Record<string, string>;
    x: number;
    y: number;
  }[];
  edges: { id: string; source: string; target: string; label?: string }[];
  lastExecutedAt: string | null;
}

export interface AgentRun {
  id: string;
  workspaceId: string;
  agentType:
    | 'RESEARCH_AGENT'
    | 'LEAD_DISCOVERY_AGENT'
    | 'LEAD_ENRICHMENT_AGENT'
    | 'LEAD_QUALIFICATION_AGENT'
    | 'OUTREACH_WRITER_AGENT'
    | 'EMAIL_REPLY_INTELLIGENCE_AGENT'
    | 'SALES_ASSISTANT_AGENT'
    | 'CALLING_INTELLIGENCE_AGENT'
    | 'WORKFLOW_ASSISTANT_AGENT'
    | 'ANALYTICS_ASSISTANT_AGENT';
  provider: 'LocalMockAIProvider' | 'OllamaAIProvider';
  promptVersion: string;
  status: 'COMPLETED' | 'FAILED';
  inputSummary: string;
  outputJson: Record<string, unknown>;
  tokenBudget: number;
  tokensUsed: number;
  durationMs: number;
  isSimulated: boolean;
  createdAt: string;
}

export interface IntegrationStatus {
  id: string;
  providerCode: string;
  displayName: string;
  category: 'EMAIL' | 'CALENDAR' | 'TELEPHONY' | 'MESSAGING' | 'AI' | 'STORAGE' | 'CRM_IMPORT' | 'WHATSAPP' | 'CALL' | 'DISCOVERY';
  status: 'CONNECTED' | 'DISCONNECTED' | 'PENDING' | 'FAILED' | 'DEMO' | 'NOT_CONFIGURED' | 'UNAVAILABLE';
  isExternalLive: boolean;
  lastSyncAt: string | null;
  healthMessage: string;
  adapterClass?: string;
  requiredEnvVars?: string[];
  senderIdentity?: string | null;
}

export interface NotificationItem {
  id: string;
  workspaceId: string;
  type: 'NEW_LEAD' | 'ASSIGNMENT' | 'APPROVAL_PENDING' | 'APPROVAL_RESULT' | 'NEW_REPLY' | 'CALL_RESULT' | 'MEETING_REMINDER' | 'TASK_REMINDER' | 'WORKFLOW_FAILURE' | 'INTEGRATION_ALERT';
  title: string;
  body: string;
  deepLink: string;
  read: boolean;
  isSimulated: boolean;
  createdAt: string;
}

export interface IndustryConfig {
  industryCode: string;
  industryName: string;
  leadCategories: LeadCategory[];
  customFields: {
    key: string;
    label: string;
    type: 'TEXT' | 'NUMBER' | 'SELECT' | 'BOOLEAN';
    required: boolean;
    options?: string[];
  }[];
  scoringWeights: {
    dataCompleteness: number;
    budgetFit: number;
    locationFit: number;
    readiness: number;
    engagement: number;
  };
  pipelineStages: string[];
  outreachTemplates: {
    id: string;
    name: string;
    channel: ChannelType;
    category: LeadCategory | 'ALL';
    subject: string;
    body: string;
  }[];
}

export interface AnalyticsOverview {
  executionModeBreakdown: {
    demoLeads: number;
    liveLeads: number;
    demoSimulatedEmails: number;
    liveSentEmails: number;
    demoSimulatedCalls: number;
    liveCompletedCalls: number;
  };
  leads: {
    total: number;
    qualified: number;
    buyers: number;
    sellers: number;
    investorsAndOthers: number;
    avgScore: number;
    avgCompleteness: number;
    suppressedCount: number;
  };
  approvals: {
    pending: number;
    approved: number;
    rejected: number;
    invalidated: number;
    completed: number;
    failed: number;
  };
  sales: {
    totalPipelineValue: number;
    weightedForecastValue: number;
    openDeals: number;
    wonDeals: number;
    meetingsScheduled: number;
  };
  ai: {
    totalAgentRuns: number;
    activeProvider: string;
  };
  bySource: { source: string; count: number }[];
  byStage: { stage: string; count: number }[];
}

export interface DiscoverySearchRequest {
  industryCode: string;
  country: string;
  state: string;
  city: string;
  area: string;
  category: LeadCategory;
  propertyType?: string;
  minBudget?: number;
  maxBudget?: number;
  timeline?: string;
  language?: string;
}

export interface DiscoveryCandidate {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  city: string;
  area: string;
  category: LeadCategory;
  propertyType: string;
  budgetDisplay: string;
  sourceAttribution: string;
  sourceType: 'DEMO_SYNTHETIC' | 'PUBLIC_DATASET';
  dataConfidence: number;
  lastVerifiedAt: string;
  duplicateOfLeadId: string | null;
  notes: string;
}

export interface BillingOverview {
  planCode: WorkspaceSummary['planCode'];
  planName: string;
  subscriptionState: 'DEMO_ACTIVE' | 'TRIAL' | 'ACTIVE';
  billingAdapter: 'LocalNoChargeBillingAdapter';
  note: string;
  quotas: {
    seatsUsed: number;
    seatsLimit: number;
    leadsUsed: number;
    leadsLimit: number;
    campaignsUsed: number;
    campaignsLimit: number;
    aiRunsUsed: number;
    aiRunsLimit: number;
  };
  availablePlans: {
    code: WorkspaceSummary['planCode'];
    name: string;
    monthlyDisplayPrice: string;
    seatsLimit: number;
    leadsLimit: number;
    campaignsLimit: number;
    aiRunsLimit: number;
    highlights: string[];
  }[];
}
