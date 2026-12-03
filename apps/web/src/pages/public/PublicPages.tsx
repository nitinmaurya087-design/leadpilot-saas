import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Compass,
  GitBranch,
  Inbox,
  Layers,
  Lock,
  Mail,
  PhoneCall,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, SuccessBanner } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { HumanBrandModel } from '../../components/HumanBrandModel';
import { ProductDemoSection } from '../../components/ProductDemoSection';

export function HomePage() {
  const [previewTab, setPreviewTab] = useState<'approvals' | 'buyers' | 'sellers' | 'ai'>('approvals');

  return (
    <div className="bg-black text-white">
      {/* 1 & 2. Hero + Realistic Monochrome Ambassador */}
      <section className="border-b border-[#2A2A2A]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <Badge tone="neutral">AI Client Acquisition Operating System</Badge>
              <h1 className="mt-6 text-4xl font-semibold tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl lg:leading-[1.06]">
                Find Better Leads. Build Better Relationships. Close More Deals.
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#A1A1A1] sm:text-lg">
                LeadPilot unifies prospect discovery, explainable AI qualification, multi-industry CRM, email &amp; calling workflows, and a non-bypassable{' '}
                <strong className="font-medium text-white">Human Approval Gate</strong>—engineered first for Real Estate and configurable for any vertical.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-black hover:bg-[#E5E5E5] transition"
                >
                  Open Workspace Sign In <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black px-6 py-3.5 text-sm font-medium text-white hover:border-white hover:bg-[#111111] transition"
                >
                  Create Organization
                </Link>
                <Link
                  to="/book-demo"
                  className="inline-flex items-center gap-2 rounded-full px-4 py-3.5 text-sm font-medium text-[#A1A1A1] hover:text-white transition"
                >
                  Book a Demo
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-[#2A2A2A] pt-6 max-w-xl">
                <div>
                  <p className="text-xl font-semibold text-white">100%</p>
                  <p className="mt-1 text-xs text-[#A1A1A1]">Human-approved outbound</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-white">10 Agents</p>
                  <p className="mt-1 text-xs text-[#A1A1A1]">Auditable AI orchestration</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-white">Tenant Safe</p>
                  <p className="mt-1 text-xs text-[#A1A1A1]">Workspace-isolated storage</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HumanBrandModel />
            </div>
          </div>
        </div>
      </section>

      {/* 3 & 4. Product Introduction & Interactive Product Preview */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#737373]">Product Introduction</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              An Acquisition Operating System Built for High-Trust Teams.
            </h2>
          </div>
          <p className="lg:col-span-6 text-sm leading-relaxed text-[#A1A1A1]">
            Unlike generic blast tools, LeadPilot pairs AI research, scoring, and drafting with strict tenant isolation and payload-hashed human sign-off before any message leaves your organization.
          </p>
        </div>

        <div className="mt-12 rounded-3xl border border-[#2A2A2A] bg-[#111111] p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2A2A2A] pb-5">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold tracking-tight text-white">Interactive Product Preview</span>
              <Badge tone="neutral">DEMO PREVIEW DATA</Badge>
            </div>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Dashboard preview tabs">
              {(
                [
                  ['approvals', 'Human Approval Gate'],
                  ['buyers', 'Buyer Pipeline'],
                  ['sellers', 'Seller Profiles'],
                  ['ai', '10 AI Agents'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={previewTab === key}
                  onClick={() => setPreviewTab(key)}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
                    previewTab === key
                      ? 'bg-white text-black font-semibold'
                      : 'border border-[#2A2A2A] bg-black text-[#A1A1A1] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {previewTab === 'approvals' && (
              <>
                <div className="md:col-span-2 rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-[#A1A1A1]">
                      PENDING HUMAN APPROVAL • SHA-256 HASHED
                    </span>
                    <Badge tone="primary">EMAIL_SEND</Badge>
                  </div>
                  <p className="mt-3 font-semibold text-white">
                    To: sophia.bennett@example.com — 3 Westlake Hills homes matching 4-bed criteria
                  </p>
                  <p className="mt-2 text-xs text-[#A1A1A1] leading-relaxed">
                    AI Rationale: Pre-approved buyer ($750k–$950k) matched to active 4bd/3ba Westlake inventory. Editing recipient, channel, or content automatically invalidates approval.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A1A1A1]">PRE-DISPATCH CHECKS</p>
                    <ul className="mt-3 space-y-2 text-xs text-white">
                      <li>✓ Consent Status: GRANTED</li>
                      <li>✓ Suppression Check: Clear</li>
                      <li>✓ Role Permission: Verified</li>
                      <li>✓ External Gate: Human Approval Mandatory</li>
                    </ul>
                  </div>
                  <Link to="/login" className="mt-4 text-xs font-semibold text-white underline underline-offset-4 hover:text-[#A1A1A1]">
                    Try live in Demo Workspace →
                  </Link>
                </div>
              </>
            )}
            {previewTab === 'buyers' && (
              <>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <Badge tone="primary">Score 91 • HOT</Badge>
                  <p className="mt-3 font-semibold text-white">Sophia Bennett (Demo Buyer)</p>
                  <p className="text-xs text-[#A1A1A1] mt-1">Westlake Hills • $750k–$950k • Pre-Approved • 4bd/3ba</p>
                </div>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <Badge tone="primary">Score 86 • HOT</Badge>
                  <p className="mt-3 font-semibold text-white">Nadia Al-Mansoor (Demo Investor)</p>
                  <p className="text-xs text-[#A1A1A1] mt-1">East Austin • $1.2M–$2.4M • Cash Ready • Multifamily</p>
                </div>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <Badge tone="primary">Score 84 • HOT</Badge>
                  <p className="mt-3 font-semibold text-white">Claire Thornton (Commercial)</p>
                  <p className="text-xs text-[#A1A1A1] mt-1">South Austin • $2.5M–$3.8M • Flex Industrial</p>
                </div>
              </>
            )}
            {previewTab === 'sellers' && (
              <>
                <div className="md:col-span-2 rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <Badge tone="neutral">SELLER REPRESENTATION PROFILE</Badge>
                  <p className="mt-3 font-semibold text-white">Arthur Pendelton — 1908 Barton Vista Townhome (Demo)</p>
                  <p className="mt-1.5 text-xs text-[#A1A1A1]">
                    Sole Owner • Expected $1,180,000 • 2,450 sq ft • Timeline: 45 days • Documentation: READY
                  </p>
                </div>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A1A1A1]">NEXT STEP</p>
                  <p className="mt-3 text-xs text-white leading-relaxed">
                    Outbound listing prep call script queued in Human Approval Center.
                  </p>
                </div>
              </>
            )}
            {previewTab === 'ai' && (
              <>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <p className="text-xs font-semibold text-white">Qualification &amp; Scoring Agent</p>
                  <p className="mt-2 text-xs text-[#A1A1A1]">Explainable factor breakdown across completeness, budget, location, and readiness.</p>
                </div>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <p className="text-xs font-semibold text-white">Outreach &amp; Reply Agents</p>
                  <p className="mt-2 text-xs text-[#A1A1A1]">Drafts personalized buyer/seller emails and detects opt-out intent automatically.</p>
                </div>
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5">
                  <p className="text-xs font-semibold text-white">Modular AI Orchestration</p>
                  <p className="mt-2 text-xs text-[#A1A1A1]">Configured Ollama/Qwen workflows with prompt-injection filtering, JSON validation, and trace logs.</p>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 5. How LeadPilot Works (4-stage horizontal narrative) */}
      <section className="border-t border-[#2A2A2A] bg-[#080808]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#737373]">Workflow Architecture</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">How LeadPilot Works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              ['01', 'Discover & Ingest', 'Define industry, geography, and budget filters or upload validated CSV lists with duplicate detection.'],
              ['02', 'Qualify & Score', 'AI agents evaluate completeness, readiness, and fit with transparent factor explanations.'],
              ['03', 'Draft & Approve', 'Generate tailored emails and call scripts; humans approve every exact SHA-256 payload before dispatch.'],
              ['04', 'Convert & Forecast', 'Track replies, meetings, tasks, and Buyer/Seller deals across dual configurable pipelines.'],
            ].map(([num, title, desc]) => (
              <div key={num} className="border-t border-[#2A2A2A] pt-5">
                <span className="font-mono text-xs text-[#737373]">{num}</span>
                <h3 className="mt-2 text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#A1A1A1]">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6, 7, 8, 9. Discovery, AI Qualification, Buyer/Seller Workflows & CRM */}
      <section className="border-t border-[#2A2A2A] bg-black">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8 space-y-12">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Lead Discovery & Validated CSV Ingestion" subtitle="Lawful sources, saved searches, and duplicate protection">
              <div className="space-y-3 text-xs text-[#A1A1A1]">
                <p>Filter prospects by country, state, city, neighborhood, buyer/seller category, property type, budget, and timeline—or map CSV columns with row-level error reporting.</p>
                <Link to="/lead-generation" className="inline-flex items-center gap-1.5 text-white font-semibold underline underline-offset-4">
                  Explore Discovery Engine <Compass className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
            <Card title="Explainable AI Qualification" subtitle="Transparent factor scoring with human override">
              <div className="space-y-3 text-xs text-[#A1A1A1]">
                <p>Scores every contact across Data Completeness, Budget Fit, Location Fit, and Readiness without using protected attributes or inventing missing financial data.</p>
                <Link to="/ai-agents" className="inline-flex items-center gap-1.5 text-white font-semibold underline underline-offset-4">
                  Inspect 10 Specialist Agents <Sparkles className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Buyer & Seller Real Estate Workflows" subtitle="Dedicated fields & dual pipelines">
              <p className="text-xs leading-relaxed text-[#A1A1A1]">
                Capture buyer financing status, bedrooms, amenities, and neighborhoods alongside seller ownership authority, expected sale price, occupancy, and listing documentation.
              </p>
              <Link to="/real-estate" className="mt-4 inline-block text-xs font-semibold text-white underline underline-offset-4">
                Real Estate Vertical →
              </Link>
            </Card>
            <Card title="Multi-View CRM & Property Inventory" subtitle="Table, Card, Kanban & 360° Lead Timeline">
              <p className="text-xs leading-relaxed text-[#A1A1A1]">
                Manage tags, custom fields, advisor notes, consent audit logs, suppression records, tasks, and linked property inventory in one unified record.
              </p>
              <Link to="/crm" className="mt-4 inline-block text-xs font-semibold text-white underline underline-offset-4">
                Explore CRM →
              </Link>
            </Card>
            <Card title="Multi-Industry Configuration Engine" subtitle="Adaptable beyond Real Estate">
              <p className="text-xs leading-relaxed text-[#A1A1A1]">
                Workspace admins customize lead categories, custom field definitions, scoring weights, pipeline stages, and templates for Consulting, Agencies, Healthcare, and Home Services.
              </p>
              <Link to="/industries" className="mt-4 inline-block text-xs font-semibold text-white underline underline-offset-4">
                Industry Engine →
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* 10, 11, 12, 13, 14, 15. Outreach, Human Approval, Inbox, Workflows, Analytics & Mobile Preview */}
      <section className="border-t border-[#2A2A2A] bg-[#080808]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#737373]">Execution &amp; Governance</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              Outreach, Unified Inbox, Automation &amp; Native Mobile
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Mail, title: 'AI Email Studio & Calling Prep', desc: 'Tone selection, rewrite/shorten tools, subject suggestions, and consent-verified call scripts with transcript summaries.', to: '/features' },
              { icon: ShieldCheck, title: 'Human Approval Center', desc: 'SHA-256 payload hashing, auto-invalidation on edit, idempotency keys, and instant suppression checks.', to: '/security' },
              { icon: Inbox, title: 'Unified Communication Inbox', desc: 'Email, Call, SMS, and WhatsApp adapter threads with AI reply classification and automatic opt-out detection.', to: '/features' },
              { icon: GitBranch, title: 'Visual Workflow Automation', desc: 'Node-based triggers, branches, and mandatory Human Approval Gate checkpoints with loop protection.', to: '/sales-automation' },
              { icon: BarChart3, title: 'Strict DEMO vs LIVE Analytics', desc: 'Separate simulated local adapter counts from live provider sends with CSV report exports.', to: '/product' },
              { icon: Smartphone, title: 'Native iOS & Android App', desc: '32-screen Expo React Native app with offline read cache, deep links, and payload-exact mobile approvals.', to: '/product' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-6 hover:border-white/40 transition"
                >
                  <Icon className="h-5 w-5 text-white" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#A1A1A1]">{item.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 16. Full-Width 11-Step Product Demo Section */}
      <ProductDemoSection />

      {/* 17 & 18. Security + Pricing */}
      <section className="border-b border-[#2A2A2A] bg-black">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8 space-y-16">
          <div className="grid gap-8 lg:grid-cols-2">
            <Card title="Security, Tenant Isolation & Privacy" subtitle="Zero cross-tenant leakage and zero silent auto-sending">
              <ul className="space-y-3 text-xs text-[#A1A1A1]">
                <li className="flex items-start gap-2.5">
                  <Lock className="h-4 w-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Server-derived workspace isolation verified on every API call.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Unsubscribe and Do-Not-Contact suppression rechecked immediately prior to dispatch.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Users className="h-4 w-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Granular RBAC across Super Admin, Owner, Admin, Manager, Agent, Analyst, and Read-Only roles.</span>
                </li>
              </ul>
              <Link to="/security" className="mt-5 inline-block text-xs font-semibold text-white underline underline-offset-4">
                Read Security Architecture →
              </Link>
            </Card>

            <Card title="Workspace Access &amp; Quota Architecture" subtitle="Open registration with PostgreSQL quota tiers — no online subscription billing active">
              <div className="space-y-2.5 text-xs">
                {[
                  ['Starter Workspace', 'Open Access', 'Core CRM, buyer/seller fields, discovery filters & Human Approval Gate'],
                  ['Team Workspace', 'Configurable Quota', 'Expanded seat limits, dual pipelines, and multi-industry schema setup'],
                  ['Organization Tier', 'Custom Setup', 'Multi-workspace organizations, Gmail OAuth / SMTP & export controls'],
                  ['Self-Hosted / Guided', 'Direct Support', 'Request custom deployment guidance via our Contact team'],
                ].map(([name, price, desc]) => (
                  <div key={name} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2A2A2A] bg-[#111111] px-4 py-3">
                    <div>
                      <span className="font-semibold text-white">{name}</span>
                      <p className="text-[#A1A1A1] text-[11px]">{desc}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-white">{price}</span>
                  </div>
                ))}
              </div>
              <Link to="/pricing" className="mt-5 inline-block text-xs font-semibold text-white underline underline-offset-4">
                View Access &amp; Quota Details →
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* 19 & 20. FAQ + Final CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
        <h2 className="text-2xl font-semibold tracking-tight text-white">Frequently Asked Questions</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[
            ['Does LeadPilot ever auto-send emails or cold-call leads?', 'No. Every outbound email, SMS, WhatsApp message, and call requires explicit human approval tied to an immutable SHA-256 payload hash.'],
            ['Are credit cards required or do integrations send automatically?', 'No online billing checkout is collected here. External transports such as Gmail OAuth, SMTP, Twilio, or WhatsApp stay disconnected until configured by an authorized workspace admin.'],
            ['Is Real Estate hardcoded?', 'No. Real Estate (Buyers, Sellers, Investors, Tenants, Commercial) is the flagship vertical, and the Industry Engine lets admins configure any B2B or B2C vertical.'],
            ['What happens if external sending credentials are missing?', 'Human approvals remain enforced and unconfigured external transports return HTTP 428 Precondition Required rather than simulating fake delivery in production.'],
          ].map(([q, a]) => (
            <div key={q} className="rounded-2xl border border-[#2A2A2A] bg-[#181818] p-6">
              <h3 className="text-sm font-semibold text-white">{q}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1A1]">{a}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-3xl border border-[#2A2A2A] bg-[#111111] p-8 sm:p-10 flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">Ready to launch your LeadPilot workspace?</h2>
            <p className="mt-1.5 text-sm text-[#A1A1A1]">
              Create an isolated multi-tenant organization in minutes or sign in to an existing workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/signup" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black hover:bg-[#E5E5E5] transition">
              Create Organization
            </Link>
            <Link to="/login" className="rounded-full border border-white/25 bg-black px-6 py-3 text-sm font-semibold text-white hover:border-white transition">
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

interface CatalogConfig {
  badge: string;
  title: string;
  subtitle: string;
  highlights: Array<{ title: string; detail: string }>;
  ctaLabel?: string;
  ctaTo?: string;
}

const CATALOG_PAGES: Record<string, CatalogConfig> = {
  product: {
    badge: 'PRODUCT OVERVIEW',
    title: 'One Client Acquisition Operating System',
    subtitle: 'From prospect discovery to human-approved outreach, unified inbox, calling, and pipeline forecasting.',
    highlights: [
      { title: 'Multi-Tenant SaaS Core', detail: 'Organizations, workspaces, RBAC roles, and verified backend tenant isolation.' },
      { title: 'Web + Native Mobile Parity', detail: 'React web platform and genuine Expo React Native iOS/Android app sharing /api/v1 contracts.' },
      { title: 'Zero-Auto-Send Policy', detail: 'AI drafts, scores, and summarizes; humans approve every outbound payload.' },
    ],
  },
  features: {
    badge: 'CAPABILITIES',
    title: 'Complete Acquisition, Outreach & CRM Feature Set',
    subtitle: 'Everything sales teams and real estate brokerages need without stitching together six separate tools.',
    highlights: [
      { title: 'AI Email Studio & Reply Intelligence', detail: 'Tone controls, missing-data alerts, and automated unsubscribe intent detection.' },
      { title: 'Calling Center & Script Prep', detail: 'Consent-first outbound scripts routed through the Human Approval Center.' },
      { title: 'Visual Workflow Automation', detail: 'Trigger -> Qualify -> Draft -> Human Approval Gate -> Verified Dispatch.' },
    ],
  },
  solutions: {
    badge: 'SOLUTIONS',
    title: 'Built for Relationship-Driven Revenue Teams',
    subtitle: 'High-ticket consultative sales require personalization, compliance, and human judgment.',
    highlights: [
      { title: 'Brokerages & Acquisition Teams', detail: 'Manage buyer criteria, seller mandates, property inventory, and dual pipelines.' },
      { title: 'Advisory & B2B Agencies', detail: 'Configure custom B2B qualification schemas, retainer pipelines, and multi-step sequences.' },
    ],
  },
  industries: {
    badge: 'MULTI-INDUSTRY ENGINE',
    title: 'Configurable Vertical Schemas & Scoring',
    subtitle: 'Switch or customize lead categories, custom fields, scoring weights, and pipeline stages per workspace.',
    highlights: [
      { title: 'Real Estate (Flagship)', detail: 'Buyers, Sellers, Investors, Tenants, Landlords, Commercial, and Brokers.' },
      { title: 'Consulting & Agencies', detail: 'B2B retainer discovery, revenue-band fields, and diagnostic workflows.' },
      { title: 'Healthcare & Home Services', detail: 'Consent-tracked intake, appointment booking, and strict opt-out enforcement.' },
    ],
  },
  'real-estate': {
    badge: 'FLAGSHIP VERTICAL',
    title: 'Real Estate Buyers, Sellers, Investors & Commercial',
    subtitle: 'Purpose-built schemas for financing readiness, neighborhood fit, seller ownership authority, and property matching.',
    highlights: [
      { title: 'Buyer Profiles', detail: 'Location, budget range, beds/baths, amenities, pre-approval vs cash readiness, timeline.' },
      { title: 'Seller Profiles', detail: 'Property location, expected price, authority status, occupancy, listing & doc readiness.' },
      { title: 'Dual Buyer & Seller Pipelines', detail: 'Independent configurable stages with property inventory linkage.' },
    ],
  },
  'ai-agents': {
    badge: '10 SPECIALIST AGENTS',
    title: 'Modular, Auditable AI Agent System',
    subtitle: 'Structured JSON schemas, prompt versioning, token budgets, prompt-injection filtering, and trace logs.',
    highlights: [
      { title: 'Discovery, Enrichment & Qualification', detail: 'Validates completeness and generates explainable lead scores.' },
      { title: 'Outreach, Reply & Calling Intelligence', detail: 'Drafts personalized emails/scripts while never bypassing human approval.' },
      { title: 'Local Mock + Optional Ollama', detail: 'Works offline/locally with zero paid LLM subscriptions.' },
    ],
  },
  'lead-generation': {
    badge: 'DISCOVERY & IMPORT',
    title: 'Lawful Lead Discovery & Validated CSV Ingestion',
    subtitle: 'No scraping private profiles or fabricating contacts—only authorized datasets, CSV mapping, and demo discovery.',
    highlights: [
      { title: 'Audience Builder', detail: 'Filter by geography, industry, buyer/seller category, property type, budget, and timeline.' },
      { title: 'CSV Mapper & Error Reports', detail: 'Row-level email validation, duplicate detection, and import summaries.' },
    ],
  },
  crm: {
    badge: 'CRM & PIPELINES',
    title: 'Modern Dark CRM With Table, Card & Kanban Views',
    subtitle: 'Unified lead timelines, consent audit trails, notes, tasks, properties, and deal forecasting.',
    highlights: [
      { title: '360° Lead Detail', detail: 'Buyer/Seller profiles, score breakdown, notes, approvals, deals, and activities.' },
      { title: 'Suppression & Consent Guard', detail: 'One-click unsubscribe immediately blocks future outbound execution.' },
    ],
  },
  'sales-automation': {
    badge: 'WORKFLOWS & CAMPAIGNS',
    title: 'Automation With Mandatory Human Checkpoints',
    subtitle: 'Automate enrichment, scoring, drafting, and suppression while keeping humans in charge of sending.',
    highlights: [
      { title: 'Campaign Sequences', detail: 'Quiet hours, daily limits, timezone settings, and per-action approval generation.' },
      { title: 'Visual Node Workflows', detail: 'Loop-protected automation graphs with explicit Human Approval nodes.' },
    ],
  },
  security: {
    badge: 'SECURITY & COMPLIANCE',
    title: 'Enterprise Tenant Isolation & Approval Integrity',
    subtitle: 'Designed for GDPR, UK GDPR, CAN-SPAM, TCPA, CASL, DPDP, and TRAI consent workflows (without claiming legal certification).',
    highlights: [
      { title: 'SHA-256 Payload Hashing', detail: 'Any change to recipient, channel, or content invalidates prior approval.' },
      { title: 'Idempotency & Kill Switch', detail: 'Prevents duplicate execution and offers an instant workspace emergency kill switch.' },
      { title: 'RBAC Enforcement', detail: 'Read-only and Sales Agent roles cannot approve or dispatch restricted actions.' },
    ],
  },
  integrations: {
    badge: 'PROVIDER ADAPTERS',
    title: 'Honest Integration Status & Workspace Adapters',
    subtitle: 'External integrations stay clearly marked Disconnected until real OAuth or provider credentials are verified.',
    highlights: [
      { title: 'Encrypted Credential Vault', detail: 'PostgreSQL storage with AES-256-GCM workspace encryption and explicit Gmail OAuth 2.0 callback state verification.' },
      { title: 'External Messaging Transports', detail: 'Supports Gmail OAuth 2.0, Custom SMTP, Microsoft Graph, Meta WhatsApp Cloud API, and Twilio.' },
      { title: 'AI Provider Connectors', detail: 'Supports configured Ollama Cloud / Qwen model endpoints with strict schema and trace logging.' },
    ],
  },
  pricing: {
    badge: 'ACCESS & QUOTA ARCHITECTURE',
    title: 'Workspace Access & Configurable Quota Tiers',
    subtitle: 'LeadPilot is currently open for workspace onboarding with zero online subscription billing or credit card required.',
    highlights: [
      { title: 'Open Workspace Access', detail: 'Register an organization and configure your industry schema without entering payment details.' },
      { title: 'Configurable PostgreSQL Quotas', detail: 'Multi-tenant seat, lead, campaign, and workflow quota enforcement modeled at the workspace level.' },
      { title: 'Custom Setup & Deployment', detail: 'Need custom onboarding or enterprise setup? Reach our team anytime via the Contact page.' },
    ],
  },
  about: {
    badge: 'ABOUT LEADPILOT',
    title: 'Human-First AI for High-Trust Client Acquisition',
    subtitle: 'Built on a simple conviction: AI should eliminate repetitive research and drafting, never human accountability.',
    highlights: [
      { title: 'Transparent Engineering', detail: 'No fabricated metrics, no hidden auto-sends, and full auditability on every approval payload.' },
      { title: 'Tenant-Isolated Architecture', detail: 'Dedicated organization and workspace scoping across Web, API, PostgreSQL, and Mobile clients.' },
    ],
  },
  docs: {
    badge: 'DOCUMENTATION',
    title: 'LeadPilot Architecture & API Documentation',
    subtitle: 'Full guides covering `/api/v1`, PostgreSQL Flyway schema, AI orchestration, security, and local setup.',
    highlights: [
      { title: 'REST API (/api/v1)', detail: 'Typed OpenAPI endpoints for auth, leads, discovery, approvals, agents, comms, pipelines, and admin.' },
      { title: 'Demo Mode & Seed Data', detail: 'Includes Northstar Realty Demo (Real Estate) and Apex Advisory Demo (Consulting).' },
    ],
  },
  help: {
    badge: 'HELP CENTER',
    title: 'Guides, Role Permissions & Troubleshooting',
    subtitle: 'Quick answers for setting up workspaces, reviewing approvals, and configuring integrations.',
    highlights: [
      { title: 'Why was my approval invalidated?', detail: 'Editing an approved message body, subject, channel, or recipient changes its SHA-256 hash and requires re-approval.' },
      { title: 'Why does an integration return HTTP 428?', detail: 'Production transports remain safely blocked until valid Gmail OAuth, SMTP, Twilio, or WhatsApp workspace credentials are configured.' },
    ],
  },
  privacy: {
    badge: 'PRIVACY POLICY',
    title: 'Privacy & Data Minimization Architecture',
    subtitle: 'Consent source tracking, suppression lists, PII log masking, data export, and deletion workflows.',
    highlights: [
      { title: 'Consent & Opt-Out', detail: 'Unsubscribe and Do-Not-Contact flags are rechecked immediately before any execution.' },
      { title: 'Tenant Data Isolation', detail: 'Every query is scoped by server-verified workspace membership.' },
    ],
  },
  terms: {
    badge: 'TERMS OF SERVICE',
    title: 'Platform Terms & Authorized Data Policy',
    subtitle: 'LeadPilot prohibits unauthorized scraping, spam, and unconsented automated calling.',
    highlights: [
      { title: 'Human Accountability', detail: 'Workspace approvers retain full responsibility for reviewed outbound communications.' },
    ],
  },
  cookies: {
    badge: 'COOKIE & STORAGE POLICY',
    title: 'Essential Session Storage Only',
    subtitle: 'LeadPilot uses minimal local session tokens for authentication and workspace state—no third-party ad trackers.',
    highlights: [
      { title: 'Zero Ad Tracking', detail: 'No external analytics pixels or behavioral ad cookies are embedded.' },
    ],
  },
};

export function CatalogPage({ pageKey }: { pageKey: string }) {
  const { api } = useAuth();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [industry, setIndustry] = useState('Real Estate (Buyers / Sellers / Commercial)');
  const [workflowGoals, setWorkflowGoals] = useState('');
  const config = CATALOG_PAGES[pageKey] ?? CATALOG_PAGES.product;
  const isFormPage = pageKey === 'contact' || pageKey === 'book-demo';

  async function submitPublicForm(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await api.submitPublicInquiry({
        inquiryType: pageKey === 'book-demo' ? 'BOOK_DEMO' : 'CONTACT',
        fullName,
        email,
        industry,
        workflowGoals,
        sourcePage: `/${pageKey}`,
      });
      setSubmitted(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  }

  if (isFormPage) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Badge tone="neutral">{pageKey === 'book-demo' ? 'BOOK A DEMO' : 'CONTACT US'}</Badge>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white">
          {pageKey === 'book-demo' ? 'Schedule a Guided LeadPilot Walkthrough' : 'Contact the LeadPilot Team'}
        </h1>
        <p className="mt-2 text-sm text-[#A1A1A1]">
          Submissions persist directly to PostgreSQL. Or sign in now to explore the workspace immediately.
        </p>

        <Card className="mt-8">
          {submitted ? (
            <div className="space-y-4">
              <SuccessBanner message="Request saved to LeadPilot database. Our team has recorded your inquiry." />
              <Link to="/login" className="inline-block rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#E5E5E5]">
                Open Workspace Sign In →
              </Link>
            </div>
          ) : (
            <form onSubmit={submitPublicForm} className="space-y-4">
              {formError && (
                <div role="alert" className="rounded-xl border border-white/40 bg-[#111111] px-3.5 py-2.5 text-xs text-white">
                  {formError}
                </div>
              )}
              <div>
                <label htmlFor="c-name" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Full Name *</label>
                <input id="c-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-2.5 text-sm text-white" />
              </div>
              <div>
                <label htmlFor="c-email" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Work Email *</label>
                <input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-2.5 text-sm text-white" />
              </div>
              <div>
                <label htmlFor="c-ind" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Primary Industry</label>
                <select id="c-ind" value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-2.5 text-sm text-white">
                  <option>Real Estate (Buyers / Sellers / Commercial)</option>
                  <option>Consulting &amp; Professional Services</option>
                  <option>Marketing Agency</option>
                  <option>Other Configurable Vertical</option>
                </select>
              </div>
              <div>
                <label htmlFor="c-notes" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Workflow Goals</label>
                <textarea id="c-notes" rows={3} value={workflowGoals} onChange={(e) => setWorkflowGoals(e.target.value)} className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-2.5 text-sm text-white" />
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Request'}
              </Button>
            </form>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <Badge tone="neutral">{config.badge}</Badge>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{config.title}</h1>
      <p className="mt-3 max-w-2xl text-base text-[#A1A1A1]">{config.subtitle}</p>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {config.highlights.map((h) => (
          <Card key={h.title} title={h.title}>
            <p className="text-sm text-[#A1A1A1] leading-relaxed">{h.detail}</p>
          </Card>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          to={config.ctaTo ?? '/login'}
          className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black hover:bg-[#E5E5E5] transition"
        >
          {config.ctaLabel ?? 'Open Workspace Sign In'}
        </Link>
        <Link
          to="/signup"
          className="rounded-full border border-white/25 bg-black px-6 py-3 text-sm font-semibold text-white hover:border-white transition"
        >
          Create New Organization
        </Link>
      </div>
    </div>
  );
}
