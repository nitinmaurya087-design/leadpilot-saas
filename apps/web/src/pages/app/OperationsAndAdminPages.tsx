import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Bot, Download, Plug, ShieldAlert, Sliders, Users } from 'lucide-react';
import type { AgentRun, UserRole, WorkspaceSummary } from '@leadpilot/shared-types';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, ErrorState, LoadingState, SimpleBarChart, StatCard } from '../../components/ui';

export function AnalyticsPage() {
  const { api, session } = useAuth();
  const q = useQuery({
    queryKey: ['analytics', session?.activeWorkspace.id],
    queryFn: () => api.getAnalytics(),
  });

  if (q.isLoading) return <LoadingState label="Computing analytics..." />;
  if (q.error) return <ErrorState message={(q.error as Error).message} />;
  const data = q.data!;

  function exportReport() {
    const csv = `metric,mode,value\ndemoLeads,DEMO,${data.executionModeBreakdown.demoLeads}\nliveLeads,LIVE,${data.executionModeBreakdown.liveLeads}\ndemoSimulatedEmails,DEMO,${data.executionModeBreakdown.demoSimulatedEmails}\nliveSentEmails,LIVE,${data.executionModeBreakdown.liveSentEmails}\ndemoSimulatedCalls,DEMO,${data.executionModeBreakdown.demoSimulatedCalls}\nliveCompletedCalls,LIVE,${data.executionModeBreakdown.liveCompletedCalls}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leadpilot-analytics-${session?.activeWorkspace.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics &amp; Reporting</h1>
          <p className="text-sm text-[#A1A1A1] mt-1">
            Strict DEMO vs LIVE separation: simulated events are never counted as live sends, calls, or revenue.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={exportReport}>
          <Download className="h-3.5 w-3.5" /> Export CSV Report
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Simulated Emails (DEMO)" value={data.executionModeBreakdown.demoSimulatedEmails} badge="DEMO" tone="warning" />
        <StatCard label="Live Sent Emails (REAL)" value={data.executionModeBreakdown.liveSentEmails} badge="LIVE" tone="success" />
        <StatCard label="Simulated Calls (DEMO)" value={data.executionModeBreakdown.demoSimulatedCalls} badge="DEMO" tone="warning" />
        <StatCard label="Suppressed / Opt-Out Leads" value={data.leads.suppressedCount} badge="COMPLIANCE" tone="danger" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Lead Sources">
          <SimpleBarChart title="Distribution by Source" data={data.bySource.map((s) => ({ label: s.source, value: s.count }))} />
        </Card>
        <Card title="Approval Gate Telemetry">
          <SimpleBarChart
            title="Approval Status Counts"
            data={[
              { label: 'Pending', value: data.approvals.pending },
              { label: 'Approved', value: data.approvals.approved },
              { label: 'Completed (Demo)', value: data.approvals.completed },
              { label: 'Invalidated', value: data.approvals.invalidated },
              { label: 'Rejected', value: data.approvals.rejected },
              { label: 'Failed', value: data.approvals.failed },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}

const AGENT_TYPES: AgentRun['agentType'][] = [
  'RESEARCH_AGENT',
  'LEAD_DISCOVERY_AGENT',
  'LEAD_ENRICHMENT_AGENT',
  'LEAD_QUALIFICATION_AGENT',
  'OUTREACH_WRITER_AGENT',
  'EMAIL_REPLY_INTELLIGENCE_AGENT',
  'SALES_ASSISTANT_AGENT',
  'CALLING_INTELLIGENCE_AGENT',
  'WORKFLOW_ASSISTANT_AGENT',
  'ANALYTICS_ASSISTANT_AGENT',
];

export function AgentsPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [selectedAgent, setSelectedAgent] = useState<AgentRun['agentType']>('LEAD_QUALIFICATION_AGENT');
  const [promptInput, setPromptInput] = useState('Evaluate top priority buyer readiness');

  const runsQ = useQuery({
    queryKey: ['agent-runs', session?.activeWorkspace.id],
    queryFn: () => api.listAgentRuns(),
  });
  const leadsQ = useQuery({
    queryKey: ['leads', session?.activeWorkspace.id],
    queryFn: () => api.listLeads(),
  });

  const runMut = useMutation({
    mutationFn: () => api.runAgent(selectedAgent, leadsQ.data?.items[0]?.id, promptInput),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['agent-runs'] });
      notify(`${res.agentType} completed via ${res.provider}`, 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">10 Specialist AI Agents</h1>
        <p className="text-sm text-[#A1A1A1] mt-1">
          Structured schemas, prompt-injection filtering, token budgets, and immutable execution traces.
        </p>
      </div>

      <Card title="Run Specialist Agent">
        <div className="grid gap-3 sm:grid-cols-3 items-end">
          <div>
            <label htmlFor="ag-type" className="block text-xs text-[#D4D4D4] mb-1">Specialist Agent</label>
            <select id="ag-type" value={selectedAgent} onChange={(e) => setSelectedAgent(e.target.value as AgentRun['agentType'])} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white">
              {AGENT_TYPES.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ag-prompt" className="block text-xs text-[#D4D4D4] mb-1">Task Instruction</label>
            <input id="ag-prompt" value={promptInput} onChange={(e) => setPromptInput(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white" />
          </div>
          <Button onClick={() => runMut.mutate()} disabled={runMut.isPending}>
            <Bot className="h-4 w-4" /> {runMut.isPending ? 'Executing AI Agent...' : 'Execute Agent'}
          </Button>
        </div>
        {runMut.error && (
          <div role="alert" className="mt-3 rounded-xl border border-white/30 bg-[#111111] px-3 py-2 text-xs text-white">
            {(runMut.error as Error).message}
          </div>
        )}
      </Card>

      <Card title="Agent Execution Traces">
        <div className="space-y-3">
          {(runsQ.data?.items ?? []).map((r) => (
            <div key={r.id} className="rounded-xl border border-[#292929] bg-[#111111] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="violet">{r.agentType}</Badge>
                  <Badge tone="cyan">{r.provider}</Badge>
                  <span className="text-[#A1A1A1]">{r.promptVersion} • {r.tokensUsed}/{r.tokenBudget} tokens</span>
                </div>
                <Badge tone="success">{r.status}</Badge>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-black p-2.5 text-[11px] text-[#D4D4D4]">
                {JSON.stringify(r.outputJson, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function IndustryConfigPage() {
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['industry-config', session?.activeWorkspace.id],
    queryFn: () => api.getIndustryConfig(),
  });
  const [newFieldLabel, setNewFieldLabel] = useState('');

  const updateMut = useMutation({
    mutationFn: (payload: Parameters<typeof api.updateIndustryConfig>[0]) => api.updateIndustryConfig(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['industry-config'] });
      notify('Industry configuration saved.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  if (q.isLoading) return <LoadingState label="Loading industry vertical config..." />;
  const cfg = q.data!;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-white">Multi-Industry Configuration Engine</h1>
          <Badge tone="primary">{cfg.industryName}</Badge>
        </div>
        <p className="text-sm text-[#A1A1A1] mt-1">
          Configure lead categories, custom fields, scoring weights, pipeline stages, and templates per workspace.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Active Lead Categories & Pipeline Stages">
          <p className="text-xs font-semibold text-[#A1A1A1] mb-2">Lead Categories</p>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {(cfg.leadCategories ?? []).map((c) => (
              <Badge key={c} tone="cyan">{c}</Badge>
            ))}
          </div>
          <p className="text-xs font-semibold text-[#A1A1A1] mb-2">Pipeline Stages</p>
          <div className="flex flex-wrap gap-1.5">
            {(cfg.pipelineStages ?? []).map((s) => (
              <Badge key={s} tone="neutral">{s}</Badge>
            ))}
          </div>
        </Card>

        <Card title="Custom Fields Schema">
          <div className="space-y-2 mb-4">
            {(cfg.customFields ?? []).map((f) => (
              <div key={f.key} className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 flex justify-between text-xs">
                <span className="font-medium text-white">{f.label}</span>
                <Badge tone="primary">{f.type}</Badge>
              </div>
            ))}
          </div>
          {hasPermission('TEAM_ADMIN') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFieldLabel.trim()) return;
                const key = newFieldLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                updateMut.mutate({
                  customFields: [...(cfg.customFields ?? []), { key, label: newFieldLabel, type: 'TEXT', required: false }],
                });
                setNewFieldLabel('');
              }}
              className="flex gap-2"
            >
              <input aria-label="New custom field label" placeholder="Add custom field (e.g. Target Move Date)" value={newFieldLabel} onChange={(e) => setNewFieldLabel(e.target.value)} className="flex-1 rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white" />
              <Button type="submit" size="sm"><Sliders className="h-3.5 w-3.5" /> Add Field</Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}

export function TeamPage() {
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('SALES_AGENT');

  const q = useQuery({
    queryKey: ['team', session?.activeWorkspace.id],
    queryFn: () => api.listTeam(),
  });

  const inviteMut = useMutation({
    mutationFn: () => api.inviteMember(inviteEmail, inviteRole),
    onSuccess: () => {
      setInviteEmail('');
      qc.invalidateQueries({ queryKey: ['team'] });
      notify('Workspace invitation created.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  if (q.isLoading) return <LoadingState label="Loading workspace members..." />;
  const { members, invitations } = q.data!;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Team &amp; Role Administration</h1>
      {hasPermission('TEAM_ADMIN') && (
        <Card title="Invite Team Member">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              inviteMut.mutate();
            }}
            className="flex flex-wrap gap-3 items-end"
          >
            <div className="flex-1 min-w-[220px]">
              <label htmlFor="tm-email" className="block text-xs text-[#D4D4D4] mb-1">Email Address</label>
              <input id="tm-email" type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label htmlFor="tm-role" className="block text-xs text-[#D4D4D4] mb-1">Role</label>
              <select id="tm-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as UserRole)} className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white">
                <option value="ADMIN">Admin</option>
                <option value="MANAGER">Manager</option>
                <option value="SALES_AGENT">Sales Agent</option>
                <option value="ANALYST">Analyst</option>
                <option value="READ_ONLY">Read Only</option>
              </select>
            </div>
            <Button type="submit" size="sm"><Users className="h-4 w-4" /> Send Invite</Button>
          </form>
        </Card>
      )}
      <Card title="Active Workspace Members">
        <div className="space-y-2.5">
          {members.map((m) => (
            <div key={m.id} className="rounded-xl border border-[#292929] bg-[#111111] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-white">{m.fullName}</p>
                <p className="text-[#A1A1A1]">{m.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="primary">{m.role}</Badge>
                <Badge tone="success">{m.status}</Badge>
              </div>
            </div>
          ))}
          {invitations.map((inv) => (
            <div key={inv.id} className="rounded-xl border border-dashed border-[#292929] bg-[#111111] p-3 flex justify-between text-xs">
              <span className="text-[#D4D4D4]">Invited: {inv.email} ({inv.role})</span>
              <Badge tone="warning">{inv.status}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function IntegrationsPage() {
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [oauthPreview, setOauthPreview] = useState<{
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
  } | null>(null);
  const [senderIdentity, setSenderIdentity] = useState('');
  const [credFields, setCredFields] = useState<Record<string, string>>({});
  const [oauthBanner, setOauthBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    const provider = searchParams.get('provider');
    const status = searchParams.get('status');
    const message = searchParams.get('message');
    const email = searchParams.get('email');
    if (provider === 'gmail_oauth' && status) {
      const text = status === 'connected'
        ? (email ? `Gmail OAuth connected cleanly (${email}).` : (message || 'Gmail OAuth connected cleanly.'))
        : (message || 'Gmail OAuth authorization did not complete.');
      setOauthBanner({ tone: status === 'connected' ? 'success' : 'error', text });
      notify(text, status === 'connected' ? 'success' : 'error');
      qc.invalidateQueries({ queryKey: ['integrations'] });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, notify, qc]);

  const q = useQuery({
    queryKey: ['integrations', session?.activeWorkspace.id],
    queryFn: () => api.listIntegrations(),
  });

  const testMut = useMutation({
    mutationFn: (providerCode: string) => api.testIntegrationConnection(providerCode),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['integrations'] });
      notify(res.message, res.ok ? 'success' : 'error');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const gmailAuthorizeMut = useMutation({
    mutationFn: () => api.authorizeGmailOAuth(),
    onSuccess: (res) => {
      if (res.configured && res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
        return;
      }
      const msg = res.message || 'Google OAuth server credentials are not configured yet.';
      setOauthBanner({ tone: 'error', text: msg });
      notify(msg, 'error');
      void inspectOAuth('gmail_oauth');
    },
    onError: (err) => {
      const msg = (err as Error).message;
      setOauthBanner({ tone: 'error', text: msg });
      notify(msg, 'error');
    },
  });

  const gmailDisconnectMut = useMutation({
    mutationFn: () => api.disconnectGmailOAuth(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['integrations'] });
      setOauthBanner({ tone: 'success', text: 'Gmail OAuth disconnected cleanly.' });
      notify('Gmail OAuth disconnected.', 'info');
      if (oauthPreview?.providerCode === 'gmail_oauth') {
        void inspectOAuth('gmail_oauth');
      }
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      api.saveIntegrationConfig(oauthPreview?.providerCode ?? oauthPreview!.provider, {
        enabled: true,
        senderIdentity: senderIdentity.trim() || undefined,
        credentials: credFields,
      }),
    onSuccess: () => {
      setCredFields({});
      qc.invalidateQueries({ queryKey: ['integrations'] });
      if (oauthPreview?.providerCode) {
        void inspectOAuth(oauthPreview.providerCode);
      }
      notify('Encrypted credentials saved to workspace vault.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  async function inspectOAuth(providerCode: string) {
    try {
      const cfg = await api.getIntegrationOAuthConfig(providerCode);
      setOauthPreview(cfg);
      setSenderIdentity(cfg.senderIdentity ?? '');
      setCredFields({});
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  }

  if (q.isLoading) return <LoadingState label="Checking provider adapters..." />;
  const items = q.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Integrations Center</h1>
        <p className="text-sm text-[#A1A1A1] mt-1">
          Configure encrypted workspace credentials (AES-256-GCM), connect Gmail via Google OAuth 2.0, and test live provider connections. Unconfigured providers remain disabled with zero simulated sends.
        </p>
      </div>

      {oauthBanner && (
        <div role={oauthBanner.tone === 'error' ? 'alert' : 'status'} className="rounded-xl border border-white/30 bg-[#111111] px-4 py-3 text-xs text-white flex items-center justify-between gap-3">
          <span>{oauthBanner.text}</span>
          <button type="button" onClick={() => setOauthBanner(null)} className="text-[#A1A1A1] hover:text-white">Dismiss</button>
        </div>
      )}

      {oauthPreview && (
        <Card
          title={`Provider Configuration & OAuth Spec — ${oauthPreview.displayName ?? oauthPreview.provider}`}
          subtitle={`Protocol: ${oauthPreview.protocol} • Endpoint: ${oauthPreview.redirectPath}`}
          actions={
            <Button size="sm" variant="secondary" onClick={() => setOauthPreview(null)}>
              Close
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div>
              <p className="text-[#A1A1A1] mb-1">Credential Status</p>
              <Badge tone={oauthPreview.configured ? 'success' : 'warning'}>
                {oauthPreview.configured ? 'CONFIGURED' : 'NOT CONFIGURED'}
              </Badge>
            </div>
            <div>
              <p className="text-[#A1A1A1] mb-1">Required Variables / Fields</p>
              <p className="font-mono text-white">{(oauthPreview.requiredEnvVars ?? []).join(', ') || 'None'}</p>
            </div>
            <div>
              <p className="text-[#A1A1A1] mb-1">Scopes</p>
              <p className="font-mono text-white truncate">{(oauthPreview.scopes ?? []).join(', ') || 'N/A'}</p>
            </div>
          </div>
          {oauthPreview.setupInstructions && (
            <p className="mt-3 text-xs text-[#D4D4D4]">{oauthPreview.setupInstructions}</p>
          )}
          {oauthPreview.lastTestMessage && (
            <p className="mt-1 text-xs text-[#A1A1A1]">
              Last test ({oauthPreview.lastTestStatus ?? 'UNKNOWN'}): {oauthPreview.lastTestMessage}
            </p>
          )}
          {hasPermission('INTEGRATIONS_MANAGE') && oauthPreview.providerCode === 'gmail_oauth' && (
            <div className="mt-4 border-t border-[#292929] pt-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">Google OAuth 2.0 Authorization</p>
                  <p className="text-[#A1A1A1]">
                    {oauthPreview.connectedEmail
                      ? `Connected account: ${oauthPreview.connectedEmail}${oauthPreview.hasRefreshToken ? ' (offline refresh enabled)' : ''}`
                      : 'Authorize your Gmail account so LeadPilot can send explicitly approved emails.'}
                  </p>
                  {oauthPreview.redirectUri && (
                    <p className="text-[11px] font-mono text-[#737373] mt-1">Callback URI: {oauthPreview.redirectUri}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={gmailAuthorizeMut.isPending}
                    onClick={() => gmailAuthorizeMut.mutate()}
                  >
                    {gmailAuthorizeMut.isPending ? 'Connecting...' : (oauthPreview.configured ? 'Reconnect Gmail' : 'Connect Gmail')}
                  </Button>
                  {oauthPreview.configured && (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={gmailDisconnectMut.isPending}
                      onClick={() => gmailDisconnectMut.mutate()}
                    >
                      {gmailDisconnectMut.isPending ? 'Disconnecting...' : 'Disconnect Gmail'}
                    </Button>
                  )}
                </div>
              </div>
              {oauthPreview.oauthConfigured === false && (
                <div className="rounded-xl border border-white/25 bg-[#111111] p-3 text-[#D4D4D4]">
                  Missing server OAuth environment variables: <span className="font-mono text-white">{(oauthPreview.missingEnvVars ?? oauthPreview.requiredEnvVars).join(', ')}</span>. Register the callback URI above in Google Cloud Console first.
                </div>
              )}
            </div>
          )}

          {hasPermission('INTEGRATIONS_MANAGE') && oauthPreview.providerCode && oauthPreview.providerCode !== 'ollama_ai' && oauthPreview.providerCode !== 'gmail_oauth' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMut.mutate();
              }}
              className="mt-4 border-t border-[#292929] pt-4 space-y-3"
            >
              <p className="text-xs font-semibold text-white">Store Encrypted Workspace Credentials</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  value={senderIdentity}
                  onChange={(e) => setSenderIdentity(e.target.value)}
                  placeholder="Sender identity (From email / phone / label)"
                  className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
                {(oauthPreview.requiredEnvVars ?? []).map((key) => (
                  <input
                    key={key}
                    type={key.toLowerCase().includes('pass') || key.toLowerCase().includes('token') || key.toLowerCase().includes('secret') || key.toLowerCase().includes('key') ? 'password' : 'text'}
                    value={credFields[key] ?? ''}
                    onChange={(e) => setCredFields((prev) => ({ ...prev, [key]: e.target.value }))}
                    placeholder={key}
                    className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving Encrypted...' : 'Save Credentials'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={testMut.isPending}
                  onClick={() => testMut.mutate(oauthPreview.providerCode!)}
                >
                  Test Connection
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Card key={item.id}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-white flex items-center gap-1.5">
                <Plug className="h-4 w-4 text-white" /> {item.displayName}
              </span>
              <Badge tone={item.status === 'CONNECTED' ? 'success' : item.status === 'FAILED' || item.status === 'UNAVAILABLE' ? 'danger' : 'warning'}>
                {item.status}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-[#A1A1A1]">{item.healthMessage}</p>
            <p className="mt-2 text-[11px] font-mono text-[#737373]">Adapter: {item.adapterClass ?? 'ConfiguredAdapter'}</p>
            <div className="mt-3 pt-3 border-t border-[#292929] flex flex-wrap gap-2">
              {hasPermission('INTEGRATIONS_MANAGE') && item.providerCode === 'gmail_oauth' && (
                item.status === 'CONNECTED' ? (
                  <Button size="sm" variant="danger" disabled={gmailDisconnectMut.isPending} onClick={() => gmailDisconnectMut.mutate()}>
                    Disconnect Gmail
                  </Button>
                ) : (
                  <Button size="sm" disabled={gmailAuthorizeMut.isPending} onClick={() => gmailAuthorizeMut.mutate()}>
                    {gmailAuthorizeMut.isPending ? 'Connecting...' : 'Connect Gmail'}
                  </Button>
                )
              )}
              <Button size="sm" variant="secondary" onClick={() => inspectOAuth(item.providerCode)}>
                OAuth Config
              </Button>
              {hasPermission('INTEGRATIONS_MANAGE') && (
                <Button size="sm" variant="secondary" disabled={testMut.isPending} onClick={() => testMut.mutate(item.providerCode)}>
                  Test Connection
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function BillingPage() {
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['billing', session?.activeWorkspace.id],
    queryFn: () => api.getBilling(),
  });
  const switchMut = useMutation({
    mutationFn: (planCode: WorkspaceSummary['planCode']) => api.switchDemoPlan(planCode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['billing'] });
      notify('Demo plan entitlements updated (no payment charged).', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  if (q.isLoading) return <LoadingState label="Loading plan & usage quotas..." />;
  const b = q.data!;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-white">SaaS Billing &amp; Usage Quotas</h1>
          <Badge tone="cyan">{b.billingAdapter}</Badge>
        </div>
        <p className="text-sm text-[#D4D4D4] mt-1">{b.note}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Seats" value={`${b.quotas.seatsUsed} / ${b.quotas.seatsLimit}`} badge={b.planName} />
        <StatCard label="Leads" value={`${b.quotas.leadsUsed} / ${b.quotas.leadsLimit}`} />
        <StatCard label="Campaigns" value={`${b.quotas.campaignsUsed} / ${b.quotas.campaignsLimit}`} />
        <StatCard label="AI Runs" value={`${b.quotas.aiRunsUsed} / ${b.quotas.aiRunsLimit}`} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {b.availablePlans.map((p) => (
          <Card key={p.code} title={p.name} subtitle={p.monthlyDisplayPrice}>
            <ul className="space-y-1 text-xs text-[#D4D4D4] mb-4">
              {p.highlights.map((h) => (
                <li key={h}>• {h}</li>
              ))}
            </ul>
            {p.code === b.planCode ? (
              <Badge tone="success">Current Plan</Badge>
            ) : (
              hasPermission('BILLING_MANAGE') && (
                <Button size="sm" variant="secondary" onClick={() => switchMut.mutate(p.code)}>
                  Select Demo Plan
                </Button>
              )
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['notifications', session?.activeWorkspace.id],
    queryFn: () => api.listNotifications(),
  });
  const prefsQ = useQuery({
    queryKey: ['notification-prefs', session?.activeWorkspace.id],
    queryFn: () => api.getNotificationPreferences(),
  });
  const readMut = useMutation({
    mutationFn: (id: string) => api.markNotificationRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const prefMut = useMutation({
    mutationFn: (prefs: Record<string, unknown>) => api.updateNotificationPreferences(prefs),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notification-prefs'] });
      notify('Notification preferences saved.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  if (q.isLoading) return <LoadingState label="Loading notifications..." />;
  const items = q.data?.items ?? [];
  const prefs = prefsQ.data ?? {
    approvalAlerts: true,
    taskReminders: true,
    meetingReminders: true,
    workflowFailures: true,
    digestFrequency: 'IMMEDIATE',
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Notifications Center</h1>
      <Card title="Notification Delivery Preferences">
        <div className="flex flex-wrap items-center gap-4 text-xs text-white">
          {(
            [
              ['approvalAlerts', 'Approval Queue Alerts'],
              ['taskReminders', 'Task Reminders'],
              ['meetingReminders', 'Meeting Reminders'],
              ['workflowFailures', 'Workflow Failure Alerts'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(prefs[key])}
                onChange={(e) => prefMut.mutate({ ...prefs, [key]: e.target.checked })}
                className="rounded border-[#292929] bg-[#111111]"
              />
              <span>{label}</span>
            </label>
          ))}
          <select
            aria-label="Digest frequency"
            value={String(prefs.digestFrequency ?? 'IMMEDIATE')}
            onChange={(e) => prefMut.mutate({ ...prefs, digestFrequency: e.target.value })}
            className="rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-xs text-white"
          >
            <option value="IMMEDIATE">Immediate</option>
            <option value="DAILY">Daily Digest</option>
            <option value="WEEKLY">Weekly Digest</option>
          </select>
        </div>
      </Card>
      <div className="space-y-3">
        {items.map((n) => (
          <Card key={n.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-white" />
                  <span className="font-semibold text-sm text-white">{n.title}</span>
                  {!n.read && <Badge tone="warning">UNREAD</Badge>}
                </div>
                <p className="text-xs text-[#D4D4D4] mt-1">{n.body}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link to={n.deepLink} className="rounded-lg border border-[#292929] px-3 py-1.5 text-xs text-white hover:bg-[#181818]">
                  Open
                </Link>
                {!n.read && (
                  <Button size="sm" variant="secondary" onClick={() => readMut.mutate(n.id)}>
                    Mark Read
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { api, session, notify, updateProfile } = useAuth();
  const [fullName, setFullName] = useState(session?.user.fullName ?? '');
  const [title, setTitle] = useState(session?.user.title ?? '');
  const [city, setCity] = useState(session?.user.city ?? '');
  const [country, setCountry] = useState(session?.user.country ?? '');
  const [phone, setPhone] = useState(session?.user.phone ?? '');
  const [companyName, setCompanyName] = useState(session?.user.companyName ?? '');
  const [industry, setIndustry] = useState(session?.user.industry ?? '');
  const [website, setWebsite] = useState(session?.user.website ?? '');

  React.useEffect(() => {
    if (!session?.user) return;
    setFullName(session.user.fullName ?? '');
    setTitle(session.user.title ?? '');
    setCity(session.user.city ?? '');
    setCountry(session.user.country ?? '');
    setPhone(session.user.phone ?? '');
    setCompanyName(session.user.companyName ?? '');
    setIndustry(session.user.industry ?? '');
    setWebsite(session.user.website ?? '');
  }, [session?.user]);

  const profileMut = useMutation({
    mutationFn: () =>
      updateProfile({
        fullName,
        title,
        city,
        country,
        phone,
        companyName,
        industry,
        website,
        onboardingCompleted: true,
      }),
    onSuccess: (updated) => notify(`Profile saved for ${updated.fullName} and synced across Web & Mobile.`, 'success'),
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const exportMut = useMutation({
    mutationFn: () => api.exportComplianceBundle(),
    onSuccess: (res) => {
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leadpilot-compliance-export-${session?.activeWorkspace.slug}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Exported ${res.leadCount} leads & audit metadata (Job ${res.exportJobId.slice(0, 8)}).`, 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-white">Workspace &amp; Compliance Settings</h1>
        <Button size="sm" variant="secondary" disabled={exportMut.isPending} onClick={() => exportMut.mutate()}>
          <Download className="h-3.5 w-3.5" /> Export Compliance Data Bundle
        </Button>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Workspace Configuration">
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Workspace</dt><dd className="text-white">{session?.activeWorkspace.name}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Organization</dt><dd className="text-white">{session?.activeWorkspace.organizationName}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Industry</dt><dd className="text-white">{session?.activeWorkspace.industryName}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Timezone / Locale</dt><dd className="text-white">{session?.activeWorkspace.timezone} • {session?.activeWorkspace.locale}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Currency</dt><dd className="text-white">{session?.activeWorkspace.currency}</dd></div>
          </dl>
        </Card>
        <Card title="User Profile, Security & Privacy Posture">
          <dl className="space-y-2.5 text-xs mb-4">
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Signed-in Email</dt><dd className="text-white">{session?.user.email}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Role</dt><dd className="text-white font-semibold">{session?.activeWorkspace.role}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Human Approval Policy</dt><dd className="text-white">Mandatory on all outbound channels</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">External Providers</dt><dd className="text-[#D4D4D4]">{session?.demoMode ? 'Disabled (Local Demo Mode)' : 'Approval-Gated (Connected Apps)'}</dd></div>
          </dl>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              profileMut.mutate();
            }}
            className="space-y-3 border-t border-[#292929] pt-4"
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>Full Name *</span>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  required
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>Job Title</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Job Title"
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>City *</span>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>Country *</span>
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Country"
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>Phone Number</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 0100"
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>Company Name</span>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Company Name"
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>Industry</span>
                <input
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="Real Estate, Consulting..."
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#A1A1A1] space-y-1">
                <span>Business Website</span>
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
                />
              </label>
            </div>
            <Button size="sm" type="submit" disabled={profileMut.isPending}>
              {profileMut.isPending ? 'Saving...' : 'Save & Sync Profile'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export function AdminConsolePage() {
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ['admin-overview', session?.activeWorkspace.id],
    queryFn: () => api.getAdminOverview(),
    enabled: hasPermission('TEAM_ADMIN') || hasPermission('PLATFORM_ADMIN'),
  });

  const killMut = useMutation({
    mutationFn: ({ workspaceId, enabled }: { workspaceId: string; enabled: boolean }) =>
      api.toggleKillSwitch(workspaceId, enabled),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      notify(`Emergency communication kill switch ${res.emergencyKillSwitch ? 'ACTIVATED' : 'DEACTIVATED'}.`, 'info');
    },
  });

  if (!hasPermission('TEAM_ADMIN') && !hasPermission('PLATFORM_ADMIN')) {
    return (
      <ErrorState message={`Access denied: role ${session?.activeWorkspace.role} cannot access Platform Admin Console.`} />
    );
  }
  if (q.isLoading) return <LoadingState label="Loading admin console..." />;
  if (q.error) return <ErrorState message={(q.error as Error).message} />;

  const { tenants, auditLogs, systemHealth } = q.data!;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Platform Admin Console</h1>
          <p className="text-sm text-[#A1A1A1] mt-1">
            Tenant directory, immutable audit trail, system health, and emergency communication kill switch.
          </p>
        </div>
        <Badge tone="success">System: {systemHealth.status}</Badge>
      </div>

      <Card title="Tenant Workspaces & Emergency Kill Switch">
        <div className="space-y-3">
          {tenants.map((t) => (
            <div key={t.id} className="rounded-xl border border-[#292929] bg-[#111111] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-white">{t.workspaceName}</p>
                <p className="text-xs text-[#A1A1A1]">{t.organizationName} • {t.industryCode} • {t.leadCount} leads</p>
              </div>
              <Button
                size="sm"
                variant={t.emergencyKillSwitch ? 'success' : 'danger'}
                onClick={() => killMut.mutate({ workspaceId: t.id, enabled: !t.emergencyKillSwitch })}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {t.emergencyKillSwitch ? 'Disable Kill Switch' : 'Activate Kill Switch'}
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Immutable Audit Events">
        <div className="space-y-2 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-[#292929] bg-[#111111] px-3 py-2">
              <span className="font-semibold text-white">{log.action}</span>
              <span className="text-[#D4D4D4]">{log.actorEmail} • {log.resourceType}</span>
              <span className="text-[#737373]">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
