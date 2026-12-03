import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, GitMerge, Plus, Search, ShieldOff, Sparkles, Upload } from 'lucide-react';
import type { DiscoveryCandidate, Lead, LeadCategory, LeadStage } from '@leadpilot/shared-types';
import { getPriorityTone } from '@leadpilot/design-system';
import { useAuth } from '../../lib/auth';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ModalDialog,
  ScoreBar,
} from '../../components/ui';

export function LeadsPage({ defaultCategory }: { defaultCategory?: LeadCategory }) {
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>(defaultCategory ?? 'ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'score' | 'name' | 'updated'>('score');
  const [savedView, setSavedView] = useState<'ALL' | 'HOT' | 'SUPPRESSED'>('ALL');
  const [urlParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'table' | 'cards' | 'kanban'>('table');
  const [createOpen, setCreateOpen] = useState(() => urlParams.get('new') === '1');
  const [dupClusters, setDupClusters] = useState<Array<{ matchKey: string; leadIds: string[]; fullNames: string[] }> | null>(null);

  const dupScanMut = useMutation({
    mutationFn: () => api.listDuplicates(),
    onSuccess: (res) => {
      setDupClusters(res.clusters);
      notify(res.clusters.length === 0 ? 'No duplicate lead clusters found.' : `Detected ${res.clusters.length} duplicate cluster(s).`, 'info');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const mergeMut = useMutation({
    mutationFn: ({ primaryId, duplicateId }: { primaryId: string; duplicateId: string }) =>
      api.mergeLeads(primaryId, duplicateId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      dupScanMut.mutate();
      notify('Duplicate lead merged into primary record.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  // Create lead form state (supports Real Estate Buyer & Seller fields)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<LeadCategory>(defaultCategory ?? 'BUYER');
  const [location, setLocation] = useState('');
  const [propertyType, setPropertyType] = useState('Single Family Home');
  const [budgetOrPrice, setBudgetOrPrice] = useState('');
  const [leadNotes, setLeadNotes] = useState('');

  const leadsQ = useQuery({
    queryKey: ['leads', session?.activeWorkspace.id, search, categoryFilter, stageFilter],
    queryFn: () =>
      api.listLeads({
        search: search || undefined,
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
        stage: stageFilter === 'ALL' ? undefined : stageFilter,
      }),
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const created = await api.createLead({
        fullName,
        email: email || null,
        phone: phone || null,
        category,
        industryCode: session?.activeWorkspace.industryCode ?? 'real-estate',
        consentStatus: 'GRANTED',
        consentSource: 'Manual CRM Creation',
        buyerProfile:
          category === 'BUYER' || category === 'INVESTOR' || category === 'TENANT' || category === 'COMMERCIAL_BUYER'
            ? {
                preferredLocation: location || undefined,
                propertyType,
                maxBudget: budgetOrPrice ? Number(budgetOrPrice) : undefined,
              }
            : null,
        sellerProfile:
          category === 'SELLER' || category === 'PROPERTY_OWNER' || category === 'LANDLORD' || category === 'COMMERCIAL_SELLER'
            ? {
                propertyLocation: location || undefined,
                propertyType,
                expectedSalePrice: budgetOrPrice ? Number(budgetOrPrice) : undefined,
                ownershipAuthorityStatus: 'SOLE_OWNER',
              }
            : null,
      });
      if (leadNotes.trim()) {
        await api.addLeadNote(created.id, leadNotes.trim()).catch(() => undefined);
      }
      return created;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      setCreateOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setLocation('');
      setBudgetOrPrice('');
      setLeadNotes('');
      notify('Client lead added successfully.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const unsubMut = useMutation({
    mutationFn: (id: string) => api.unsubscribeLead(id, 'Manual opt-out from CRM'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      notify('Lead unsubscribed and added to workspace suppression list.', 'info');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  function exportCsv(items: Lead[]) {
    const header = 'id,fullName,email,phone,category,stage,score,consentStatus,isDemo\n';
    const body = items
      .map((l) =>
        [l.id, `"${l.fullName}"`, l.email ?? '', l.phone ?? '', l.category, l.stage, l.score.overallScore, l.consentStatus, l.isDemo].join(',')
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leadpilot-leads-${session?.activeWorkspace.slug ?? 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const leads = useMemo(() => {
    let list = [...(leadsQ.data?.items ?? [])];
    if (savedView === 'HOT') list = list.filter((l) => l.score.priority === 'HOT');
    if (savedView === 'SUPPRESSED') list = list.filter((l) => l.doNotContact || l.consentStatus === 'UNSUBSCRIBED');
    if (sortBy === 'score') list.sort((a, b) => b.score.overallScore - a.score.overallScore);
    else if (sortBy === 'name') list.sort((a, b) => a.fullName.localeCompare(b.fullName));
    return list;
  }, [leadsQ.data?.items, savedView, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {defaultCategory === 'BUYER'
              ? 'Real Estate Buyers'
              : defaultCategory === 'SELLER'
                ? 'Real Estate Sellers'
                : 'CRM Leads Directory'}
          </h1>
          <p className="text-sm text-[#A1A1A1] mt-1">
            Tenant-isolated CRM with explainable AI qualification, consent status, and buyer/seller profiles.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission('LEADS_WRITE') && (
            <Button variant="secondary" size="sm" disabled={dupScanMut.isPending} onClick={() => dupScanMut.mutate()}>
              <GitMerge className="h-3.5 w-3.5" /> Scan Duplicates
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => exportCsv(leads)}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
          {hasPermission('LEADS_WRITE') && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New Lead
            </Button>
          )}
        </div>
      </div>

      {dupClusters && (
        <Card
          title="Duplicate Detection &amp; Merge"
          subtitle={`${dupClusters.length} duplicate cluster(s) detected by email or phone match`}
          actions={
            <Button size="sm" variant="secondary" onClick={() => setDupClusters(null)}>
              Close
            </Button>
          }
        >
          {dupClusters.length === 0 ? (
            <p className="text-xs text-[#A1A1A1]">All active CRM records in this workspace have unique contact keys.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {dupClusters.map((c) => (
                <div key={c.matchKey} className="rounded-xl border border-[#292929] bg-[#111111] p-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-white">Match Key: {c.matchKey}</p>
                    <p className="text-[#A1A1A1] mt-0.5">Records: {c.fullNames.join('  •  ')}</p>
                  </div>
                  {c.leadIds.length >= 2 && (
                    <Button
                      size="sm"
                      disabled={mergeMut.isPending}
                      onClick={() => mergeMut.mutate({ primaryId: c.leadIds[0], duplicateId: c.leadIds[1] })}
                    >
                      <GitMerge className="h-3.5 w-3.5" /> Merge Into {c.fullNames[0]}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Filters & View Switcher */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <search className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-[#A1A1A1] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search leads"
                placeholder="Search by name, email, or summary..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-[#292929] bg-[#111111] pl-9 pr-3 py-2 text-sm text-white"
              />
            </div>
            <select
              aria-label="Filter by lead category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
            >
              <option value="ALL">All Categories</option>
              <option value="BUYER">Buyer</option>
              <option value="SELLER">Seller</option>
              <option value="INVESTOR">Investor</option>
              <option value="COMMERCIAL_BUYER">Commercial Buyer</option>
              <option value="TENANT">Tenant</option>
              <option value="LANDLORD">Landlord</option>
              <option value="GENERAL_B2B">General B2B</option>
            </select>
            <select
              aria-label="Filter by lead stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
            >
              <option value="ALL">All Stages</option>
              {(['NEW', 'QUALIFIED', 'NURTURING', 'MEETING_BOOKED', 'PROPOSAL', 'WON', 'LOST'] as LeadStage[]).map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <select
              aria-label="Sort leads"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'score' | 'name' | 'updated')}
              className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white"
            >
              <option value="score">Sort: Score High → Low</option>
              <option value="name">Sort: Name A → Z</option>
              <option value="updated">Sort: Recently Updated</option>
            </select>
          </search>

          <div className="flex rounded-xl border border-[#292929] bg-[#111111] p-1 text-xs">
            {(['table', 'cards', 'kanban'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`rounded-lg px-3 py-1.5 font-medium capitalize ${
                  viewMode === m ? 'bg-white text-black' : 'text-[#A1A1A1] hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-[#292929] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#A1A1A1]">Saved Views:</span>
          {(
            [
              ['ALL', 'All Workspace Leads'],
              ['HOT', 'HOT Priority Leads'],
              ['SUPPRESSED', 'Suppressed / Opted Out'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSavedView(key)}
              className={`rounded-full border px-3 py-1 transition ${
                savedView === key
                  ? 'border-white bg-white text-black font-semibold'
                  : 'border-[#292929] bg-black text-[#A1A1A1] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {leadsQ.isLoading && <LoadingState label="Loading leads..." />}
      {leadsQ.error && <ErrorState message={(leadsQ.error as Error).message} onRetry={() => leadsQ.refetch()} />}

      {!leadsQ.isLoading && !leadsQ.error && leads.length === 0 && (
        <EmptyState
          title="No leads match your filters"
          description="Create a lead manually, run Lead Discovery, or upload a validated CSV file."
          action={
            <Link to="/app/discovery" className="rounded-xl bg-white text-black px-4 py-2 text-xs font-semibold ">
              Open Lead Discovery
            </Link>
          }
        />
      )}

      {leads.length > 0 && viewMode === 'table' && (
        <Card>
          <div className="lp-table-region lp-responsive-table">
            <table className="w-full text-left text-sm border-collapse">
              <caption className="sr-only">Workspace CRM Leads</caption>
              <thead>
                <tr className="border-b border-[#292929] text-xs uppercase text-[#A1A1A1]">
                  <th scope="col" className="py-3 px-3">Lead</th>
                  <th scope="col" className="py-3 px-3">Category</th>
                  <th scope="col" className="py-3 px-3">Stage</th>
                  <th scope="col" className="py-3 px-3">AI Score</th>
                  <th scope="col" className="py-3 px-3">Consent</th>
                  <th scope="col" className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#292929]">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#1F1F1F]">
                    <td data-label="Lead" className="py-3 px-3">
                      <Link to={`/app/leads/${lead.id}`} className="font-semibold text-white hover:underline">
                        {lead.fullName}
                      </Link>
                      <div className="text-xs text-[#A1A1A1]">{lead.email || lead.phone || 'No direct contact'}</div>
                    </td>
                    <td data-label="Category" className="py-3 px-3">
                      <Badge tone="primary">{lead.category}</Badge>
                    </td>
                    <td data-label="Stage" className="py-3 px-3">
                      <Badge tone="neutral">{lead.stage}</Badge>
                    </td>
                    <td data-label="AI Score" className="py-3 px-3 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <Badge tone={getPriorityTone(lead.score.priority)}>{lead.score.overallScore}</Badge>
                        <span className="text-xs text-[#A1A1A1]">{lead.score.priority}</span>
                      </div>
                    </td>
                    <td data-label="Consent" className="py-3 px-3">
                      <Badge tone={lead.doNotContact || lead.consentStatus === 'UNSUBSCRIBED' ? 'danger' : lead.consentStatus === 'GRANTED' ? 'success' : 'warning'}>
                        {lead.doNotContact ? 'DO NOT CONTACT' : lead.consentStatus}
                      </Badge>
                    </td>
                    <td data-label="Actions" className="py-3 px-3 text-right space-x-2">
                      <Link
                        to={`/app/leads/${lead.id}`}
                        className="inline-block rounded-lg border border-[#292929] px-2.5 py-1 text-xs text-white hover:bg-[#181818]"
                      >
                        Open
                      </Link>
                      {hasPermission('LEADS_WRITE') && !lead.doNotContact && (
                        <button
                          type="button"
                          onClick={() => unsubMut.mutate(lead.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/30 px-2.5 py-1 text-xs text-white hover:bg-[#1F1F1F]"
                        >
                          <ShieldOff className="h-3 w-3" /> Opt Out
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {leads.length > 0 && viewMode === 'cards' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {leads.map((lead) => (
            <Card key={lead.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link to={`/app/leads/${lead.id}`} className="text-base font-semibold text-white hover:text-white">
                    {lead.fullName}
                  </Link>
                  <p className="text-xs text-[#A1A1A1] mt-0.5">{lead.email || lead.phone}</p>
                </div>
                <Badge tone={getPriorityTone(lead.score.priority)}>{lead.score.overallScore}</Badge>
              </div>
              <p className="mt-3 text-xs text-[#D4D4D4] line-clamp-2">{lead.aiSummary}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                <Badge tone="primary">{lead.category}</Badge>
                <Badge tone="neutral">{lead.stage}</Badge>
                {lead.isDemo && <Badge tone="cyan">DEMO</Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {leads.length > 0 && viewMode === 'kanban' && (
        <div className="grid gap-4 lg:grid-cols-4">
          {(['NEW', 'QUALIFIED', 'MEETING_BOOKED', 'PROPOSAL'] as LeadStage[]).map((stage) => {
            const colLeads = leads.filter((l) => l.stage === stage);
            return (
              <div key={stage} className="rounded-2xl border border-[#292929] bg-[#111111] p-3.5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#D4D4D4]">{stage}</span>
                  <Badge>{colLeads.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {colLeads.map((l) => (
                    <Link
                      key={l.id}
                      to={`/app/leads/${l.id}`}
                      className="block rounded-xl border border-[#292929] bg-[#181818] p-3 hover:border-white/30"
                    >
                      <p className="text-sm font-semibold text-white">{l.fullName}</p>
                      <p className="text-xs text-[#A1A1A1] mt-1">{l.category} • Score {l.score.overallScore}</p>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Lead Modal — Beginner Friendly */}
      <ModalDialog open={createOpen} onClose={() => setCreateOpen(false)} title="Add New Client Lead">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nl-name" className="block text-xs font-medium text-[#D4D4D4] mb-1">Full Name *</label>
              <input id="nl-name" required placeholder="e.g., Jordan Taylor" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label htmlFor="nl-cat" className="block text-xs font-medium text-[#D4D4D4] mb-1">Lead Type *</label>
              <select id="nl-cat" value={category} onChange={(e) => setCategory(e.target.value as LeadCategory)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white">
                <option value="BUYER">Buyer</option>
                <option value="SELLER">Seller</option>
                <option value="INVESTOR">Investor</option>
                <option value="TENANT">Renter / Tenant</option>
                <option value="LANDLORD">Landlord</option>
                <option value="COMMERCIAL_BUYER">Commercial Buyer</option>
                <option value="BROKER_PARTNER">Broker Partner</option>
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nl-phone" className="block text-xs font-medium text-[#D4D4D4] mb-1">Phone Number</label>
              <input id="nl-phone" placeholder="e.g., +1-512-555-0144" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label htmlFor="nl-email" className="block text-xs font-medium text-[#D4D4D4] mb-1">Email (optional)</label>
              <input id="nl-email" type="email" placeholder="e.g., jordan@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="nl-ptype" className="block text-xs font-medium text-[#D4D4D4] mb-1">Interested In</label>
              <input id="nl-ptype" placeholder="e.g., 3 Bed Home" value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label htmlFor="nl-budget" className="block text-xs font-medium text-[#D4D4D4] mb-1">Budget ($)</label>
              <input id="nl-budget" inputMode="numeric" placeholder="750000" value={budgetOrPrice} onChange={(e) => setBudgetOrPrice(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label htmlFor="nl-loc" className="block text-xs font-medium text-[#D4D4D4] mb-1">Location</label>
              <input id="nl-loc" placeholder="Austin, TX" value={location} onChange={(e) => setLocation(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
            </div>
          </div>
          <div>
            <label htmlFor="nl-notes" className="block text-xs font-medium text-[#D4D4D4] mb-1">Notes</label>
            <textarea id="nl-notes" rows={2} placeholder="Helpful context (e.g., wants move-in before fall)..." value={leadNotes} onChange={(e) => setLeadNotes(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#181818] px-3 py-2 text-sm text-white" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMut.isPending}>Save Lead</Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { api, session, notify, hasPermission } = useAuth();
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [overrideScore, setOverrideScore] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [editStage, setEditStage] = useState<string>('');
  const [editOwnerName, setEditOwnerName] = useState<string>('');
  const [editTags, setEditTags] = useState<string>('');
  const [customKey, setCustomKey] = useState('preApprovalAmount');
  const [customVal, setCustomVal] = useState('');
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpTitle, setFollowUpTitle] = useState('');
  const [followUpDays, setFollowUpDays] = useState(1);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const followUpMut = useMutation({
    mutationFn: () =>
      api.createTask({
        leadId: id!,
        title: followUpTitle.trim() || `Follow up with ${detailQ.data?.lead.fullName ?? 'client'}`,
        description: 'Follow-up scheduled from Lead Details.',
        priority: followUpDays <= 1 ? 'HIGH' : 'MEDIUM',
        dueAt: new Date(Date.now() + followUpDays * 86400000).toISOString(),
      }),
    onSuccess: () => {
      setFollowUpOpen(false);
      setFollowUpTitle('');
      qc.invalidateQueries({ queryKey: ['tasks-meetings'] });
      notify('Follow-up scheduled in Tasks.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: () => api.requestLeadDeletion(id!, 'User deleted lead from CRM profile'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      notify('Lead soft-deleted and added to privacy erasure log.', 'info');
      navigate('/app/leads');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const detailQ = useQuery({
    queryKey: ['lead-detail', session?.activeWorkspace.id, id],
    queryFn: () => api.getLead(id!),
    enabled: Boolean(id),
  });

  const noteMut = useMutation({
    mutationFn: () => api.addLeadNote(id!, note),
    onSuccess: () => {
      setNote('');
      qc.invalidateQueries({ queryKey: ['lead-detail', session?.activeWorkspace.id, id] });
      notify('Note recorded on lead timeline.', 'success');
    },
  });

  const overrideMut = useMutation({
    mutationFn: () =>
      api.scoreLead(id!, {
        overallScore: Number(overrideScore),
        reason: overrideReason || 'Human advisor manual override',
      }),
    onSuccess: () => {
      setOverrideScore('');
      setOverrideReason('');
      qc.invalidateQueries({ queryKey: ['lead-detail', session?.activeWorkspace.id, id] });
      notify('Lead score updated with human override.', 'success');
    },
  });

  const teamQ = useQuery({
    queryKey: ['team', session?.activeWorkspace.id],
    queryFn: () => api.listTeam(),
  });

  const patchLeadMut = useMutation({
    mutationFn: () => {
      const leadCurrent = detailQ.data!.lead;
      const tagsList = editTags
        ? editTags.split(',').map((t) => t.trim()).filter(Boolean)
        : leadCurrent.tags;
      const nextCustom: Record<string, string | number | boolean | null> = { ...leadCurrent.customFields };
      if (customKey.trim() && customVal.trim()) {
        nextCustom[customKey.trim()] = customVal.trim();
      }
      return api.updateLead(id!, {
        stage: (editStage || leadCurrent.stage) as LeadStage,
        assignedAgentName: editOwnerName || leadCurrent.assignedAgentName || 'Marcus Vance',
        tags: tagsList,
        customFields: nextCustom,
      });
    },
    onSuccess: () => {
      setCustomVal('');
      qc.invalidateQueries({ queryKey: ['lead-detail', session?.activeWorkspace.id, id] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      notify('Lead owner, stage, tags, and custom fields saved.', 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const insightsMut = useMutation({
    mutationFn: () => api.generateLeadInsights(id!),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['lead-detail', session?.activeWorkspace.id, id] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      notify(`${res.nextBestAction || res.summary} (${res.provider}, ${res.tokensUsed} tokens)`, 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  if (detailQ.isLoading) return <LoadingState label="Loading lead profile..." />;
  if (detailQ.error) return <ErrorState message={(detailQ.error as Error).message} onRetry={() => detailQ.refetch()} />;

  const { lead, activities, approvals, deals } = detailQ.data!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/app/leads" className="text-xs text-[#A1A1A1] hover:text-white inline-block mb-1">
            ← Back to Leads
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-white">{lead.fullName}</h1>
            <Badge tone="primary">{lead.category}</Badge>
            <Badge tone={getPriorityTone(lead.score.priority)}>{lead.score.overallScore} ({lead.score.priority})</Badge>
            {lead.doNotContact && <Badge tone="danger">DO NOT CONTACT</Badge>}
          </div>
          <p className="text-sm text-[#A1A1A1] mt-1">
            {lead.phone || 'No phone'} • {lead.email || 'No email'} • Source: {lead.sourceAttribution}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/app/calls?leadId=${lead.id}`} className="rounded-xl border border-[#292929] bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-[#181818]">
            Call
          </Link>
          <Link to={`/app/email-studio?leadId=${lead.id}`} className="rounded-xl bg-white text-black px-4 py-2 text-xs font-semibold hover:bg-[#E5E5E5]">
            Send Message
          </Link>
          {hasPermission('LEADS_WRITE') && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setFollowUpOpen((v) => !v)}>
                Schedule Follow-up
              </Button>
              <Button size="sm" variant="danger" disabled={deleteMut.isPending} onClick={() => setConfirmDeleteOpen(true)}>
                Remove Lead
              </Button>
            </>
          )}
        </div>
      </div>

      <Card title="Next Recommended Action" subtitle="LeadPilot never sends messages or calls automatically">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-[220px]">
            <p className="text-sm font-medium text-white">{lead.score.suggestedNextAction}</p>
            {lead.aiSummary && <p className="text-xs text-[#A1A1A1]">{lead.aiSummary}</p>}
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={insightsMut.isPending}
            onClick={() => insightsMut.mutate()}
          >
            <Sparkles className="h-3.5 w-3.5" /> {insightsMut.isPending ? 'Refreshing AI...' : 'Refresh AI Insights'}
          </Button>
        </div>
        {insightsMut.error && (
          <div role="alert" className="mt-3 rounded-xl border border-white/30 bg-[#111111] px-3 py-2 text-xs text-white">
            {(insightsMut.error as Error).message}
          </div>
        )}
      </Card>

      {followUpOpen && (
        <Card title="Schedule Follow-up Reminder">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              followUpMut.mutate();
            }}
            className="flex flex-wrap gap-3 items-end text-xs"
          >
            <div className="flex-1 min-w-[220px]">
              <label htmlFor="fu-title" className="block text-[#D4D4D4] mb-1">Reminder Title</label>
              <input
                id="fu-title"
                placeholder={`Call ${lead.fullName} about next tour`}
                value={followUpTitle}
                onChange={(e) => setFollowUpTitle(e.target.value)}
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label htmlFor="fu-when" className="block text-[#D4D4D4] mb-1">When</label>
              <select
                id="fu-when"
                value={followUpDays}
                onChange={(e) => setFollowUpDays(Number(e.target.value))}
                className="rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-white"
              >
                <option value={0}>Today</option>
                <option value={1}>Tomorrow</option>
                <option value={3}>In 3 Days</option>
                <option value={7}>Next Week</option>
              </select>
            </div>
            <Button type="submit" size="sm" disabled={followUpMut.isPending}>Save Follow-up</Button>
          </form>
        </Card>
      )}

      <ModalDialog open={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)} title="Confirm Lead Removal">
        <div className="space-y-4 text-sm text-[#D4D4D4]">
          <p>
            Are you sure you want to remove <strong className="text-white">{lead.fullName}</strong>? The record will be soft-deleted and recorded in the workspace privacy deletion log.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDeleteOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={deleteMut.isPending}
              onClick={() => {
                setConfirmDeleteOpen(false);
                deleteMut.mutate();
              }}
            >
              Yes, Remove Lead
            </Button>
          </div>
        </div>
      </ModalDialog>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Explainable AI Qualification & Score Breakdown">
          <div className="grid gap-4 sm:grid-cols-2">
            <ScoreBar label="Data Completeness" score={lead.score.dataCompleteness} />
            <ScoreBar label="Budget / Price Fit" score={lead.score.budgetFit} />
            <ScoreBar label="Location Fit" score={lead.score.locationFit} />
            <ScoreBar label="Readiness Score" score={lead.score.readinessScore} />
          </div>
          <div className="mt-5 rounded-xl border border-[#292929] bg-[#111111] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A1A1A1]">Why this score was assigned</p>
            <ul className="mt-2 space-y-1.5 text-xs text-white">
              {lead.score.explanation.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-white font-medium">Suggested Next Action: {lead.score.suggestedNextAction}</p>
          </div>

          {hasPermission('LEADS_WRITE') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                overrideMut.mutate();
              }}
              className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#292929] pt-4"
            >
              <div>
                <label htmlFor="ov-score" className="block text-[11px] text-[#A1A1A1] mb-1">Human Score Override (0-100)</label>
                <input id="ov-score" type="number" min={0} max={100} required value={overrideScore} onChange={(e) => setOverrideScore(e.target.value)} className="w-32 rounded-xl border border-[#292929] bg-[#111111] px-3 py-1.5 text-xs text-white" />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label htmlFor="ov-reason" className="block text-[11px] text-[#A1A1A1] mb-1">Override Reason</label>
                <input id="ov-reason" required placeholder="Verified lender letter offline" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-1.5 text-xs text-white" />
              </div>
              <Button type="submit" size="sm" variant="secondary">Apply Override</Button>
            </form>
          )}
        </Card>

        <Card title="Profile & Compliance Details">
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Assigned Advisor</dt><dd className="font-semibold text-white">{lead.assignedAgentName || 'Unassigned'}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Stage</dt><dd className="font-semibold text-white">{lead.stage}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Consent Status</dt><dd className="font-semibold text-white">{lead.consentStatus}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Consent Source</dt><dd className="text-white">{lead.consentSource}</dd></div>
            <div className="flex justify-between"><dt className="text-[#A1A1A1]">Data Confidence</dt><dd className="text-white">{lead.dataConfidence}%</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-[#A1A1A1]">Tags</dt><dd className="text-right text-white">{lead.tags.length > 0 ? lead.tags.join(', ') : '—'}</dd></div>
            {Object.keys(lead.customFields ?? {}).length > 0 && (
              <div className="pt-2 border-t border-[#292929] space-y-1">
                <div className="font-semibold text-white">Custom Fields</div>
                {Object.entries(lead.customFields).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <dt className="text-[#A1A1A1]">{k}</dt>
                    <dd className="text-white">{String(v ?? '')}</dd>
                  </div>
                ))}
              </div>
            )}
            {lead.buyerProfile && (
              <>
                <div className="pt-2 border-t border-[#292929] font-semibold text-white">Buyer Requirements</div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Location</dt><dd>{lead.buyerProfile.preferredLocation || '—'}</dd></div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Property Type</dt><dd>{lead.buyerProfile.propertyType || '—'}</dd></div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Budget</dt><dd>${lead.buyerProfile.minBudget?.toLocaleString() ?? 0} – ${lead.buyerProfile.maxBudget?.toLocaleString() ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Financing</dt><dd>{lead.buyerProfile.financingStatus || '—'}</dd></div>
              </>
            )}
            {lead.sellerProfile && (
              <>
                <div className="pt-2 border-t border-[#292929] font-semibold text-white">Seller Property Profile</div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Property Location</dt><dd>{lead.sellerProfile.propertyLocation || '—'}</dd></div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Expected Price</dt><dd>${lead.sellerProfile.expectedSalePrice?.toLocaleString() ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Ownership</dt><dd>{lead.sellerProfile.ownershipAuthorityStatus || '—'}</dd></div>
                <div className="flex justify-between"><dt className="text-[#A1A1A1]">Docs Status</dt><dd>{lead.sellerProfile.documentationStatus || '—'}</dd></div>
              </>
            )}
          </dl>
          {hasPermission('LEADS_WRITE') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                patchLeadMut.mutate();
              }}
              className="mt-4 pt-4 border-t border-[#292929] space-y-2.5 text-xs"
            >
              <p className="font-semibold text-white">CRM Ownership, Stage &amp; Custom Fields</p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Update lead stage"
                  value={editStage || lead.stage}
                  onChange={(e) => setEditStage(e.target.value)}
                  className="rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-white"
                >
                  {(['NEW', 'QUALIFIED', 'NURTURING', 'MEETING_BOOKED', 'PROPOSAL', 'WON', 'LOST'] as LeadStage[]).map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <select
                  aria-label="Reassign advisor"
                  value={editOwnerName || lead.assignedAgentName || ''}
                  onChange={(e) => setEditOwnerName(e.target.value)}
                  className="rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-white"
                >
                  <option value="">Assign Advisor...</option>
                  {(teamQ.data?.members ?? []).map((m) => (
                    <option key={m.id} value={m.fullName}>{m.fullName}</option>
                  ))}
                </select>
              </div>
              <input
                aria-label="Lead tags comma separated"
                placeholder={`Tags (current: ${lead.tags.join(', ') || 'vip, westlake'})`}
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Custom field key"
                  placeholder="Field key"
                  value={customKey}
                  onChange={(e) => setCustomKey(e.target.value)}
                  className="rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-white"
                />
                <input
                  aria-label="Custom field value"
                  placeholder="Field value"
                  value={customVal}
                  onChange={(e) => setCustomVal(e.target.value)}
                  className="rounded-xl border border-[#292929] bg-[#111111] px-2.5 py-1.5 text-white"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="w-full" disabled={patchLeadMut.isPending}>
                Save CRM Metadata
              </Button>
            </form>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Notes & Activity Timeline">
          {hasPermission('LEADS_WRITE') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (note.trim()) noteMut.mutate();
              }}
              className="flex gap-2 mb-4"
            >
              <input
                aria-label="Add lead note"
                placeholder="Add an internal advisor note..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="flex-1 rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-xs text-white"
              />
              <Button type="submit" size="sm">Add Note</Button>
            </form>
          )}
          <div className="space-y-2.5 text-xs">
            {activities.length === 0 && <p className="text-[#A1A1A1]">No notes yet.</p>}
            {activities.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#292929] bg-[#111111] p-3">
                <div className="flex justify-between text-[#A1A1A1]">
                  <span className="font-semibold text-white">{a.title}</span>
                  <span>{new Date(a.createdAt).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-[#D4D4D4]">{a.description}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Approval History & Deals">
          <div className="space-y-3 text-xs">
            {approvals.map((app) => (
              <div key={app.id} className="rounded-xl border border-[#292929] bg-[#111111] p-3 flex justify-between items-center">
                <div>
                  <span className="font-semibold text-white">{app.channel} • {app.subject || 'Outbound Action'}</span>
                  <p className="text-[#A1A1A1] mt-0.5">Hash: {app.payloadHash.slice(0, 14)}...</p>
                </div>
                <Badge tone={app.status === 'COMPLETED' ? 'success' : app.status === 'PENDING' ? 'warning' : 'danger'}>
                  {app.status}
                </Badge>
              </div>
            ))}
            {deals.map((d) => (
              <div key={d.id} className="rounded-xl border border-white/30 bg-[#111111] p-3 flex justify-between items-center">
                <div>
                  <span className="font-semibold text-white">{d.title}</span>
                  <p className="text-[#A1A1A1] mt-0.5">{d.pipelineName} • {d.stageName}</p>
                </div>
                <span className="font-bold text-white">${d.value.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function DiscoveryPage() {
  const { api, session, notify } = useAuth();
  const qc = useQueryClient();
  const [city, setCity] = useState('Austin');
  const [area, setArea] = useState('Westlake Hills');
  const [category, setCategory] = useState<LeadCategory>('BUYER');
  const [propertyType, setPropertyType] = useState('Single Family');
  const [candidates, setCandidates] = useState<DiscoveryCandidate[]>([]);
  const [discoveryNotice, setDiscoveryNotice] = useState<{ configured: boolean; message: string; requiredCredentials?: string[] } | null>(null);
  const [savedSearches, setSavedSearches] = useState<Array<{ id: string; city: string; area: string; category: LeadCategory; propertyType: string }>>([
    { id: 'ss-1', city: 'Austin', area: 'Westlake Hills', category: 'BUYER', propertyType: 'Single Family' },
    { id: 'ss-2', city: 'Austin', area: 'Zilker Park', category: 'SELLER', propertyType: 'Modern Townhome' },
  ]);
  const [csvText, setCsvText] = useState(
    'fullName,email,phone,category,location,propertyType,consentStatus\nHannah Abbott (CSV Demo),hannah.abbott@example.com,+1-555-0181,BUYER,Austin TX,Condo,GRANTED\nBad Row,,+1-555-0182,BUYER,Austin TX,Condo,PENDING'
  );
  const [csvResult, setCsvResult] = useState<{
    importedCount: number;
    duplicateCount: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);

  const searchMut = useMutation({
    mutationFn: () =>
      api.searchDiscovery({
        industryCode: session?.activeWorkspace.industryCode ?? 'real-estate',
        country: 'USA',
        state: 'TX',
        city,
        area,
        category,
        propertyType,
      }),
    onSuccess: (res) => {
      setCandidates(res.candidates);
      setDiscoveryNotice(
        res.message
          ? { configured: Boolean(res.configured), message: res.message, requiredCredentials: res.requiredCredentials }
          : null
      );
      if (res.configured === false) {
        notify(res.message ?? 'External lead discovery provider is not configured.', 'info');
      } else {
        notify(`Loaded ${res.candidates.length} candidates from ${res.provider ?? res.mode}.`, 'success');
      }
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const importMut = useMutation({
    mutationFn: (id: string) => api.importDiscoveryCandidate(id),
    onSuccess: (lead) => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      notify(`Imported ${lead.fullName} into CRM.`, 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  const csvMut = useMutation({
    mutationFn: () => {
      const lines = csvText.trim().split('\n').filter(Boolean);
      const headers = lines[0].split(',').map((h) => h.trim());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',');
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = (cols[i] ?? '').trim();
        });
        return obj;
      });
      return api.importCsvLeads(rows);
    },
    onSuccess: (res) => {
      setCsvResult(res);
      qc.invalidateQueries({ queryKey: ['leads'] });
      notify(`CSV processed: ${res.importedCount} imported, ${res.errors.length} validation errors.`, 'success');
    },
    onError: (err) => notify((err as Error).message, 'error'),
  });

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-white">Lead Discovery &amp; CSV Ingestion</h1>
          <Badge tone="neutral">REAL PROVIDERS &amp; CSV</Badge>
        </div>
        <p className="text-sm text-[#A1A1A1] mt-1">
          Searches your configured external provider (Google Places / Apollo) or ingests verified CSV / manual leads with duplicate detection. Zero fabricated prospects.
        </p>
      </div>

      {discoveryNotice && !discoveryNotice.configured && (
        <Card title="External Lead Discovery Not Configured">
          <p className="text-xs text-[#D4D4D4]">{discoveryNotice.message}</p>
          {discoveryNotice.requiredCredentials && discoveryNotice.requiredCredentials.length > 0 && (
            <p className="mt-2 font-mono text-[11px] text-[#A1A1A1]">
              Required credentials: {discoveryNotice.requiredCredentials.join(', ')}
            </p>
          )}
        </Card>
      )}

      <Card title="Audience Builder (Google Places / Apollo API)">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="d-city" className="block text-xs text-[#D4D4D4] mb-1">City</label>
            <input id="d-city" value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="d-area" className="block text-xs text-[#D4D4D4] mb-1">Neighborhood / Area</label>
            <input id="d-area" value={area} onChange={(e) => setArea(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="d-cat" className="block text-xs text-[#D4D4D4] mb-1">Category</label>
            <select id="d-cat" value={category} onChange={(e) => setCategory(e.target.value as LeadCategory)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white">
              <option value="BUYER">Buyer</option>
              <option value="SELLER">Seller</option>
              <option value="INVESTOR">Investor</option>
              <option value="COMMERCIAL_BUYER">Commercial Buyer</option>
            </select>
          </div>
          <div>
            <label htmlFor="d-ptype" className="block text-xs text-[#D4D4D4] mb-1">Property Type</label>
            <input id="d-ptype" value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={() => searchMut.mutate()} disabled={searchMut.isPending}>
            <Sparkles className="h-4 w-4" /> Search External Provider
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSavedSearches((prev) => [{ id: `${Date.now()}`, city, area, category, propertyType }, ...prev]);
              notify(`Saved search: ${area}, ${city}`, 'success');
            }}
          >
            Save Audience Search
          </Button>
        </div>

        <div className="mt-4 pt-3 border-t border-[#292929] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#A1A1A1]">Saved Searches:</span>
          {savedSearches.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setCity(s.city);
                setArea(s.area);
                setCategory(s.category);
                setPropertyType(s.propertyType);
              }}
              className="rounded-full border border-[#292929] bg-[#111111] px-3 py-1 text-[#A1A1A1] hover:border-white hover:text-white transition"
            >
              {s.area}, {s.city} ({s.category})
            </button>
          ))}
        </div>

        {candidates.length > 0 && (
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {candidates.map((c) => (
              <div key={c.id} className="rounded-xl border border-[#292929] bg-[#111111] p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-white">{c.fullName}</span>
                    <Badge tone="cyan">{c.dataConfidence}% conf</Badge>
                  </div>
                  <p className="text-xs text-[#A1A1A1] mt-1">{c.email}</p>
                  <p className="text-xs text-[#D4D4D4] mt-2">{c.area}, {c.city} • {c.budgetDisplay}</p>
                  <p className="text-[11px] text-[#D4D4D4] mt-1">{c.sourceAttribution}</p>
                </div>
                <Button size="sm" className="mt-4" onClick={() => importMut.mutate(c.id)}>
                  Import to CRM
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="CSV Upload, Validation & Error Report" subtitle="Paste or load CSV rows; invalid rows are reported without crashing valid imports.">
        <textarea
          aria-label="CSV rows input"
          rows={5}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full rounded-xl border border-[#292929] bg-[#111111] p-3 font-mono text-xs text-white"
        />
        <div className="mt-3 flex items-center gap-3">
          <Button variant="secondary" onClick={() => csvMut.mutate()} disabled={csvMut.isPending}>
            <Upload className="h-4 w-4" /> Validate &amp; Import CSV
          </Button>
        </div>
        {csvResult && (
          <div className="mt-4 rounded-xl border border-[#292929] bg-[#111111] p-4 text-xs space-y-2">
            <p className="text-white font-semibold">
              Imported: {csvResult.importedCount} • Duplicates skipped: {csvResult.duplicateCount} • Errors: {csvResult.errors.length}
            </p>
            {csvResult.errors.map((e) => (
              <p key={e.row} className="text-white">Row {e.row}: {e.message}</p>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
