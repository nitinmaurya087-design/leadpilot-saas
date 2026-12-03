import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Edit3, Mail, PhoneCall, Play, Send, ShieldAlert, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import type { ApprovalRequest, ChannelType } from '@leadpilot/shared-types';
import { getApprovalTone } from '@leadpilot/design-system';
import { useAuth } from '../../lib/auth';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ModalDialog,
} from '../../components/ui';

export function ApprovalsPage() {
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editing, setEditing] = useState<ApprovalRequest | null>(null);
  const [editRecipient, setEditRecipient] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editContent, setEditContent] = useState('');
  const [historyId, setHistoryId] = useState<string | null>(null);

  const historyQ = useQuery({
    queryKey: ['approval-history', historyId],
    queryFn: () => api.getApprovalHistory(historyId!),
    enabled: Boolean(historyId),
  });

  const approvalsQ = useQuery({
    queryKey: ['approvals', session?.activeWorkspace.id, statusFilter],
    queryFn: () => api.listApprovals(statusFilter === 'ALL' ? undefined : statusFilter),
  });

  const decideMut = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVE' | 'REJECT' }) =>
      api.decideApproval(id, decision),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['approvals'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      notify(`Approval ${res.status.toLowerCase()}.`, res.status === 'APPROVED' ? 'success' : 'info');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const executeMut = useMutation({
    mutationFn: (id: string) => api.executeApproval(id, `web-${id}-${Date.now()}`),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['approvals'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      notify(`Executed via ${res.executionMode} adapter: ${res.providerResult}`, 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const editMut = useMutation({
    mutationFn: () =>
      api.editApprovalPayload(editing!.id, {
        recipientAddress: editRecipient,
        subject: editSubject,
        content: editContent,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['approvals'] });
      setEditing(null);
      notify(
        res.status === 'INVALIDATED'
          ? 'Payload edited — prior approval was automatically INVALIDATED and requires re-approval.'
          : 'Draft updated.',
        'info'
      );
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  function openEdit(item: ApprovalRequest) {
    setEditing(item);
    setEditRecipient(item.recipientAddress);
    setEditSubject(item.subject ?? '');
    setEditContent(item.content);
  }

  const items = approvalsQ.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">Human Approval Center</h1>
            <Badge tone="warning">MANDATORY OUTBOUND GATE</Badge>
          </div>
          <p className="text-sm text-[#A1A1A1] mt-1">
            Every outbound email, call, SMS, and WhatsApp message requires explicit approval tied to an exact SHA-256 payload hash.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Approval status filter">
        {['ALL', 'PENDING', 'APPROVED', 'INVALIDATED', 'REJECTED', 'COMPLETED', 'FAILED'].map((st) => (
          <button
            key={st}
            type="button"
            role="tab"
            aria-selected={statusFilter === st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === st
                ? 'border-white bg-white text-black'
                : 'border-[#292929] bg-[#111111] text-[#A1A1A1] hover:text-white'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {approvalsQ.isLoading && <LoadingState label="Loading approval queue..." />}
      {approvalsQ.error && <ErrorState message={(approvalsQ.error as Error).message} onRetry={() => approvalsQ.refetch()} />}

      {!approvalsQ.isLoading && items.length === 0 && (
        <EmptyState
          title="No approval items in this filter"
          description="Generate a draft in AI Email Studio or prepare a call script to queue an approval item."
        />
      )}

      <div className="space-y-4">
        {items.map((item) => (
          <Card key={item.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={getApprovalTone(item.status)}>{item.status}</Badge>
                  <Badge tone="primary">{item.channel}</Badge>
                  <Badge tone="cyan">{item.executionMode}</Badge>
                  <span className="text-base font-semibold text-white">{item.leadName}</span>
                  <span className="text-xs text-[#A1A1A1]">→ {item.recipientAddress}</span>
                </div>
                <p className="text-xs text-[#A1A1A1]">
                  Source: {item.contactSource} • Consent: <strong className="text-white">{item.consentStatus}</strong> • Hash v{item.payloadVersion}:{' '}
                  <code className="text-white">{item.payloadHash.slice(0, 16)}…</code>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => setHistoryId(item.id)}>
                  History
                </Button>
                {item.status !== 'COMPLETED' && (
                  <Button size="sm" variant="secondary" onClick={() => openEdit(item)}>
                    <Edit3 className="h-3.5 w-3.5" /> Edit Payload
                  </Button>
                )}

                {hasPermission('APPROVALS_DECIDE') && (item.status === 'PENDING' || item.status === 'INVALIDATED') && (
                  <>
                    <Button
                      size="sm"
                      variant="success"
                      disabled={item.suppressionBlocked || decideMut.isPending}
                      onClick={() => decideMut.mutate({ id: item.id, decision: 'APPROVE' })}
                    >
                      <Check className="h-3.5 w-3.5" /> Approve Exact Payload
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={decideMut.isPending}
                      onClick={() => decideMut.mutate({ id: item.id, decision: 'REJECT' })}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </>
                )}

                {hasPermission('OUTBOUND_EXECUTE') && item.status === 'APPROVED' && (
                  <Button
                    size="sm"
                    disabled={executeMut.isPending}
                    onClick={() => executeMut.mutate(item.id)}
                  >
                    <Play className="h-3.5 w-3.5" /> Execute ({item.executionMode})
                  </Button>
                )}
              </div>
            </div>

            {!hasPermission('APPROVALS_DECIDE') && (item.status === 'PENDING' || item.status === 'INVALIDATED') && (
              <p className="mt-3 text-xs text-[#D4D4D4] flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5" />
                Your role ({session?.activeWorkspace.role}) cannot approve or execute outbound actions.
              </p>
            )}

            {item.subject && <p className="mt-3 text-sm font-semibold text-white">Subject: {item.subject}</p>}
            <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-[#292929] bg-[#111111] p-3.5 font-sans text-xs leading-relaxed text-white">
              {item.content}
            </pre>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1A1]">
              <span>AI Rationale: {item.aiRationale}</span>
              {item.providerResult && <span className="text-white font-medium">{item.providerResult}</span>}
            </div>
            {item.riskWarnings.length > 0 && (
              <div className="mt-2 space-y-1">
                {item.riskWarnings.map((w) => (
                  <p key={w} className="text-xs text-[#D4D4D4]">⚠ {w}</p>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      <ModalDialog open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Approval Payload">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editMut.mutate();
          }}
          className="space-y-4"
        >
          {editing?.status === 'APPROVED' && (
            <div className="rounded-xl border border-white/30 bg-[#111111] p-3 text-xs text-[#D4D4D4]">
              Security Notice: This item is currently APPROVED. Saving changes to the recipient or message content will automatically set status to INVALIDATED and require fresh human approval.
            </div>
          )}
          <div>
            <label htmlFor="ed-rec" className="block text-xs text-[#D4D4D4] mb-1">Recipient Address</label>
            <input id="ed-rec" required value={editRecipient} onChange={(e) => setEditRecipient(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="ed-sub" className="block text-xs text-[#D4D4D4] mb-1">Subject</label>
            <input id="ed-sub" value={editSubject} onChange={(e) => setEditSubject(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="ed-body" className="block text-xs text-[#D4D4D4] mb-1">Message / Script Content</label>
            <textarea id="ed-body" rows={6} required value={editContent} onChange={(e) => setEditContent(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" disabled={editMut.isPending}>Save Payload</Button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={Boolean(historyId)} onClose={() => setHistoryId(null)} title="Approval Audit & Version History">
        {historyQ.isLoading ? (
          <LoadingState label="Loading immutable approval history..." />
        ) : (
          <div className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-white mb-2">Payload Versions</p>
              <div className="space-y-2">
                {(historyQ.data?.versions ?? []).map((v) => (
                  <div key={v.payloadVersion} className="rounded-xl border border-[#292929] bg-[#111111] p-3">
                    <p className="text-white font-semibold">v{v.payloadVersion} • {v.channel} → {v.recipientAddress}</p>
                    <p className="text-[#A1A1A1] font-mono mt-0.5">Hash: {v.payloadHash.slice(0, 24)}…</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold text-white mb-2">Human Decisions</p>
              {(historyQ.data?.decisions ?? []).length === 0 ? (
                <p className="text-[#A1A1A1]">No human decision recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {(historyQ.data?.decisions ?? []).map((d, idx) => (
                    <div key={`${d.decidedAt}-${idx}`} className="rounded-xl border border-[#292929] bg-[#111111] p-3">
                      <p className="text-white font-semibold">{d.decision} by {d.actorName}</p>
                      {d.comment && <p className="text-[#D4D4D4] mt-0.5">{d.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

export function EmailStudioPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const [selectedLeadId, setSelectedLeadId] = useState(params.get('leadId') ?? '');
  const [channel, setChannel] = useState<'EMAIL' | 'WHATSAPP'>('EMAIL');
  const [tone, setTone] = useState<'FORMAL' | 'PROFESSIONAL' | 'FRIENDLY'>('PROFESSIONAL');
  const [goal, setGoal] = useState('schedule a private property tour');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [rationale, setRationale] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [revisions, setRevisions] = useState<Array<{ id: string; label: string; subject: string; body: string }>>([]);

  const leadsQ = useQuery({
    queryKey: ['leads', session?.activeWorkspace.id],
    queryFn: () => api.listLeads(),
  });
  const templatesQ = useQuery({
    queryKey: ['outreach-templates', session?.activeWorkspace.id],
    queryFn: () => api.listTemplates(),
  });

  const leads = leadsQ.data?.items ?? [];
  const templates = templatesQ.data?.items ?? [];
  const activeLead = leads.find((l) => l.id === selectedLeadId) ?? leads[0];

  const saveTemplateMut = useMutation({
    mutationFn: () =>
      api.createTemplate({
        name: templateName.trim() || `Template (${activeLead?.category ?? 'ALL'})`,
        channel: 'EMAIL',
        leadCategory: activeLead?.category ?? 'ALL',
        subjectTemplate: subject,
        bodyTemplate: body,
      }),
    onSuccess: () => {
      setTemplateName('');
      qc.invalidateQueries({ queryKey: ['outreach-templates'] });
      notify('Reusable template saved to workspace library.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  function pushRevision(label: string, nextSub: string, nextBody: string) {
    setRevisions((prev) => [
      { id: `${Date.now()}`, label, subject: nextSub, body: nextBody },
      ...prev.slice(0, 5),
    ]);
  }

  const draftMut = useMutation({
    mutationFn: () =>
      api.generateAiEmailDraft({
        leadId: activeLead!.id,
        channel,
        tone,
        goal,
      }),
    onSuccess: (res) => {
      setSubject(res.subject);
      setBody(res.body);
      setRationale(res.rationale);
      setWarnings(res.missingDataWarnings);
      pushRevision(`AI Draft (${tone})`, res.subject, res.body);
      notify(
        `Draft generated by ${res.provider}${res.tokensUsed ? ` (${res.tokensUsed} tokens)` : ''}.`,
        'success'
      );
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const rewriteMut = useMutation({
    mutationFn: (mode: 'SHORTEN' | 'IMPROVE') =>
      api.rewriteAiDraft({
        channel,
        mode,
        subject: subject.trim() || undefined,
        content: body.trim(),
        goal,
      }),
    onSuccess: (res, mode) => {
      setSubject(res.subject);
      setBody(res.body);
      setRationale(res.rationale);
      pushRevision(mode === 'SHORTEN' ? 'Shortened Draft' : 'Improved Draft', res.subject, res.body);
      notify(`Draft updated via ${res.provider}${res.tokensUsed ? ` (${res.tokensUsed} tokens)` : ''}.`, 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  function shortenDraft() {
    if (!body.trim()) return;
    rewriteMut.mutate('SHORTEN');
  }

  function rewriteDraft() {
    if (!body.trim()) {
      notify('Write or generate a draft first, then click Improve Message.', 'info');
      return;
    }
    rewriteMut.mutate('IMPROVE');
  }

  const subjectSuggestions = activeLead
    ? [
        `Next steps for your ${activeLead.category.toLowerCase()} inquiry, ${activeLead.fullName}`,
        `Curated options ready for review — ${activeLead.fullName}`,
        `Quick 15-min consultation: ${goal}`,
      ]
    : [];

  const submitApprovalMut = useMutation({
    mutationFn: () =>
      api.createApprovalDraft({
        leadId: activeLead!.id,
        channel,
        actionType: channel === 'WHATSAPP' ? 'WHATSAPP_SEND' : 'EMAIL_SEND',
        recipientAddress: channel === 'WHATSAPP' ? (activeLead!.phone || activeLead!.email || 'missing-phone') : (activeLead!.email ?? 'missing-email@example.com'),
        subject: channel === 'WHATSAPP' ? undefined : subject,
        content: body,
        aiRationale: rationale,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['approvals'] });
      notify('Submitted to Human Approval Center. Nothing will send until approved.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-white">Create Email Draft</h1>
          <Badge tone="cyan">SAFE DRAFT — REVIEW BEFORE SENDING</Badge>
        </div>
        <p className="text-sm text-[#A1A1A1] mt-1">
          AI uses only saved client details (budget, location, timeline) to write a clear message. Nothing sends until you approve it.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="1. Choose Client &amp; Writing Style">
          <div className="space-y-4">
            <div>
              <label htmlFor="es-lead" className="block text-xs text-[#D4D4D4] mb-1">Client</label>
              <select
                id="es-lead"
                value={activeLead?.id ?? ''}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
              >
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.fullName} ({l.category})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="es-channel" className="block text-xs text-[#D4D4D4] mb-1">Channel</label>
              <select
                id="es-channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'EMAIL' | 'WHATSAPP')}
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
              >
                <option value="EMAIL">Email</option>
                <option value="WHATSAPP">WhatsApp</option>
              </select>
            </div>
            <div>
              <label htmlFor="es-tone" className="block text-xs text-[#D4D4D4] mb-1">Tone</label>
              <select
                id="es-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as 'FORMAL' | 'PROFESSIONAL' | 'FRIENDLY')}
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
              >
                <option value="FORMAL">Formal</option>
                <option value="PROFESSIONAL">Professional</option>
                <option value="FRIENDLY">Friendly</option>
              </select>
            </div>
            <div>
              <label htmlFor="es-goal" className="block text-xs text-[#D4D4D4] mb-1">Outreach Goal</label>
              <input
                id="es-goal"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
            <Button className="w-full" disabled={!activeLead || draftMut.isPending} onClick={() => draftMut.mutate()}>
              <Sparkles className="h-4 w-4" /> {draftMut.isPending ? 'Generating via AI...' : 'Generate Message'}
            </Button>
            {(draftMut.error || rewriteMut.error) && (
              <div role="alert" className="rounded-xl border border-white/30 bg-[#111111] p-3 text-xs text-white">
                {((draftMut.error || rewriteMut.error) as Error).message}
              </div>
            )}

            <div className="border-t border-[#292929] pt-4 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A1A1A1]">Reusable Email Templates</p>
              {templates.length === 0 ? (
                <p className="text-xs text-[#737373]">No saved templates yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSubject(tpl.subjectTemplate ?? '');
                        setBody(tpl.bodyTemplate);
                        notify(`Loaded template "${tpl.name}".`, 'info');
                      }}
                      className="w-full text-left rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white hover:border-white transition"
                    >
                      <p className="font-semibold truncate">{tpl.name}</p>
                      <p className="text-[11px] text-[#A1A1A1] truncate">{tpl.leadCategory} • {tpl.subjectTemplate || 'No subject'}</p>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  aria-label="New template name"
                  placeholder="Save current as template..."
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  className="flex-1 rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-xs text-white"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!body.trim() || saveTemplateMut.isPending}
                  onClick={() => saveTemplateMut.mutate()}
                >
                  Save
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2" title="2. Preview &amp; Review Before Sending">
          {rationale && (
            <div className="mb-4 rounded-xl border border-[#292929] bg-[#111111] p-3 text-xs text-[#D4D4D4]">
              <span className="font-semibold text-white">Why AI suggested this message:</span> {rationale}
            </div>
          )}
          {warnings.length > 0 && (
            <div className="mb-4 rounded-xl border border-white/30 bg-[#111111] p-3 text-xs text-[#D4D4D4] space-y-1">
              {warnings.map((w) => (
                <p key={w}>⚠ {w}</p>
              ))}
            </div>
          )}
          <div className="space-y-4">
            {subjectSuggestions.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A1A1A1] mb-1.5">Subject Suggestions</p>
                <div className="flex flex-wrap gap-1.5">
                  {subjectSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSubject(s)}
                      className="rounded-full border border-[#292929] bg-[#111111] px-3 py-1 text-[11px] text-[#A1A1A1] hover:border-white hover:text-white transition"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label htmlFor="es-sub" className="block text-xs text-[#D4D4D4] mb-1">Subject</label>
              <input id="es-sub" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Generate or write subject..." className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="es-body" className="block text-xs text-[#D4D4D4]">Email Body</label>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" disabled={!body.trim() || rewriteMut.isPending} onClick={shortenDraft}>
                    {rewriteMut.isPending ? 'Updating...' : 'Make Shorter'}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={!body.trim() || rewriteMut.isPending} onClick={rewriteDraft}>
                    {rewriteMut.isPending ? 'Updating...' : 'Improve Message'}
                  </Button>
                </div>
              </div>
              <textarea id="es-body" rows={8} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Generate or write personalized email..." className="w-full rounded-xl border border-[#292929] bg-[#111111] p-3 text-sm text-white" />
            </div>
            {revisions.length > 0 && (
              <div className="rounded-xl border border-[#292929] bg-[#111111] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A1A1A1] mb-2">Revision History</p>
                <div className="flex flex-wrap gap-2">
                  {revisions.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setSubject(r.subject);
                        setBody(r.body);
                      }}
                      className="rounded-lg border border-[#292929] bg-[#181818] px-2.5 py-1 text-[11px] text-white hover:border-white"
                    >
                      Restore: {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#A1A1A1]">
                Recipient: {activeLead?.email || 'Missing email'} • Transport: Human Approval Gate Required
              </span>
              <Button
                disabled={!activeLead || !body.trim() || !activeLead.email || submitApprovalMut.isPending}
                onClick={() => submitApprovalMut.mutate()}
              >
                <Send className="h-4 w-4" /> Review Before Sending
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function InboxPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [simLeadId, setSimLeadId] = useState('');
  const [simBody, setSimBody] = useState('Can we schedule a tour for Thursday at 2 PM?');
  const [threadQuery, setThreadQuery] = useState('');

  const convQ = useQuery({
    queryKey: ['conversations', session?.activeWorkspace.id],
    queryFn: () => api.listConversations(),
  });
  const leadsQ = useQuery({
    queryKey: ['leads', session?.activeWorkspace.id],
    queryFn: () => api.listLeads(),
  });

  const simMut = useMutation({
    mutationFn: () =>
      api.simulateInboundReply(
        simLeadId || leadsQ.data!.items[0].id,
        simBody,
        'EMAIL'
      ),
    onSuccess: (thread) => {
      qc.invalidateQueries({ queryKey: ['conversations'] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      notify(`Simulated reply classified as ${thread.intentClassification}`, 'info');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const threads = (convQ.data?.items ?? []).filter((t) => {
    const q = threadQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      t.leadName.toLowerCase().includes(q) ||
      (t.aiSummary ?? '').toLowerCase().includes(q) ||
      (t.intentClassification ?? '').toLowerCase().includes(q) ||
      t.messages.some((m) => m.body.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">Unified Communication Inbox</h1>
            <Badge tone="warning">SIMULATED DEMO THREADS</Badge>
          </div>
          <p className="text-sm text-[#A1A1A1] mt-1">
            AI summarizes conversations, classifies intent, detects unsubscribe requests, and drafts replies for human review.
          </p>
        </div>
      </div>

      <Card title="Simulate Inbound Reply (Test Reply Intelligence & Opt-Out Detection)">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="min-w-[200px]">
            <label htmlFor="sim-lead" className="block text-xs text-[#D4D4D4] mb-1">Lead</label>
            <select
              id="sim-lead"
              value={simLeadId || (leadsQ.data?.items[0]?.id ?? '')}
              onChange={(e) => setSimLeadId(e.target.value)}
              className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
            >
              {(leadsQ.data?.items ?? []).map((l) => (
                <option key={l.id} value={l.id}>{l.fullName}</option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[240px]">
            <label htmlFor="sim-msg" className="block text-xs text-[#D4D4D4] mb-1">Inbound Reply Text (try typing &quot;unsubscribe&quot;)</label>
            <input id="sim-msg" value={simBody} onChange={(e) => setSimBody(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white" />
          </div>
          <Button size="sm" onClick={() => simMut.mutate()} disabled={simMut.isPending}>
            Simulate Reply
          </Button>
        </div>
      </Card>

      {convQ.isLoading && <LoadingState label="Loading threads..." />}
      <div className="flex items-center justify-between gap-3">
        <input
          type="search"
          aria-label="Search conversation history"
          placeholder="Search threads by lead, intent, summary, or message text..."
          value={threadQuery}
          onChange={(e) => setThreadQuery(e.target.value)}
          className="w-full max-w-md rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
        />
        <span className="text-xs text-[#A1A1A1]">{threads.length} conversation threads</span>
      </div>
      <div className="space-y-4">
        {threads.map((t) => (
          <Card key={t.id}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-white" />
                <span className="font-semibold text-white">{t.leadName}</span>
                <Badge tone="cyan">{t.channel}</Badge>
                {t.isSimulated && <Badge tone="warning">DEMO</Badge>}
              </div>
              {t.intentClassification && <Badge tone="violet">Intent: {t.intentClassification}</Badge>}
            </div>
            {t.aiSummary && <p className="text-xs text-[#D4D4D4] mb-3">AI Summary: {t.aiSummary}</p>}
            <div className="space-y-2">
              {t.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 text-xs ${
                    m.direction === 'INBOUND'
                      ? 'border-[#292929] bg-[#111111]'
                      : 'border-white/30 bg-[#111111]'
                  }`}
                >
                  <div className="flex justify-between text-[#A1A1A1] mb-1">
                    <span>{m.direction}: {m.sender}</span>
                    <span>{m.status}</span>
                  </div>
                  <p className="text-white">{m.body}</p>
                </div>
              ))}
            </div>
            {t.suggestedReply && (
              <div className="mt-3 rounded-xl border border-white/30 bg-[#111111] p-3 text-xs text-white">
                <strong>AI Suggested Reply (Human Review Required):</strong> {t.suggestedReply}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

export function CallingPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const [leadId, setLeadId] = useState(params.get('leadId') ?? '');

  const callsQ = useQuery({
    queryKey: ['calls', session?.activeWorkspace.id],
    queryFn: () => api.listCalls(),
  });
  const leadsQ = useQuery({
    queryKey: ['leads', session?.activeWorkspace.id],
    queryFn: () => api.listLeads(),
  });

  const prepMut = useMutation({
    mutationFn: () => api.prepareCall({ leadId: leadId || leadsQ.data!.items[0].id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['calls'] });
      qc.invalidateQueries({ queryKey: ['approvals'] });
      notify('Outbound call script created & queued for Human Approval.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const calls = callsQ.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">AI Calling &amp; Voice Intelligence</h1>
            <Badge tone="neutral">Twilio Voice Adapter (Approval Required)</Badge>
          </div>
          <p className="text-sm text-[#A1A1A1] mt-1">
            Outbound calls require explicit human approval. No browser audio faking or silent cold dialing.
          </p>
        </div>
      </div>

      <Card title="Prepare Consent-Verified Outbound Call">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="min-w-[260px]">
            <label htmlFor="call-lead" className="block text-xs text-[#D4D4D4] mb-1">Select Lead</label>
            <select
              id="call-lead"
              value={leadId || (leadsQ.data?.items[0]?.id ?? '')}
              onChange={(e) => setLeadId(e.target.value)}
              className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
            >
              {(leadsQ.data?.items ?? []).map((l) => (
                <option key={l.id} value={l.id}>{l.fullName} ({l.phone || 'No phone'})</option>
              ))}
            </select>
          </div>
          <Button onClick={() => prepMut.mutate()} disabled={prepMut.isPending}>
            <PhoneCall className="h-4 w-4" /> Prepare Call &amp; Queue Approval
          </Button>
        </div>
      </Card>

      {callsQ.isLoading && <LoadingState label="Loading call logs..." />}
      <div className="space-y-4">
        {calls.map((c) => (
          <Card key={c.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone="primary">{c.direction}</Badge>
                <Badge tone="warning">{c.status}</Badge>
                <span className="font-semibold text-white">{c.leadName}</span>
                <span className="text-xs text-[#A1A1A1]">{c.phoneNumber}</span>
              </div>
              <span className="text-xs text-[#A1A1A1]">{c.provider} • {c.durationSeconds}s</span>
            </div>
            <p className="mt-2 text-xs text-[#D4D4D4]"><strong>Script:</strong> {c.script}</p>
            {c.transcript && (
              <div className="mt-2 rounded-xl border border-[#292929] bg-[#111111] p-3 text-xs text-[#D4D4D4]">
                <strong>Transcript (SIMULATED):</strong> {c.transcript}
              </div>
            )}
            <p className="mt-2 text-xs text-white">{c.aiSummary} — {c.consentMetadata}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
