import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import QRCode from 'qrcode';
import {
  ArrowRight,
  BarChart3,
  Bot,
  CalendarCheck,
  CheckCircle2,
  Download,
  GitBranch,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

type ScreenKey = 'dashboard' | 'leads' | 'pipeline' | 'ai' | 'tasks' | 'analytics';

const MOBILE_SCREENS: Array<{
  key: ScreenKey;
  label: string;
  header: string;
  sub: string;
}> = [
  { key: 'dashboard', label: 'Dashboard', header: 'Good Morning', sub: 'Northstar Realty Workspace' },
  { key: 'leads', label: 'Leads', header: 'Lead Directory', sub: 'Buyers, Sellers & Investors' },
  { key: 'pipeline', label: 'Pipeline', header: 'Deal Pipeline', sub: 'Live Kanban & Forecasts' },
  { key: 'ai', label: 'AI Assistant', header: 'AI Sales Drafts', sub: 'Human Approval Required' },
  { key: 'tasks', label: 'Tasks', header: 'Follow-Up Queue', sub: 'Due Today & Reminders' },
  { key: 'analytics', label: 'Analytics', header: 'Mobile BI', sub: 'Conversion & Velocity' },
];

const FEATURE_BADGES = [
  { label: 'Real-time Lead Management', icon: Users, positionClass: 'lg:top-10 lg:-left-10' },
  { label: 'AI Sales Assistant', icon: Bot, positionClass: 'lg:top-36 lg:-right-10' },
  { label: 'Smart Follow-ups', icon: CalendarCheck, positionClass: 'lg:top-1/2 lg:-left-12' },
  { label: 'Pipeline Tracking', icon: GitBranch, positionClass: 'lg:bottom-28 lg:-right-10' },
  { label: 'Business Analytics', icon: BarChart3, positionClass: 'lg:bottom-8 lg:-left-6' },
  { label: 'Secure Workspace', icon: Lock, positionClass: 'lg:-top-4 lg:right-8' },
];

const ANDROID_APK_URL = (import.meta.env.VITE_ANDROID_APK_URL || '').trim();

export function MobileAppPromoSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const phoneCardRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  const [activeScreen, setActiveScreen] = useState<ScreenKey>('dashboard');
  const [betaModalOpen, setBetaModalOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string>('');

  const previewExpoUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost') {
      return `exp://${window.location.hostname}:8081`;
    }
    return 'http://localhost:5173/signup';
  }, []);

  useEffect(() => {
    if (!betaModalOpen) return;
    let mounted = true;
    QRCode.toString(previewExpoUrl, {
      type: 'svg',
      margin: 1,
      width: 140,
      color: { dark: '#FFFFFF', light: '#0B0B0B' },
    })
      .then((svg) => {
        if (mounted) setQrSvg(svg);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [betaModalOpen, previewExpoUrl]);

  useEffect(() => {
    if (typeof window === 'undefined' || !sectionRef.current) return;
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let ctx: gsap.Context | undefined;
    try {
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        const hasLayout = sectionRef.current && sectionRef.current.getBoundingClientRect().height > 0;
        if (!hasLayout) return;

        gsap.from('.lp-promo-reveal', {
          y: 28,
          duration: 0.75,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 82%',
            once: true,
          },
        });

        if (phoneCardRef.current) {
          gsap.fromTo(
            phoneCardRef.current,
            { rotateY: -8, rotateX: 4, y: 20 },
            {
              rotateY: 0,
              rotateX: 0,
              y: 0,
              duration: 1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: sectionRef.current,
                start: 'top 80%',
                end: 'center center',
                scrub: 0.6,
              },
            }
          );
        }

        gsap.to('.lp-floating-badge', {
          y: -6,
          duration: 2.6,
          stagger: { each: 0.25, from: 'random' },
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      }, sectionRef);
    } catch {
      // Static layout remains completely visible if animations cannot initialize
    }

    return () => {
      ctx?.revert();
    };
  }, []);

  function handlePointerMove(e: React.MouseEvent<HTMLElement>) {
    if (!sectionRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = sectionRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = ((e.clientX - rect.left) / rect.width) * 100;
    const relY = ((e.clientY - rect.top) / rect.height) * 100;

    if (glowRef.current) {
      glowRef.current.style.background = `radial-gradient(620px circle at ${relX}% ${relY}%, rgba(255,255,255,0.085), transparent 60%)`;
    }
    if (phoneCardRef.current && window.innerWidth >= 1024) {
      const tiltY = ((relX - 50) / 50) * 6;
      const tiltX = ((50 - relY) / 50) * 5;
      phoneCardRef.current.style.transform = `perspective(1200px) rotateY(${tiltY.toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg)`;
    }
  }

  function handlePointerLeave() {
    if (phoneCardRef.current) {
      phoneCardRef.current.style.transform = 'perspective(1200px) rotateY(0deg) rotateX(0deg)';
    }
  }

  const currentMeta = MOBILE_SCREENS.find((s) => s.key === activeScreen) ?? MOBILE_SCREENS[0];

  return (
    <section
      ref={sectionRef}
      aria-labelledby="leadpilot-mobile-heading"
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      className="relative overflow-hidden border-t border-[#292929] bg-[#050505] text-white"
    >
      {/* Monochrome radial atmosphere & interactive pointer glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.07),transparent_55%)]"
      />
      <div ref={glowRef} aria-hidden="true" className="pointer-events-none absolute inset-0 transition-opacity duration-300" />

      <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-8 lg:py-28">
        <div className="grid gap-14 lg:grid-cols-12 lg:items-center">
          {/* Left narrative column */}
          <div className="lg:col-span-6 space-y-6 lp-promo-reveal">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2A2A2A] bg-[#111111] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4D4D4]">
              <Smartphone className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              <span>LEADPILOT MOBILE</span>
            </div>

            <div className="space-y-3">
              <h2
                id="leadpilot-mobile-heading"
                className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl lg:leading-[1.06]"
              >
                Your Business. Your Leads. Everywhere.
              </h2>
              <p className="text-lg font-medium tracking-tight text-[#D4D4D4] sm:text-xl">
                Take LeadPilot with you.
              </p>
              <p className="max-w-xl text-sm leading-relaxed text-[#A1A1A1] sm:text-base">
                Manage leads, track deals, follow up with clients, and stay connected with your business — anytime, anywhere.
              </p>
            </div>

            {/* Interactive preview switcher */}
            <div className="space-y-2.5 pt-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#737373]">
                Preview Native Mobile Screens
              </p>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="LeadPilot mobile screen previews">
                {MOBILE_SCREENS.map((item) => {
                  const selected = activeScreen === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveScreen(item.key)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        selected
                          ? 'bg-white text-black font-semibold'
                          : 'border border-[#2A2A2A] bg-[#111111] text-[#A1A1A1] hover:border-white/40 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Honest CTAs (No fake App Store / Play Store links) */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setBetaModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-black hover:bg-[#E5E5E5] transition"
              >
                Explore LeadPilot Mobile <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black px-6 py-3.5 text-sm font-medium text-white hover:border-white hover:bg-[#111111] transition"
              >
                Get Started
              </Link>
              <Link
                to="/book-demo"
                className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#A1A1A1] hover:text-white transition"
              >
                Mobile App Early Access
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-[#292929] pt-5 text-xs text-[#A1A1A1]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-white" aria-hidden="true" />
                Live PostgreSQL Sync (Web &amp; Mobile)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-white" aria-hidden="true" />
                Zero Auto-Send on iOS &amp; Android
              </span>
            </div>
          </div>

          {/* Right 3D Monochrome Phone Mockup + Floating Feature Badges */}
          <div className="lg:col-span-6 relative flex flex-col items-center justify-center lp-promo-reveal">
            <div className="relative flex w-full max-w-[360px] justify-center">
              {/* Ambient monochrome glow ring behind phone */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-8 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.12)_0%,transparent_65%)] blur-2xl"
              />

              {/* Realistic 3D Device Shell */}
              <div
                ref={phoneCardRef}
                style={{ transition: 'transform 0.18s ease-out', transformStyle: 'preserve-3d' }}
                className="relative z-10 w-full max-w-[310px] rounded-[46px] border border-white/25 bg-gradient-to-b from-[#202020] via-[#0F0F0F] to-[#080808] p-[10px] shadow-[0_30px_90px_rgba(0,0,0,0.95)]"
              >
                {/* Inner bezel */}
                <div className="relative overflow-hidden rounded-[36px] border border-[#2A2A2A] bg-black px-4 pb-5 pt-4 min-h-[540px] flex flex-col justify-between">
                  {/* Dynamic Island + status strip */}
                  <div>
                    <div className="mx-auto mb-4 flex w-full items-center justify-between px-1 text-[10px] font-medium text-[#A1A1A1]">
                      <span>9:41</span>
                      <span className="h-5 w-24 rounded-full bg-[#121212] border border-[#2A2A2A]" />
                      <span className="text-white">5G</span>
                    </div>

                    {/* App Screen Top Bar */}
                    <div className="flex items-start justify-between border-b border-[#222222] pb-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#737373]">
                          LEADPILOT APP
                        </p>
                        <h3 className="mt-0.5 text-base font-bold text-white">{currentMeta.header}</h3>
                        <p className="text-[11px] text-[#A1A1A1]">{currentMeta.sub}</p>
                      </div>
                      <span className="rounded-full border border-[#292929] bg-[#141414] px-2 py-0.5 text-[10px] font-semibold text-white">
                        SYNCED
                      </span>
                    </div>

                    {/* Dynamic Screen Body */}
                    <div className="mt-4 space-y-2.5 text-left">
                      {activeScreen === 'dashboard' && (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              ['Total Leads', '24'],
                              ['Qualified', '11'],
                              ['Follow-ups', '5 Due'],
                              ['Active Deals', '$410k'],
                            ].map(([k, v]) => (
                              <div key={k} className="rounded-2xl border border-[#262626] bg-[#111111] p-2.5">
                                <p className="text-[10px] text-[#A1A1A1]">{k}</p>
                                <p className="mt-1 text-base font-bold text-white">{v}</p>
                              </div>
                            ))}
                          </div>
                          <div className="rounded-2xl border border-white/20 bg-[#141414] p-3">
                            <p className="text-[11px] font-semibold text-white">What should I do today?</p>
                            <p className="mt-1 text-[11px] text-[#A1A1A1]">
                              2 messages queued for your review before sending.
                            </p>
                            <span className="mt-2 inline-block rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-black">
                              Review Approvals →
                            </span>
                          </div>
                        </>
                      )}

                      {activeScreen === 'leads' && (
                        <>
                          {[
                            ['Arthur Pendelton', 'SELLER • Penthouse Listing • Score 91'],
                            ['Elena Rostova', 'BUYER • Tribeca Lofts • Score 88'],
                            ['Marcus Sterling', 'INVESTOR • Multi-Family • Score 84'],
                          ].map(([name, meta]) => (
                            <div key={name} className="rounded-2xl border border-[#262626] bg-[#111111] p-3">
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-bold text-white">{name}</p>
                                <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-black">VERIFIED</span>
                              </div>
                              <p className="mt-1 text-[11px] text-[#A1A1A1]">{meta}</p>
                            </div>
                          ))}
                        </>
                      )}

                      {activeScreen === 'pipeline' && (
                        <>
                          {[
                            ['New Inquiry', '3 Clients', '$95k Est.'],
                            ['Qualified Buyer', '5 Deals', '$215k Est.'],
                            ['Proposal / Offer', '2 Deals', '$100k Est.'],
                          ].map(([stage, count, val]) => (
                            <div key={stage} className="rounded-2xl border border-[#262626] bg-[#111111] p-3 flex items-center justify-between">
                              <div>
                                <p className="text-xs font-bold text-white">{stage}</p>
                                <p className="text-[11px] text-[#A1A1A1]">{count}</p>
                              </div>
                              <span className="font-mono text-xs font-semibold text-white">{val}</span>
                            </div>
                          ))}
                        </>
                      )}

                      {activeScreen === 'ai' && (
                        <div className="space-y-2.5">
                          <div className="rounded-2xl border border-[#262626] bg-[#111111] p-3">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#A1A1A1]">
                              AI WhatsApp / Email Draft
                            </p>
                            <p className="mt-1.5 text-[11px] leading-relaxed text-[#D4D4D4]">
                              &ldquo;Hi Elena, two newly verified 3BR loft listings in Tribeca match your financing window. Would Thursday afternoon work for a private tour?&rdquo;
                            </p>
                          </div>
                          <div className="rounded-2xl border border-white/25 bg-[#161616] p-3 flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-white">Approve Before Sending</span>
                            <span className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-black">SHA-256</span>
                          </div>
                        </div>
                      )}

                      {activeScreen === 'tasks' && (
                        <>
                          {[
                            ['Call Arthur Pendelton', 'Due Today • Listing Prep'],
                            ['Send Buyer Comps PDF', 'Due Tomorrow • Elena R.'],
                            ['Confirm Showing Window', 'Scheduled • 4:00 PM'],
                          ].map(([task, status]) => (
                            <div key={task} className="rounded-2xl border border-[#262626] bg-[#111111] p-3">
                              <p className="text-xs font-semibold text-white">{task}</p>
                              <p className="mt-0.5 text-[11px] text-[#A1A1A1]">{status}</p>
                            </div>
                          ))}
                        </>
                      )}

                      {activeScreen === 'analytics' && (
                        <div className="space-y-2.5">
                          <div className="rounded-2xl border border-[#262626] bg-[#111111] p-3">
                            <p className="text-[11px] text-[#A1A1A1]">Weighted Forecast Value</p>
                            <p className="mt-1 text-xl font-bold text-white">$156,750</p>
                            <div className="mt-3 flex items-end gap-1.5 h-16">
                              {[38, 52, 64, 48, 78, 92].map((h, i) => (
                                <div
                                  key={i}
                                  style={{ height: `${h}%` }}
                                  className="flex-1 rounded-t bg-gradient-to-t from-[#333333] to-white"
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mockup Bottom App Tab Bar */}
                  <div className="mt-4 grid grid-cols-5 gap-1 border-t border-[#222222] pt-2.5 text-center text-[9px] font-semibold">
                    {[
                      ['Home', 'dashboard'],
                      ['Leads', 'leads'],
                      ['Pipeline', 'pipeline'],
                      ['AI', 'ai'],
                      ['Tasks', 'tasks'],
                    ].map(([lbl, key]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveScreen(key as ScreenKey)}
                        className={`rounded-lg py-1 transition ${
                          activeScreen === key ? 'bg-white text-black' : 'text-[#A1A1A1] hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Desktop Floating Badges around iPhone */}
              {FEATURE_BADGES.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={`lp-floating-badge hidden lg:inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#121212]/90 px-3.5 py-2 text-[11px] font-medium text-white shadow-xl backdrop-blur-md z-20 absolute whitespace-nowrap ${item.positionClass}`}
                  >
                    <Icon className="h-3.5 w-3.5 text-white shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Responsive Badges Grid on Mobile & Tablet */}
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full lg:hidden">
              {FEATURE_BADGES.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-2 rounded-xl border border-[#292929] bg-[#111111] px-3 py-2 text-[11px] font-medium text-white"
                  >
                    <Icon className="h-3.5 w-3.5 text-white shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Honest Mobile Beta & Expo Go Early Access Modal */}
      {betaModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-beta-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#2A2A2A] bg-[#0B0B0B] p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A1A1A1]">
                  MOBILE APP EARLY ACCESS
                </p>
                <h3 id="mobile-beta-title" className="mt-1 text-xl font-semibold text-white">
                  Run LeadPilot on iOS &amp; Android Today
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close mobile preview modal"
                onClick={() => setBetaModalOpen(false)}
                className="rounded-full border border-[#292929] p-1.5 text-[#A1A1A1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#A1A1A1]">
              LeadPilot Mobile shares your live PostgreSQL database and Human Approval Gate with the web platform.
            </p>

            <div className="mt-4 rounded-2xl border border-[#262626] bg-[#111111] p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-white">LeadPilot for Android — v1.0.0 (`com.leadpilot.app`)</p>
                <span className="rounded-full border border-[#292929] bg-black px-2.5 py-0.5 text-[10px] font-semibold text-[#A1A1A1]">
                  {ANDROID_APK_URL ? 'RELEASE APK READY' : 'APK BUILD PENDING EAS SIGN-IN'}
                </span>
              </div>
              <p className="text-[#A1A1A1] leading-relaxed">
                Release notes: Production Render + Neon sync, JWT refresh restoration, Buyer/Seller CRM, AI outreach studio, and mandatory approval center.
              </p>
              <p className="text-[#A1A1A1] leading-relaxed">
                Install steps: 1) Download the signed `.apk` on Android, 2) Allow installation from your browser if prompted, 3) Open LeadPilot and sign in or create an account.
              </p>
              {ANDROID_APK_URL ? (
                <a
                  href={ANDROID_APK_URL}
                  download
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-[#E5E5E5] transition"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download for Android (APK)
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#292929] bg-black px-5 py-2 text-xs font-semibold text-[#737373] cursor-not-allowed"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download for Android (Awaiting EAS Build)
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-col sm:flex-row items-center gap-5 rounded-2xl border border-[#262626] bg-[#111111] p-4">
              <div className="shrink-0 rounded-xl border border-[#292929] bg-[#0B0B0B] p-2">
                {qrSvg ? (
                  <div dangerouslySetInnerHTML={{ __html: qrSvg }} aria-label="QR code for LeadPilot Mobile preview" />
                ) : (
                  <div className="flex h-[140px] w-[140px] items-center justify-center text-[#737373]">
                    <QrCode className="h-10 w-10" />
                  </div>
                )}
              </div>
              <div className="space-y-2 text-xs text-[#D4D4D4]">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Live LAN &amp; Expo Go Sync
                </p>
                <p className="text-[#A1A1A1]">
                  1. Open <strong className="text-white">Expo Go</strong> on iOS/Android on the same Wi-Fi network.
                </p>
                <p className="text-[#A1A1A1]">
                  2. Scan QR from Metro (`:8081`) or sign in using the same LeadPilot account to sync leads, pipeline &amp; profile instantly.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Link
                to="/book-demo"
                onClick={() => setBetaModalOpen(false)}
                className="rounded-full border border-white/25 bg-black px-5 py-2.5 text-xs font-semibold text-white hover:border-white"
              >
                Join Mobile Beta Waitlist
              </Link>
              <Link
                to="/signup"
                onClick={() => setBetaModalOpen(false)}
                className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#E5E5E5]"
              >
                Create Synced Account
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
