import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock, Mail, Plus, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { Badge, Card, ErrorState, LoadingState, StatCard } from '../../components/ui';

export function DashboardPage() {
  const { api, session } = useAuth();

  const analyticsQ = useQuery({
    queryKey: ['analytics', session?.activeWorkspace.id],
    queryFn: () => api.getAnalytics(),
  });

  const approvalsQ = useQuery({
    queryKey: ['approvals', session?.activeWorkspace.id, 'PENDING'],
    queryFn: () => api.listApprovals('PENDING'),
  });

  const tasksQ = useQuery({
    queryKey: ['tasks-meetings', session?.activeWorkspace.id],
    queryFn: () => api.listTasksAndMeetings(),
  });

  const leadsQ = useQuery({
    queryKey: ['leads', session?.activeWorkspace.id, 'recent'],
    queryFn: () => api.listLeads({ pageSize: 10 }),
  });

  if (analyticsQ.isLoading) return <LoadingState label="Loading your daily workspace..." />;
  if (analyticsQ.error) return <ErrorState message={(analyticsQ.error as Error).message} onRetry={() => analyticsQ.refetch()} />;

  const data = analyticsQ.data!;
  const pending = approvalsQ.data?.items ?? [];
  const openTasks = (tasksQ.data?.tasks ?? []).filter((t) => t.status !== 'COMPLETED');
  const recentLeads = leadsQ.data?.items ?? [];
  const newLeadsCount = recentLeads.filter((l) => l.stage === 'NEW').length;

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-white">{session?.activeWorkspace.name}</h1>
            <Badge tone="cyan">{session?.activeWorkspace.industryName}</Badge>
            {session?.user.city && session?.user.country && (
              <Badge tone="neutral">
                {session.user.city}, {session.user.country}
              </Badge>
            )}
          </div>
          <p className="text-sm text-[#A1A1A1] mt-1">
            Hi, {session?.user.fullName?.split(' ')[0] || 'there'} — workspace for {session?.user.fullName}. Check your priorities below or add a new client in seconds.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/app/leads?new=1"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white text-black px-4 py-2 text-xs font-semibold hover:bg-[#E5E5E5]"
          >
            <Plus className="h-3.5 w-3.5" /> Add New Lead
          </Link>
          <Link
            to="/app/email-studio"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#292929] bg-black px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#181818]"
          >
            <Mail className="h-3.5 w-3.5" /> Generate Message
          </Link>
        </div>
      </div>

      {/* 4 Clear Daily KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/app/leads" className="block focus:outline-none">
          <StatCard
            label="Total Leads"
            value={data.leads.total}
            hint={`${data.leads.buyers} buyers • ${data.leads.sellers} sellers`}
            badge="VIEW ALL"
            tone="cyan"
          />
        </Link>
        <Link to="/app/leads" className="block focus:outline-none">
          <StatCard
            label="New Leads"
            value={newLeadsCount}
            hint="Clients waiting for first contact"
            badge="NEW"
            tone="primary"
          />
        </Link>
        <Link to="/app/tasks" className="block focus:outline-none">
          <StatCard
            label="Follow-ups Due"
            value={openTasks.length}
            hint={`${pending.length} message(s) also waiting review`}
            badge={openTasks.length > 0 ? 'DUE' : 'CLEAR'}
            tone={openTasks.length > 0 ? 'warning' : 'success'}
          />
        </Link>
        <Link to="/app/pipelines" className="block focus:outline-none">
          <StatCard
            label="Active Deals"
            value={data.sales.openDeals}
            hint={`$${data.sales.totalPipelineValue.toLocaleString()} pipeline (Demo)`}
            badge="DEALS"
            tone="success"
          />
        </Link>
      </div>

      {/* What should I do today? */}
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-white">What should I do today?</h2>
          <p className="text-xs text-[#A1A1A1]">
            Start from top to bottom — LeadPilot never sends any message or call until you review and approve it.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Today's Follow-ups & Tasks */}
          <Card
            title="1. Today’s Follow-ups"
            subtitle={`${openTasks.length} open task(s) needing attention`}
            actions={
              <Link to="/app/tasks" className="text-xs font-semibold text-white hover:underline inline-flex items-center gap-1">
                All Tasks <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {openTasks.length === 0 ? (
              <div className="text-xs text-[#A1A1A1] space-y-2">
                <p className="inline-flex items-center gap-1.5 text-white">
                  <CheckCircle2 className="h-4 w-4" /> All follow-ups are complete!
                </p>
                <p>Open any client profile to schedule your next reminder.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {openTasks.slice(0, 4).map((t) => (
                  <Link
                    key={t.id}
                    to="/app/tasks"
                    className="block rounded-xl border border-[#292929] bg-[#111111] p-3 hover:border-white/40 transition text-xs"
                  >
                    <p className="font-semibold text-white">{t.title}</p>
                    <p className="text-[#A1A1A1] mt-1 inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Due {new Date(t.dueAt).toLocaleDateString()}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Review Before Sending */}
          <Card
            title="2. Review Before Sending"
            subtitle="Drafts stay paused here until you approve"
            actions={
              <Link to="/app/approvals" className="text-xs font-semibold text-white hover:underline inline-flex items-center gap-1">
                Approval Center <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {pending.length === 0 ? (
              <div className="text-xs text-[#A1A1A1] space-y-3">
                <p>No drafts waiting right now.</p>
                <Link
                  to="/app/email-studio"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#292929] bg-black px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#181818]"
                >
                  Create Email Draft
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pending.slice(0, 3).map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#292929] bg-[#111111] p-3 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{a.leadName}</p>
                      <p className="text-[#A1A1A1] truncate">{a.subject || a.content}</p>
                    </div>
                    <Link
                      to="/app/approvals"
                      className="shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black hover:bg-[#E5E5E5]"
                    >
                      Review
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Recent Lead Activity */}
          <Card
            title="3. Recent Lead Activity"
            subtitle="Open a client to call, note, or follow up"
            actions={
              <Link to="/app/leads" className="text-xs font-semibold text-white hover:underline inline-flex items-center gap-1">
                All Leads <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {recentLeads.length === 0 ? (
              <div className="text-xs text-[#A1A1A1] space-y-3">
                <p>No leads added yet.</p>
                <Link
                  to="/app/leads?new=1"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-[#E5E5E5]"
                >
                  + Add First Lead
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentLeads.slice(0, 4).map((l) => (
                  <Link
                    key={l.id}
                    to={`/app/leads/${l.id}`}
                    className="block rounded-xl border border-[#292929] bg-[#111111] p-3 hover:border-white/40 transition text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white truncate">{l.fullName}</span>
                      <Badge tone="neutral">{l.category}</Badge>
                    </div>
                    <p className="text-[#A1A1A1] mt-1 truncate">Next: {l.score.suggestedNextAction}</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Helpful Shortcuts */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/app/buyers" className="rounded-2xl border border-[#292929] bg-[#181818] p-4 hover:border-white/30 transition flex items-center gap-3">
          <Users className="h-5 w-5 text-white" />
          <div>
            <p className="text-sm font-semibold text-white">Buyers &amp; Sellers</p>
            <p className="text-xs text-[#A1A1A1]">View budgets, locations &amp; timelines</p>
          </div>
        </Link>
        <Link to="/app/discovery" className="rounded-2xl border border-[#292929] bg-[#181818] p-4 hover:border-white/30 transition flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-white" />
          <div>
            <p className="text-sm font-semibold text-white">Find New Leads</p>
            <p className="text-xs text-[#A1A1A1]">Search demo prospects or import a CSV</p>
          </div>
        </Link>
        <Link to="/app/analytics" className="rounded-2xl border border-[#292929] bg-[#181818] p-4 hover:border-white/30 transition flex items-center gap-3">
          <Mail className="h-5 w-5 text-white" />
          <div>
            <p className="text-sm font-semibold text-white">Reports (Demo vs Live)</p>
            <p className="text-xs text-[#A1A1A1]">Track outreach &amp; deal progress</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
