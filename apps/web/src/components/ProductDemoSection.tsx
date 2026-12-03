import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  Building2,
  Check,
  Compass,
  FileSpreadsheet,
  Layers,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';

interface DemoStep {
  stepNumber: number;
  title: string;
  caption: string;
  moduleTag: string;
  icon: React.ComponentType<{ className?: string }>;
  previewHeading: string;
  previewMetrics: Array<{ label: string; value: string }>;
  previewDetail: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    stepNumber: 1,
    title: 'Creates an account.',
    caption: 'Sign up securely with scrypt/BCrypt password hashing and email verification architecture.',
    moduleTag: 'ACCOUNT SIGNUP',
    icon: UserPlus,
    previewHeading: 'Organization Owner Registered — Session Issued',
    previewMetrics: [
      { label: 'Password Hash', value: 'scrypt / BCrypt' },
      { label: 'JWT Scope', value: 'Tenant-Bound' },
      { label: 'Role', value: 'ORG_OWNER' },
    ],
    previewDetail: 'Role-based permissions isolate viewing, drafting, approving, and admin operations.',
  },
  {
    stepNumber: 2,
    title: 'Creates a workspace.',
    caption: 'Provision an isolated multi-tenant workspace with timezone, locale, currency, and audit logs.',
    moduleTag: 'WORKSPACE PROVISIONING',
    icon: Building2,
    previewHeading: 'Northstar Realty Group — Workspace Provisioned',
    previewMetrics: [
      { label: 'Tenant Isolation', value: 'Server-Verified' },
      { label: 'Approval Policy', value: 'Strict Gate' },
      { label: 'Demo Mode', value: 'Zero Paid APIs' },
    ],
    previewDetail: 'Switch seamlessly between multiple organizations and workspaces without data leakage.',
  },
  {
    stepNumber: 3,
    title: 'Selects an industry.',
    caption: 'Choose Real Estate or configure custom verticals, buyer/seller fields, scoring rules, and pipelines.',
    moduleTag: 'MULTI-INDUSTRY ENGINE',
    icon: Layers,
    previewHeading: 'Industry Profile: Real Estate (Flagship Vertical)',
    previewMetrics: [
      { label: 'Lead Types', value: 'Buyers, Sellers, Investors' },
      { label: 'Pipelines', value: 'Dual Buyer & Seller' },
      { label: 'Custom Fields', value: 'Pre-Approval, HOA, Docs' },
    ],
    previewDetail: 'Supports Consulting, Marketing Agencies, Education, Healthcare, and Home Services.',
  },
  {
    stepNumber: 4,
    title: 'Discovers leads.',
    caption: 'Build targeted audiences by country, city, neighborhood, property type, budget, and timeline.',
    moduleTag: 'LEAD DISCOVERY',
    icon: Compass,
    previewHeading: 'Audience Builder — Austin, TX • Westlake Hills',
    previewMetrics: [
      { label: 'Target Budget', value: '$750k – $950k' },
      { label: 'Category', value: 'BUYER' },
      { label: 'Source Mode', value: 'DEMO_SYNTHETIC' },
    ],
    previewDetail: 'Lawful sources only: manual entry, CSV uploads, authorized datasets, and demo cohorts.',
  },
  {
    stepNumber: 5,
    title: 'Imports contacts.',
    caption: 'Upload CSV lists or import discovery candidates with duplicate checks and row-level error reports.',
    moduleTag: 'CSV & IMPORT PIPELINE',
    icon: FileSpreadsheet,
    previewHeading: 'Validated CSV Ingestion & Deduplication',
    previewMetrics: [
      { label: 'Imported', value: 'Validated Rows' },
      { label: 'Duplicates', value: 'Auto-Skipped' },
      { label: 'Consent State', value: 'Tracked' },
    ],
    previewDetail: 'Malformed emails or missing names are isolated in a row error report without breaking imports.',
  },
  {
    stepNumber: 6,
    title: 'Qualifies leads using AI.',
    caption: 'Compute transparent budget fit, location fit, completeness, and readiness scores.',
    moduleTag: 'AI QUALIFICATION',
    icon: Sparkles,
    previewHeading: 'Sophia Bennett — Qualified Buyer (Score 91 / HOT)',
    previewMetrics: [
      { label: 'Completeness', value: '100%' },
      { label: 'Budget Fit', value: '84 / 100' },
      { label: 'Readiness', value: 'PRE_APPROVED' },
    ],
    previewDetail: 'Human advisors can override any AI score with an auditable justification.',
  },
  {
    stepNumber: 7,
    title: 'Reviews AI-generated insights.',
    caption: 'Inspect explainable score drivers, missing-data warnings, and specialist agent traces.',
    moduleTag: '10 SPECIALIST AGENTS',
    icon: Bot,
    previewHeading: 'Qualification Agent — Explainable Breakdown',
    previewMetrics: [
      { label: 'Prompt Version', value: 'ollama-qwen-v2' },
      { label: 'Provider', value: 'Ollama LLM (Local)' },
      { label: 'Consent Status', value: 'GRANTED' },
    ],
    previewDetail: 'Every AI output cites verified CRM facts and guards against prompt injection.',
  },
  {
    stepNumber: 8,
    title: 'Creates personalized outreach.',
    caption: 'Draft tone-controlled emails and consent-verified call scripts in AI Email Studio.',
    moduleTag: 'AI EMAIL STUDIO',
    icon: Mail,
    previewHeading: 'Draft: 3 Westlake Hills Homes Matching 4-Bed Criteria',
    previewMetrics: [
      { label: 'Tone', value: 'Professional' },
      { label: 'Recipient', value: 'sophia.bennett@example.com' },
      { label: 'Auto-Send', value: 'DISABLED' },
    ],
    previewDetail: 'Supports Rewrite, Shorten, Subject Suggestions, and Buyer/Seller templates.',
  },
  {
    stepNumber: 9,
    title: 'Approves communication.',
    caption: 'Review exact recipient, consent status, and SHA-256 hashed payload in the Human Approval Center.',
    moduleTag: 'HUMAN APPROVAL CENTER',
    icon: ShieldCheck,
    previewHeading: 'SHA-256 Payload Hash Verified — Ready for Approval',
    previewMetrics: [
      { label: 'Payload Version', value: 'v1 (Immutable)' },
      { label: 'Suppression Check', value: 'Clear' },
      { label: 'Idempotency', value: 'Enforced' },
    ],
    previewDetail: 'Editing the recipient, channel, or message automatically invalidates prior approval.',
  },
  {
    stepNumber: 10,
    title: 'Manages replies and conversations.',
    caption: 'Classify inbound replies, honor opt-outs immediately, schedule meetings, and assign follow-ups.',
    moduleTag: 'UNIFIED INBOX & TASKS',
    icon: MessageSquare,
    previewHeading: 'Inbound Reply: "Can we schedule a tour Thursday afternoon?"',
    previewMetrics: [
      { label: 'Intent', value: 'MEETING_INTEREST' },
      { label: 'Opt-Out Guard', value: 'Active' },
      { label: 'Calendar', value: 'Workspace Calendar' },
    ],
    previewDetail: 'Unsubscribe phrases immediately suppress future outreach across all channels.',
  },
  {
    stepNumber: 11,
    title: 'Tracks deals and analytics.',
    caption: 'Advance deals across Buyer & Seller pipelines while separating DEMO vs LIVE analytics.',
    moduleTag: 'PIPELINES & ANALYTICS',
    icon: BarChart3,
    previewHeading: 'Buyer & Seller Pipeline Forecast + Audit Telemetry',
    previewMetrics: [
      { label: 'Open Deals', value: '$156,750 (Demo)' },
      { label: 'Simulated vs Live', value: '100% Isolated' },
      { label: 'Audit Trail', value: 'Immutable' },
    ],
    previewDetail: 'Export CSV reports and control outbound safety with the workspace emergency kill switch.',
  },
];

