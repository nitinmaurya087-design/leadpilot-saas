import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Calendar, CheckCircle2, GitBranch, Plus, Send, ShieldCheck } from 'lucide-react';
import type { ChannelType, LeadCategory } from '@leadpilot/shared-types';
import { useAuth } from '../../lib/auth';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  LoadingState,
  ModalDialog,
} from '../../components/ui';

export function PipelinesPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('');
  const [dealModal, setDealModal] = useState(false);
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('25000');

  const pipeQ = useQuery({
    queryKey: ['pipelines', session?.activeWorkspace.id],
    queryFn: () => api.listPipelines(),
  });
  const leadsQ = useQuery({
    queryKey: ['leads', session?.activeWorkspace.id],
    queryFn: () => api.listLeads(),
  });
  const matchesQ = useQuery({
    queryKey: ['matches', session?.activeWorkspace.id],
    queryFn: () => api.listMatches(),
  });

  const moveMut = useMutation({
    mutationFn: ({ dealId, stageId }: { dealId: string; stageId: string }) => api.moveDealStage(dealId, stageId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pipelines'] });
      notify('Deal stage updated.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const createDealMut = useMutation({
    mutationFn: () => {
      const pipe = activePipeline;
      const firstLead = leadsQ.data?.items[0];
      if (!pipe || !firstLead) {
        throw new Error('Create at least one lead and pipeline before adding a deal.');
      }
      return api.createDeal({
        title,
        leadId: firstLead.id,
        pipelineId: pipe.id,
        stageId: pipe.stages[0].id,
        value: Number(value || 0),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pipelines'] });
      setDealModal(false);
      setTitle('');
      notify('Deal added to pipeline.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  if (pipeQ.isLoading) return <LoadingState label="Loading pipelines & properties..." />;
  if (pipeQ.error) return <ErrorState message={(pipeQ.error as Error).message} />;

  const { pipelines, deals, properties } = pipeQ.data!;
  const activePipeline = pipelines.find((p) => p.id === selectedPipelineId) ?? pipelines[0];
  const pipeDeals = deals.filter((d) => d.pipelineId === activePipeline?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Sales Pipelines &amp; Property Inventory</h1>
          <p className="text-sm text-[#A1A1A1] mt-1">
            Independent Buyer, Seller, and Industry pipelines with weighted forecasting.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pipelines.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPipelineId(p.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                activePipeline?.id === p.id
                  ? 'border-white bg-white text-black'
                  : 'border-[#292929] bg-[#111111] text-[#A1A1A1]'
              }`}
            >
              {p.name}
            </button>
          ))}
          <Button size="sm" onClick={() => setDealModal(true)}>
            <Plus className="h-3.5 w-3.5" /> New Deal
          </Button>
        </div>
      </div>

      {activePipeline && (
        <div className="grid gap-4 md:grid-cols-5">
          {activePipeline.stages.map((st) => {
            const colDeals = pipeDeals.filter((d) => d.stageId === st.id);
            return (
              <div key={st.id} className="rounded-2xl border border-[#292929] bg-[#111111] p-3.5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-white">{st.name}</span>
                  <Badge>{colDeals.length}</Badge>
                </div>
                <div className="space-y-3">
                  {colDeals.map((d) => (
                    <div key={d.id} className="rounded-xl border border-[#292929] bg-[#111827] p-3 space-y-2">
                      <p className="text-xs font-semibold text-white">{d.title}</p>
                      <p className="text-[11px] text-[#A1A1A1]">{d.leadName}</p>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">${d.value.toLocaleString()}</span>
                        <span className="text-[#A1A1A1]">{d.probability}%</span>
                      </div>
                      <select
                        aria-label={`Move stage for ${d.title}`}
                        value={d.stageId}
                        onChange={(e) => moveMut.mutate({ dealId: d.id, stageId: e.target.value })}
                        className="w-full rounded-lg border border-[#292929] bg-[#111111] px-2 py-1 text-[11px] text-white"
                      >
                        {activePipeline.stages.map((opt) => (
                          <option key={opt.id} value={opt.id}>{opt.name}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {properties.length > 0 && (
        <Card title="Real Estate Property Inventory (Demo)">
          <div className="grid gap-4 md:grid-cols-3">
            {properties.map((prop) => (
              <div key={prop.id} className="rounded-xl border border-[#292929] bg-[#111111] p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="cyan">{prop.listingSide}</Badge>
                  <Badge tone="success">{prop.status}</Badge>
                </div>
                <p className="mt-2 font-semibold text-sm text-white flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-white" /> {prop.title}
                </p>
                <p className="text-xs text-[#A1A1A1] mt-1">{prop.neighborhood}, {prop.location}</p>
                <p className="text-sm font-bold text-white mt-2">
                  ${prop.price.toLocaleString()} • {prop.areaSqFt.toLocaleString()} sq ft
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {(matchesQ.data?.matches.length ?? 0) > 0 && (
        <Card title="Buyer–Property Qualification Matches (Verified Inventory Only)">
          <div className="grid gap-3 md:grid-cols-2">
            {matchesQ.data!.matches.map((m) => (
              <div key={`${m.leadId}-${m.propertyId}`} className="rounded-xl border border-[#292929] bg-[#111111] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{m.leadName} → {m.propertyTitle}</span>
                  <Badge tone="success">{m.fitScore}% match</Badge>
                </div>
                <p className="text-xs text-[#A1A1A1] mt-1">${m.propertyPrice.toLocaleString()}</p>
                <p className="text-xs text-[#D4D4D4] mt-2">{m.reasons.join(' • ')}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ModalDialog open={dealModal} onClose={() => setDealModal(false)} title="Create Deal">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createDealMut.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="deal-title" className="block text-xs text-[#D4D4D4] mb-1">Deal Title *</label>
            <input id="deal-title" required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="deal-val" className="block text-xs text-[#D4D4D4] mb-1">Estimated Commission / Value ($)</label>
            <input id="deal-val" type="number" required value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDealModal(false)}>Cancel</Button>
            <Button type="submit">Create Deal</Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

export function CampaignsPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('Book qualification meetings');
  const [targetCategory, setTargetCategory] = useState<LeadCategory | 'ALL'>('BUYER');
  const [subjectTemplate, setSubjectTemplate] = useState('Curated opportunities for {{fullName}}');
  const [bodyTemplate, setBodyTemplate] = useState('Hi {{fullName}}, I prepared tailored recommendations matching your profile.');

  const campQ = useQuery({
    queryKey: ['campaigns', session?.activeWorkspace.id],
    queryFn: () => api.listCampaigns(),
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.createCampaign({
        name,
        goal,
        targetCategory,
        channel: 'EMAIL' as ChannelType,
        subjectTemplate,
        bodyTemplate,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      setName('');
      notify('Campaign created in approval-gated mode.', 'success');
    },
  });

  const genAppMut = useMutation({
    mutationFn: (id: string) => api.generateCampaignApprovals(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      qc.invalidateQueries({ queryKey: ['approvals'] });
      notify(`Queued ${res.createdApprovals} per-lead items in Human Approval Center.`, 'success');
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED' }) =>
      api.updateCampaignStatus(id, status),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      notify(`Campaign status updated to ${res.status}.`, 'info');
    },
  });

  const campaigns = campQ.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-white">Campaign &amp; Sequence Builder</h1>
          <Badge tone="warning">PER-ACTION HUMAN APPROVAL ENFORCED</Badge>
        </div>
        <p className="text-sm text-[#A1A1A1] mt-1">
          Build multi-step sequences with quiet hours, daily caps, and test mode. Every step routes through the Human Approval Center.
        </p>
      </div>

      <Card title="Create Campaign Sequence">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="cp-name" className="block text-xs text-[#D4D4D4] mb-1">Campaign Name *</label>
            <input id="cp-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Spring Seller Outreach" className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="cp-cat" className="block text-xs text-[#D4D4D4] mb-1">Target Segment</label>
            <select id="cp-cat" value={targetCategory} onChange={(e) => setTargetCategory(e.target.value as LeadCategory | 'ALL')} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white">
              <option value="ALL">All Consented Leads</option>
              <option value="BUYER">Buyers</option>
              <option value="SELLER">Sellers</option>
              <option value="INVESTOR">Investors</option>
            </select>
          </div>
          <div>
            <label htmlFor="cp-goal" className="block text-xs text-[#D4D4D4] mb-1">Goal</label>
            <input id="cp-goal" value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="cp-sub" className="block text-xs text-[#D4D4D4] mb-1">Step 1 Subject Template</label>
            <input id="cp-sub" value={subjectTemplate} onChange={(e) => setSubjectTemplate(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cp-body" className="block text-xs text-[#D4D4D4] mb-1">Step 1 Body Template</label>
            <textarea id="cp-body" rows={2} value={bodyTemplate} onChange={(e) => setBodyTemplate(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] p-3 text-sm text-white" />
          </div>
          <div>
            <Button type="submit" disabled={createMut.isPending}>
              <Plus className="h-4 w-4" /> Create Campaign
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-4">
        {campaigns.map((c) => (
          <Card key={c.id}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{c.name}</span>
                  <Badge tone="warning">{c.status}</Badge>
                  <Badge tone="cyan">Daily limit: {c.dailyLimit}</Badge>
                </div>
                <p className="text-xs text-[#A1A1A1] mt-1">
                  Segment: {c.targetCategory} • Quiet hours: {c.quietHoursStart}–{c.quietHoursEnd} ({c.timezone}) • Pending approvals: {c.pendingApprovalCount} • Simulated sends: {c.simulatedSendCount} / Live: {c.liveSendCount}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => genAppMut.mutate(c.id)} disabled={genAppMut.isPending}>
                  <Send className="h-3.5 w-3.5" /> Generate Per-Lead Approvals
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={statusMut.isPending}
                  onClick={() => statusMut.mutate({ id: c.id, status: c.status === 'PAUSED' ? 'ACTIVE' : 'PAUSED' })}
                >
                  {c.status === 'PAUSED' ? 'Resume' : 'Pause'}
                </Button>
                {c.status !== 'ARCHIVED' && (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={statusMut.isPending}
                    onClick={() => statusMut.mutate({ id: c.id, status: 'ARCHIVED' })}
                  >
                    Archive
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

export function WorkflowsPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [expandedWfId, setExpandedWfId] = useState<string | null>(null);

  const wfQ = useQuery({
    queryKey: ['workflows', session?.activeWorkspace.id],
    queryFn: () => api.listWorkflows(),
  });

  const execLogsQ = useQuery({
    queryKey: ['workflow-executions', expandedWfId],
    queryFn: () => api.listWorkflowExecutions(expandedWfId!),
    enabled: Boolean(expandedWfId),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'PUBLISHED' | 'PAUSED' }) => api.toggleWorkflowStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows'] });
      notify('Workflow status updated.', 'success');
    },
  });

  const executeMut = useMutation({
    mutationFn: ({ id, simulateFailure }: { id: string; simulateFailure?: boolean }) =>
      api.executeWorkflow(id, simulateFailure),
    onSuccess: (res) => {
      setExpandedWfId(res.workflowId);
      qc.invalidateQueries({ queryKey: ['workflows'] });
      qc.invalidateQueries({ queryKey: ['workflow-executions', res.workflowId] });
      notify(
        res.status === 'FAILED'
          ? 'Workflow execution failed cleanly (use Retry Failed to recover).'
          : 'Workflow executed cleanly in local engine.',
        res.status === 'FAILED' ? 'error' : 'success',
      );
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const retryMut = useMutation({
    mutationFn: (execId: string) => api.retryWorkflowExecution(execId),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['workflow-executions', res.workflowId] });
      qc.invalidateQueries({ queryKey: ['workflows'] });
      notify('Failed workflow job retried and completed.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const workflows = wfQ.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Visual Workflow Automation Builder</h1>
        <p className="text-sm text-[#A1A1A1] mt-1">
          Inspect, execute, monitor execution logs, and retry failed jobs with loop protection and Human Approval Gate nodes.
        </p>
      </div>

      {workflows.map((wf) => (
        <Card
          key={wf.id}
          title={wf.name}
          subtitle={`${wf.description} (v${wf.version})`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={wf.status === 'PUBLISHED' ? 'success' : 'warning'}>{wf.status}</Badge>
              <Button
                size="sm"
                variant="secondary"
                disabled={executeMut.isPending}
                onClick={() => executeMut.mutate({ id: wf.id, simulateFailure: false })}
              >
                Run Now
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={executeMut.isPending}
                onClick={() => executeMut.mutate({ id: wf.id, simulateFailure: true })}
              >
                Test Failure
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setExpandedWfId(expandedWfId === wf.id ? null : wf.id)}
              >
                {expandedWfId === wf.id ? 'Hide Logs' : 'Execution Logs'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => toggleMut.mutate({ id: wf.id, status: wf.status === 'PUBLISHED' ? 'PAUSED' : 'PUBLISHED' })}
              >
                {wf.status === 'PUBLISHED' ? 'Pause' : 'Publish'}
              </Button>
            </div>
          }
        >
          <div className="flex flex-wrap items-center gap-3 overflow-x-auto py-2">
            {wf.nodes.map((node, idx) => (
              <React.Fragment key={node.id}>
                <div
                  className={`min-w-[180px] rounded-xl border p-3 ${
                    node.type === 'HUMAN_APPROVAL'
                      ? 'border-white/30 bg-[#111111]'
                      : node.type === 'TRIGGER'
                        ? 'border-white/30 bg-[#111111]'
                        : 'border-[#292929] bg-[#111111]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A1A1A1]">
                    {node.type === 'HUMAN_APPROVAL' ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-[#D4D4D4]" />
                    ) : (
                      <GitBranch className="h-3.5 w-3.5 text-white" />
                    )}
                    {node.type}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-white">{node.label}</p>
                </div>
                {idx < wf.nodes.length - 1 && <span className="text-[#737373] font-bold">→</span>}
              </React.Fragment>
            ))}
          </div>
          {expandedWfId === wf.id && (
            <div className="mt-4 pt-4 border-t border-[#292929] space-y-2 text-xs">
              <p className="font-semibold text-white">Recent Execution Logs</p>
              {(execLogsQ.data?.items ?? []).length === 0 ? (
                <p className="text-[#A1A1A1]">No executions recorded yet. Click &quot;Run Now&quot; to test this workflow.</p>
              ) : (
                (execLogsQ.data?.items ?? []).map((exec) => (
                  <div key={exec.id} className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-white">{exec.id.slice(0, 8)}</span>
                      <span className="text-[#A1A1A1] ml-2">{new Date(exec.startedAt).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={exec.status === 'COMPLETED' ? 'success' : 'danger'}>{exec.status}</Badge>
                      {exec.status === 'FAILED' && (
                        <Button size="sm" variant="secondary" disabled={retryMut.isPending} onClick={() => retryMut.mutate(exec.id)}>
                          Retry Failed
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

export function TasksCalendarPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [taskTitle, setTaskTitle] = useState('');
  const [dueChoice, setDueChoice] = useState<'TODAY' | 'TOMORROW' | 'NEXT_WEEK'>('TODAY');
  const [taskCategory, setTaskCategory] = useState<'TODAY' | 'UPCOMING' | 'OVERDUE' | 'COMPLETED'>('TODAY');
  const [meetingTitle, setMeetingTitle] = useState('');

  const tmQ = useQuery({
    queryKey: ['tasks-meetings', session?.activeWorkspace.id],
    queryFn: () => api.listTasksAndMeetings(),
  });

  function resolveDueIso() {
    const now = Date.now();
    if (dueChoice === 'TODAY') return new Date(now + 2 * 3600000).toISOString();
    if (dueChoice === 'TOMORROW') return new Date(now + 86400000).toISOString();
    return new Date(now + 7 * 86400000).toISOString();
  }

  function bucketTask(t: { status: string; dueAt: string }): 'TODAY' | 'UPCOMING' | 'OVERDUE' | 'COMPLETED' {
    if (t.status === 'COMPLETED') return 'COMPLETED';
    const due = new Date(t.dueAt);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfTomorrow = startOfToday + 86400000;
    if (due.getTime() < startOfToday) return 'OVERDUE';
    if (due.getTime() < startOfTomorrow) return 'TODAY';
    return 'UPCOMING';
  }

  const taskMut = useMutation({
    mutationFn: () =>
      api.createTask({
        title: taskTitle,
        priority: dueChoice === 'TODAY' ? 'HIGH' : 'MEDIUM',
        dueAt: resolveDueIso(),
      }),
    onSuccess: (created) => {
      setTaskTitle('');
      setTaskCategory(bucketTask(created));
      qc.invalidateQueries({ queryKey: ['tasks-meetings'] });
      notify('Follow-up task scheduled.', 'success');
    },
  });

  const toggleTaskMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'OPEN' | 'COMPLETED' }) => api.toggleTask(id, status),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['tasks-meetings'] });
      notify(vars.status === 'COMPLETED' ? 'Task marked complete.' : 'Task reopened.', 'success');
    },
  });

  const meetMut = useMutation({
    mutationFn: () =>
      api.createMeeting({
        title: meetingTitle,
        startAt: new Date(Date.now() + 48 * 3600000).toISOString(),
        endAt: new Date(Date.now() + 49 * 3600000).toISOString(),
      }),
    onSuccess: () => {
      setMeetingTitle('');
      qc.invalidateQueries({ queryKey: ['tasks-meetings'] });
      notify('Meeting scheduled in Workspace Calendar (PostgreSQL).', 'success');
    },
  });

  if (tmQ.isLoading) return <LoadingState label="Loading tasks & calendar..." />;

  const { tasks, meetings } = tmQ.data!;
  const counts = {
    TODAY: tasks.filter((t) => bucketTask(t) === 'TODAY').length,
    UPCOMING: tasks.filter((t) => bucketTask(t) === 'UPCOMING').length,
    OVERDUE: tasks.filter((t) => bucketTask(t) === 'OVERDUE').length,
    COMPLETED: tasks.filter((t) => bucketTask(t) === 'COMPLETED').length,
  };
  const visibleTasks = tasks.filter((t) => bucketTask(t) === taskCategory);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Tasks &amp; Follow-Ups</h1>
        <p className="text-sm text-[#A1A1A1] mt-1">Simple categories to see what is due today, overdue, upcoming, or completed.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Follow-Up Checklist">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (taskTitle.trim()) taskMut.mutate();
            }}
            className="flex flex-wrap gap-2 mb-4"
          >
            <input aria-label="New task title" placeholder="Example: Call buyer after 4 PM..." value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} className="flex-1 min-w-[200px] rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white" />
            <select
              aria-label="Due schedule"
              value={dueChoice}
              onChange={(e) => setDueChoice(e.target.value as 'TODAY' | 'TOMORROW' | 'NEXT_WEEK')}
              className="rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-2 text-xs text-white"
            >
              <option value="TODAY">Today</option>
              <option value="TOMORROW">Tomorrow</option>
              <option value="NEXT_WEEK">Next Week</option>
            </select>
            <Button type="submit" size="sm">Add</Button>
          </form>

          <div className="flex flex-wrap gap-2 mb-4">
            {(
              [
                ['TODAY', `Today (${counts.TODAY})`],
                ['UPCOMING', `Upcoming (${counts.UPCOMING})`],
                ['OVERDUE', `Overdue (${counts.OVERDUE})`],
                ['COMPLETED', `Completed (${counts.COMPLETED})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTaskCategory(key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition ${
                  taskCategory === key
                    ? 'bg-white text-black border-white'
                    : 'bg-[#111111] text-[#A1A1A1] border-[#292929] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {visibleTasks.length === 0 ? (
              <p className="text-xs text-[#A1A1A1] py-4">
                No {taskCategory.toLowerCase()} tasks right now. Add a follow-up above or check another category.
              </p>
            ) : (
              visibleTasks.map((t) => (
                <div key={t.id} className="rounded-xl border border-[#292929] bg-[#111111] p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className={`text-sm font-medium ${t.status === 'COMPLETED' ? 'line-through text-[#737373]' : 'text-white'}`}>
                      {t.title}
                    </p>
                    <p className="text-[11px] text-[#A1A1A1]">
                      Due {new Date(t.dueAt).toLocaleDateString()} • {t.assignedToName}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={t.status === 'COMPLETED' ? 'secondary' : 'primary'}
                    onClick={() => toggleTaskMut.mutate({ id: t.id, status: t.status === 'COMPLETED' ? 'OPEN' : 'COMPLETED' })}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t.status === 'COMPLETED' ? 'Undo' : 'Complete'}
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card title="Scheduled Meetings (Workspace Calendar)">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (meetingTitle.trim()) meetMut.mutate();
            }}
            className="flex gap-2 mb-4"
          >
            <input aria-label="New meeting title" placeholder="Schedule property tour or valuation..." value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} className="flex-1 rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white" />
            <Button type="submit" size="sm">Schedule</Button>
          </form>
          <div className="space-y-2.5">
            {meetings.map((m) => (
              <div key={m.id} className="rounded-xl border border-[#292929] bg-[#111111] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-white" /> {m.title}
                  </span>
                  <Badge tone="warning">DEMO</Badge>
                </div>
                <p className="text-xs text-[#A1A1A1] mt-1">
                  {new Date(m.startAt).toLocaleString()} ({m.timezone}) • {m.locationOrLink}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
