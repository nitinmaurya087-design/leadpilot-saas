import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { MobileAppPromoSection } from './MobileAppPromoSection';

const PRIMARY_LINKS = [
  { to: '/product', label: 'Product' },
  { to: '/features', label: 'Features' },
  { to: '/real-estate', label: 'Real Estate' },
  { to: '/industries', label: 'Industries' },
  { to: '/security', label: 'Security' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/docs', label: 'Docs' },
];

const FOOTER_GROUPS = [
  {
    heading: 'Platform',
    links: [
      { to: '/product', label: 'Product Overview' },
      { to: '/features', label: 'Features' },
      { to: '/ai-agents', label: 'AI Specialist Agents' },
      { to: '/lead-generation', label: 'Lead Discovery' },
      { to: '/crm', label: 'CRM & Pipeline' },
      { to: '/sales-automation', label: 'Workflow Automation' },
    ],
  },
  {
    heading: 'Solutions',
    links: [
      { to: '/solutions', label: 'All Solutions' },
      { to: '/industries', label: 'Multi-Industry Engine' },
      { to: '/real-estate', label: 'Real Estate Buyers & Sellers' },
      { to: '/integrations', label: 'Integrations' },
      { to: '/pricing', label: 'Access & Plans' },
    ],
  },
  {
    heading: 'Trust & Docs',
    links: [
      { to: '/security', label: 'Security & Human Approval' },
      { to: '/docs', label: 'Documentation' },
      { to: '/help', label: 'Help Center' },
      { to: '/privacy-policy', label: 'Privacy Policy' },
      { to: '/terms', label: 'Terms and Conditions' },
      { to: '/cookies', label: 'Cookie Policy' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { to: '/about', label: 'About LeadPilot' },
      { to: '/book-demo', label: 'Book a Demo' },
      { to: '/contact', label: 'Contact' },
      { to: '/login', label: 'Sign In' },
      { to: '/signup', label: 'Create Organization' },
    ],
  },
];

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="border-b border-[#292929] bg-[#111111] px-4 py-2 text-center text-[11px] tracking-wide text-[#A1A1A1]">
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-white" aria-hidden="true" />
          LeadPilot Client Acquisition OS — Human Approval Gate enforced on all outbound communications.
        </span>
      </div>

      <header className="sticky top-0 z-40 border-b border-[#292929] bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-3 text-base font-semibold tracking-tight text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-white/30 bg-white text-black text-xs font-bold">
              LP
            </span>
            <span className="tracking-[-0.02em]">LeadPilot</span>
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {PRIMARY_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                aria-current={location.pathname === item.to ? 'page' : undefined}
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors duration-200 ${
                    isActive
                      ? 'bg-[#181818] text-white border border-[#292929]'
                      : 'text-[#A1A1A1] hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-full px-4 py-2 text-xs font-medium text-[#A1A1A1] hover:text-white transition"
            >
              Sign In
            </Link>
            <Link
              to="/book-demo"
              className="rounded-full border border-white/25 bg-black px-4 py-2 text-xs font-medium text-white hover:border-white hover:bg-[#111111] transition"
            >
              Book Demo
            </Link>
            <Link
              to="/signup"
              className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-[#E5E5E5] transition"
            >
              Launch Workspace
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-site-menu"
            aria-label="Toggle navigation menu"
            className="lg:hidden rounded-full border border-[#292929] p-2 text-white hover:bg-[#181818]"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <nav
            id="mobile-site-menu"
            aria-label="Mobile"
            className="lg:hidden border-t border-[#292929] bg-[#111111] px-4 py-4 space-y-1.5"
          >
            {PRIMARY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3.5 py-2.5 text-sm font-medium text-white hover:bg-[#181818]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 flex flex-col gap-2 border-t border-[#292929]">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="rounded-full border border-white/25 bg-black px-4 py-2.5 text-center text-sm font-medium text-white"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                onClick={() => setMenuOpen(false)}
                className="rounded-full bg-white px-4 py-2.5 text-center text-sm font-semibold text-black"
              >
                Create Organization
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 lp-reveal">
        <Outlet />
      </main>

      <MobileAppPromoSection />

      <footer className="border-t border-[#292929] bg-black text-[#A1A1A1]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-8">
          <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-1">
              <Link to="/" className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <span className="flex h-6 w-6 items-center justify-center rounded bg-white text-black text-[10px] font-bold">
                  LP
                </span>
                LeadPilot
              </Link>
              <p className="mt-4 text-xs leading-relaxed text-[#A1A1A1]">
                Find Better Leads. Build Better Relationships. Close More Deals.
              </p>
              <p className="mt-3 text-[11px] text-[#737373]">
                AI prepares intelligence and drafts. Humans retain absolute authority over outbound actions.
              </p>
            </div>
            {FOOTER_GROUPS.map((g) => (
              <div key={g.heading}>
                <h2 className="text-[11px] font-semibold uppercase tracking-widest text-white">{g.heading}</h2>
                <ul className="mt-4 space-y-2.5 text-xs">
                  {g.links.map((l) => (
                    <li key={l.to}>
                      <Link to={l.to} className="hover:text-white transition-colors">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#292929] pt-6 text-xs text-[#737373]">
            <p>© 2026 LeadPilot ([YOUR_COMPANY_OR_LEGAL_ENTITY_NAME]). Multi-tenant client acquisition SaaS platform.</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/privacy-policy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-white transition-colors">
                Terms &amp; Conditions
              </Link>
              <Link to="/contact" className="hover:text-white transition-colors">
                Contact Support
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