const STEP_DURATION_MS = 3800;

export function ProductDemoSection({ videoSrc }: { videoSrc?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const totalSteps = DEMO_STEPS.length;
  const activeStep = DEMO_STEPS[stepIndex];
  const Icon = activeStep.icon;

  useEffect(() => {
    if (videoSrc || !isPlaying) return;
    const tickMs = 100;
    const increment = (tickMs / STEP_DURATION_MS) * (100 / totalSteps);
    const timer = setInterval(() => {
      setProgressPct((prev) => {
        const next = prev + increment;
        if (next >= 100) {
          setIsPlaying(false);
          return 100;
        }
        const computedIdx = Math.min(totalSteps - 1, Math.floor((next / 100) * totalSteps));
        setStepIndex(computedIdx);
        return next;
      });
    }, tickMs);
    return () => clearInterval(timer);
  }, [isPlaying, totalSteps, videoSrc]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  function togglePlay() {
    setHasStarted(true);
    if (videoSrc && videoRef.current) {
      if (videoRef.current.paused) {
        void videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    if (progressPct >= 100) {
      setProgressPct(0);
      setStepIndex(0);
    }
    setIsPlaying((p) => !p);
  }

  function jumpToStep(idx: number) {
    setHasStarted(true);
    setStepIndex(idx);
    setProgressPct(((idx + 0.01) / totalSteps) * 100);
  }

  function handleScrub(e: React.ChangeEvent<HTMLInputElement>) {
    const val = Number(e.target.value);
    setHasStarted(true);
    setProgressPct(val);
    if (videoSrc && videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime = (val / 100) * videoRef.current.duration;
    } else {
      setStepIndex(Math.min(totalSteps - 1, Math.floor((val / 100) * totalSteps)));
    }
  }

  async function toggleFullscreen() {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen?.().catch(() => undefined);
    } else {
      await document.exitFullscreen?.().catch(() => undefined);
    }
  }

  return (
    <section aria-labelledby="demo-section-heading" className="border-y border-[#2A2A2A] bg-[#080808]">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A1A1A1]">
            Interactive Product Walkthrough
          </p>
          <h2 id="demo-section-heading" className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            See LeadPilot in Action
          </h2>
          <p className="mt-3 text-base text-[#A1A1A1]">
            Discover how LeadPilot helps you find, qualify, manage and convert potential clients.
          </p>
        </div>

        <div
          ref={containerRef}
          className="mt-10 overflow-hidden rounded-3xl border border-[#2A2A2A] bg-black shadow-[0_30px_100px_rgba(0,0,0,0.95)]"
        >
          <div className="relative min-h-[380px] sm:min-h-[440px] flex flex-col justify-between p-6 sm:p-10 bg-[#050505]">
            {videoSrc ? (
              <video
                ref={videoRef}
                className="w-full max-h-[520px] rounded-2xl bg-black object-cover"
                poster="/assets/leadpilot-ambassador.jpg"
                onTimeUpdate={() => {
                  const v = videoRef.current;
                  if (v && v.duration) setProgressPct((v.currentTime / v.duration) * 100);
                }}
              >
                <source src={videoSrc} type="video/mp4" />
              </video>
            ) : !hasStarted ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center py-10">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#2A2A2A] bg-[#181818] px-3.5 py-1 text-[11px] font-medium uppercase tracking-widest text-[#A1A1A1]">
                  11-Step Guided Application Walkthrough
                </div>
                <h3 className="mt-5 max-w-2xl text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  From Account Creation to Human-Approved Conversion
                </h3>
                <p className="mt-2 max-w-xl text-sm text-[#A1A1A1]">
                  Interactive walkthrough using real LeadPilot workflow screens. Player architecture is MP4/WebM ready.
                </p>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label="Play interactive product demonstration"
                  className="mt-7 inline-flex items-center gap-3 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-black hover:bg-[#E5E5E5] transition cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-black" aria-hidden="true" />
                  Start Walkthrough
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between gap-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#2A2A2A] bg-[#181818] px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-white">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    Step {activeStep.stepNumber} of {totalSteps} • {activeStep.moduleTag}
                  </div>
                  <span className="text-xs font-mono text-[#A1A1A1]">
                    {isPlaying ? 'PLAYING WALKTHROUGH' : 'PAUSED'}
                  </span>
                </div>

                <div className="grid gap-6 lg:grid-cols-5 items-center">
                  <div className="lg:col-span-2 space-y-3">
                    <h3 className="text-2xl font-semibold tracking-tight text-white">
                      {activeStep.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#A1A1A1]">
                      {activeStep.caption}
                    </p>
                  </div>

                  <div className="lg:col-span-3 rounded-2xl border border-[#2A2A2A] bg-[#181818] p-5 sm:p-6">
                    <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
                      <span className="text-sm font-semibold text-white">
                        {activeStep.previewHeading}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/25 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        VERIFIED FLOW
                      </span>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      {activeStep.previewMetrics.map((m) => (
                        <div key={m.label} className="rounded-xl border border-[#2A2A2A] bg-[#111111] p-3">
                          <p className="text-[10px] uppercase tracking-widest text-[#A1A1A1]">{m.label}</p>
                          <p className="mt-1 text-sm font-semibold text-white">{m.value}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-xs text-[#A1A1A1]">{activeStep.previewDetail}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#2A2A2A] bg-[#111111] px-5 py-4 space-y-3">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause walkthrough' : 'Play walkthrough'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black hover:bg-[#E5E5E5] transition cursor-pointer"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-black" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setHasStarted(true);
                  setStepIndex(0);
                  setProgressPct(0);
                  setIsPlaying(true);
                }}
                aria-label="Restart walkthrough"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#2A2A2A] bg-black text-white hover:border-white transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <div className="flex-1 flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Walkthrough progress"
                  value={Math.round(progressPct)}
                  onChange={handleScrub}
                  className="w-full accent-white cursor-pointer"
                />
                <span className="text-xs font-mono text-[#A1A1A1] w-16 text-right shrink-0">
                  {stepIndex + 1} / {totalSteps}
                </span>
              </div>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#2A2A2A] bg-black text-white hover:border-white transition cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-11 gap-1.5 pt-1">
              {DEMO_STEPS.map((s, idx) => (
                <button
                  key={s.stepNumber}
                  type="button"
                  onClick={() => jumpToStep(idx)}
                  className={`rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
                    hasStarted && idx === stepIndex
                      ? 'border-white bg-white text-black'
                      : 'border-[#2A2A2A] bg-[#181818] text-[#A1A1A1] hover:border-[#444444] hover:text-white'
                  }`}
                >
                  <span className="block text-[10px] font-bold">{String(s.stepNumber).padStart(2, '0')}</span>
                  <span className="block truncate text-[10px]">{s.title.replace('.', '')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
