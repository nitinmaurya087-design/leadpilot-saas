import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Building2,
  CalendarCheck,
  CheckSquare,
  Compass,
  CreditCard,
  GitBranch,
  Home,
  Inbox,
  Kanban,
  Layers,
  LogOut,
  Mail,
  Menu,
  PhoneCall,
  Plug,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { ProfileOnboardingModal } from './ProfileOnboardingModal';
import { Badge } from './ui';

const NAV_GROUPS = [
  {
    label: 'Daily Work',
    items: [
      { to: '/app', label: 'Home', icon: Home, end: true },
      { to: '/app/leads', label: 'Leads', icon: Users },
      { to: '/app/tasks', label: 'Tasks & Follow-Ups', icon: CalendarCheck },
      { to: '/app/inbox', label: 'Messages', icon: Inbox },
      { to: '/app/approvals', label: 'Review Before Sending', icon: ShieldCheck, highlight: true },
      { to: '/app/pipelines', label: 'Deals & Properties', icon: Kanban },
    ],
  },
  {
    label: 'More Tools — Real Estate',
    items: [
      { to: '/app/buyers', label: 'Buyers', icon: Building2 },
      { to: '/app/sellers', label: 'Sellers', icon: Layers },
      { to: '/app/discovery', label: 'Find New Leads', icon: Compass },
      { to: '/app/email-studio', label: 'Create Email Draft', icon: Mail },
      { to: '/app/calls', label: 'Calling & Scripts', icon: PhoneCall },
      { to: '/app/campaigns', label: 'Campaigns', icon: Send },
    ],
  },
  {
    label: 'More Tools — Automation & Settings',
    items: [
      { to: '/app/workflows', label: 'Automations', icon: GitBranch },
      { to: '/app/agents', label: 'AI Assistants (10)', icon: Bot },
      { to: '/app/analytics', label: 'Reports & Analytics', icon: BarChart3 },
      { to: '/app/notifications', label: 'Notifications', icon: Bell },
      { to: '/app/industry-config', label: 'Industry Setup', icon: Sliders },
      { to: '/app/team', label: 'Team & Roles', icon: CheckSquare },
      { to: '/app/integrations', label: 'Connected Apps', icon: Plug },
      { to: '/app/billing', label: 'Plans & Usage', icon: CreditCard },
      { to: '/app/settings', label: 'Account Settings', icon: Settings },
      { to: '/app/admin', label: 'Safety & Privacy', icon: ShieldAlert },
    ],
  },
];

export function AppShell() {
  const { api, session, switchWorkspace, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<{
    leads: Array<{ id: string; fullName: string; category: string; subtitle: string }>;
    properties: Array<{ id: string; title: string; location: string; price: number }>;
    deals: Array<{ id: string; title: string; value: number }>;
    campaigns: Array<{ id: string; name: string; status: string }>;
  } | null>(null);
  const navigate = useNavigate();

  async function handleGlobalSearch(q: string) {
    setSearchTerm(q);
    if (q.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    try {
      const res = await api.globalSearch(q.trim());
      setSearchResults(res);
    } catch {
      setSearchResults(null);
    }
  }

  if (!session || !session.activeWorkspace) return null;

  const { user, activeWorkspace, workspaces } = session;

  return (
    <div className="min-h-screen flex bg-black text-white">
      <a href="#app-main" className="skip-link">
        Skip to workspace content
      </a>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/80 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-[#292929] bg-[#0B0B0B] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#292929] px-4 py-4">
          <Link to="/app" className="flex items-center gap-2.5 font-semibold text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-black text-xs font-bold">
              LP
            </span>
            <span>LeadPilot</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-[#A1A1A1] hover:bg-[#181818] hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#292929] p-3.5">
          <label htmlFor="workspace-switcher" className="block text-[10px] font-semibold uppercase tracking-widest text-[#A1A1A1] mb-1.5">
            Active Workspace
          </label>
          <select
            id="workspace-switcher"
            value={activeWorkspace.id}
            onChange={(e) => switchWorkspace(e.target.value)}
            className="w-full rounded-xl border border-[#292929] bg-[#181818] px-2.5 py-2 text-xs font-medium text-white"
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.industryCode})
              </option>
            ))}
          </select>
          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <Badge tone="neutral">{activeWorkspace.role}</Badge>
            <Badge tone="cyan">{session.demoMode ? 'DEMO' : 'LIVE'}</Badge>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 text-[10px] font-semibold uppercase tracking-widest text-[#737373]">
                {group.label}
              </p>
              <ul className="mt-1.5 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors duration-150 ${
                            isActive
                              ? 'bg-white text-black font-semibold'
                              : item.highlight
                                ? 'text-white border border-[#292929] bg-[#141414] hover:bg-[#1E1E1E]'
                                : 'text-[#A1A1A1] hover:bg-[#181818] hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#292929] p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#292929] bg-[#181818] px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
              <p className="truncate text-[11px] text-[#A1A1A1]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-[#A1A1A1] hover:bg-[#242424] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-[#292929] bg-black/95 backdrop-blur px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden rounded-xl border border-[#292929] p-2 text-white"
                aria-label="Open workspace navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={session.demoMode ? 'warning' : 'success'}>
                  {session.demoMode ? 'LOCAL DEMO MODE — EXTERNAL SEND DISABLED' : 'PRODUCTION MODE — APPROVAL GATE ENFORCED'}
                </Badge>
                {activeWorkspace.emergencyKillSwitch && (
                  <Badge tone="primary">EMERGENCY KILL SWITCH ACTIVE</Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#A1A1A1]">
              <div className="relative hidden md:block">
                <Search className="h-3.5 w-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Global workspace search"
                  placeholder="Search leads, deals, properties..."
                  value={searchTerm}
                  onChange={(e) => handleGlobalSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchTerm('');
                      setSearchResults(null);
                    }
                  }}
                  className="w-60 rounded-full border border-[#292929] bg-[#111111] pl-8 pr-3 py-1.5 text-xs text-white placeholder-[#737373] focus:border-white focus:outline-none"
                />
                {searchResults && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#292929] bg-[#0B0B0B] p-3 shadow-2xl z-50 space-y-2 text-xs">
                    {searchResults.leads.length === 0 &&
                    searchResults.properties.length === 0 &&
                    searchResults.deals.length === 0 &&
                    searchResults.campaigns.length === 0 ? (
                      <p className="text-[#A1A1A1] py-1">No matching workspace records.</p>
                    ) : (
                      <>
                        {searchResults.leads.map((l) => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => {
                              setSearchTerm('');
                              setSearchResults(null);
                              navigate(`/app/leads/${l.id}`);
                            }}
                            className="w-full text-left rounded-xl border border-[#292929] bg-[#141414] px-3 py-2 hover:border-white transition"
                          >
                            <p className="font-semibold text-white">{l.fullName}</p>
                            <p className="text-[11px] text-[#A1A1A1]">Lead • {l.category} • {l.subtitle}</p>
                          </button>
                        ))}
                        {searchResults.deals.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              setSearchTerm('');
                              setSearchResults(null);
                              navigate('/app/pipelines');
                            }}
                            className="w-full text-left rounded-xl border border-[#292929] bg-[#141414] px-3 py-2 hover:border-white transition"
                          >
                            <p className="font-semibold text-white">{d.title}</p>
                            <p className="text-[11px] text-[#A1A1A1]">Deal • ${d.value.toLocaleString()}</p>
                          </button>
                        ))}
                        {searchResults.properties.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSearchTerm('');
                              setSearchResults(null);
                              navigate('/app/pipelines');
                            }}
                            className="w-full text-left rounded-xl border border-[#292929] bg-[#141414] px-3 py-2 hover:border-white transition"
                          >
                            <p className="font-semibold text-white">{p.title}</p>
                            <p className="text-[11px] text-[#A1A1A1]">Property • {p.location}</p>
                          </button>
                        ))}
                        {searchResults.campaigns.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSearchTerm('');
                              setSearchResults(null);
                              navigate('/app/campaigns');
                            }}
                            className="w-full text-left rounded-xl border border-[#292929] bg-[#141414] px-3 py-2 hover:border-white transition"
                          >
                            <p className="font-semibold text-white">{c.name}</p>
                            <p className="text-[11px] text-[#A1A1A1]">Campaign • {c.status}</p>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                Approval Gate Enforced
              </span>
              <Link
                to="/app/approvals"
                className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-[#E5E5E5] transition"
              >
                Review Approvals
              </Link>
            </div>
          </div>
        </header>

        <main id="app-main" tabIndex={-1} className="flex-1 p-4 pb-20 sm:p-6 lg:pb-8 lp-reveal">
          <Outlet />
        </main>
        <ProfileOnboardingModal />

        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[#292929] bg-[#0B0B0B]/95 backdrop-blur py-2 lg:hidden"
        >
          <NavLink to="/app" end className="flex flex-col items-center gap-0.5 text-[11px] text-[#A1A1A1]">
            <Home className="h-4 w-4" />
            <span>Home</span>
          </NavLink>
          <NavLink to="/app/leads" className="flex flex-col items-center gap-0.5 text-[11px] text-[#A1A1A1]">
            <Users className="h-4 w-4" />
            <span>Leads</span>
          </NavLink>
          <NavLink to="/app/tasks" className="flex flex-col items-center gap-0.5 text-[11px] text-[#A1A1A1]">
            <CalendarCheck className="h-4 w-4" />
            <span>Tasks</span>
          </NavLink>
          <NavLink to="/app/inbox" className="flex flex-col items-center gap-0.5 text-[11px] text-[#A1A1A1]">
            <Inbox className="h-4 w-4" />
            <span>Messages</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[11px] text-white font-semibold"
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
