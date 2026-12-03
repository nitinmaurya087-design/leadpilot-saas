import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface RouteSeoMeta {
  title: string;
  description: string;
  noindex?: boolean;
}

const DEFAULT_CANONICAL_ORIGIN = 'https://leadpilot-web-lemon.vercel.app';

const ROUTE_META: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'LeadPilot — AI Client Acquisition Operating System',
    description:
      'Real-estate-first AI client acquisition CRM combining multi-tenant lead scoring, AI outreach drafting, and a mandatory Human Approval Gate.',
  },
  '/product': {
    title: 'Product Overview | LeadPilot',
    description:
      'Explore LeadPilot unified CRM, buyer and seller pipelines, AI studio, Human Approval Center, and mobile workspace app.',
  },
  '/features': {
    title: 'Features | LeadPilot',
    description:
      'Human-approved AI drafting, Gmail OAuth & SMTP workflows, buyer/seller tracking, and mobile workspace access.',
  },
  '/solutions': {
    title: 'Solutions | LeadPilot',
    description:
      'Client acquisition workflows designed for real estate brokerages, property advisors, agencies, and consultative teams.',
  },
  '/real-estate': {
    title: 'Real Estate CRM & AI Operating System | LeadPilot',
    description:
      'Purpose-built for real estate buyers, sellers, property matching, tour scheduling, and human-approved follow-up.',
  },
  '/industries': {
    title: 'Multi-Industry Engine | LeadPilot',
    description:
      'Configure Real Estate, B2B Consulting, Marketing Agencies, Healthcare, or Home Services fields per workspace.',
  },
  '/ai-agents': {
    title: 'AI Specialist Agents | LeadPilot',
    description:
      '10 modular AI agents powered by configured Ollama/Qwen endpoints with grounded CRM facts and explainable rationales.',
  },
  '/lead-generation': {
    title: 'Lead Discovery & Enrichment | LeadPilot',
    description:
      'Source compliant client leads, validate CSV uploads, and score buying readiness transparently.',
  },
  '/crm': {
    title: 'CRM & Pipeline Management | LeadPilot',
    description:
      'Track buyers, sellers, property inventory, deal stages, notes, tasks, and complete audit histories.',
  },
  '/sales-automation': {
    title: 'Workflow Automation | LeadPilot',
    description:
      'Execute and monitor step-based client follow-up workflows with mandatory Human Approval Gates.',
  },
  '/security': {
    title: 'Security & Human Approval Gate | LeadPilot',
    description:
      'AES-256-GCM encrypted transport credentials, SHA-256 payload hashing, RBAC, and mandatory human sign-off.',
  },
  '/integrations': {
    title: 'Integrations | LeadPilot',
    description:
      'Connect Gmail OAuth 2.0, Custom SMTP, Microsoft Graph, Meta WhatsApp Cloud API, Twilio, and Ollama endpoints.',
  },
  '/pricing': {
    title: 'Workspace Access & Quota Architecture | LeadPilot',
    description:
      'Open workspace onboarding with PostgreSQL seat and lead quota controls and zero online credit card billing.',
  },
  '/about': {
    title: 'About LeadPilot | Human-First AI',
    description:
      'LeadPilot pairs AI drafting speed with strict human accountability and multi-tenant isolation for high-trust client relationships.',
  },
  '/contact': {
    title: 'Contact & Support | LeadPilot',
    description:
      'Reach the LeadPilot team for workspace setup, Google OAuth configuration, privacy requests, or enterprise inquiries.',
  },
  '/book-demo': {
    title: 'Book a Live Walkthrough | LeadPilot',
    description:
      'Schedule a guided walkthrough of the LeadPilot web platform and Android mobile application.',
  },
  '/docs': {
    title: 'Documentation & REST API | LeadPilot',
    description:
      'Architecture guides for the Spring Boot /api/v1 REST API, PostgreSQL schema, AI orchestration, and mobile app.',
  },
  '/help': {
    title: 'Help Center | LeadPilot',
    description:
      'Answers on Human Approval Gates, integration configuration, mobile access, and workspace permissions.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | LeadPilot',
    description:
      'How LeadPilot collects, encrypts, processes, and protects account, CRM, Google OAuth, and inquiry data.',
  },
  '/privacy': {
    title: 'Privacy Policy | LeadPilot',
    description:
      'How LeadPilot collects, encrypts, processes, and protects account, CRM, Google OAuth, and inquiry data.',
  },
  '/terms': {
    title: 'Terms and Conditions | LeadPilot',
    description:
      'Terms of use, acceptable use, anti-spam rules, AI disclaimers, and workspace responsibilities for LeadPilot.',
  },
  '/cookies': {
    title: 'Cookie & Session Storage Policy | LeadPilot',
    description:
      'Essential storage policy for LeadPilot web session authentication and workspace state without third-party ad trackers.',
  },
  '/login': {
    title: 'Sign In | LeadPilot',
    description: 'Sign in to your LeadPilot workspace.',
    noindex: true,
  },
  '/signup': {
    title: 'Create Workspace | LeadPilot',
    description: 'Create a new multi-tenant LeadPilot organization.',
    noindex: true,
  },
  '/forgot-password': {
    title: 'Reset Password | LeadPilot',
    description: 'Request a password reset link for your LeadPilot account.',
    noindex: true,
  },
  '/reset-password': {
    title: 'Choose New Password | LeadPilot',
    description: 'Set a new password for your LeadPilot account.',
    noindex: true,
  },
};

function upsertMeta(selector: string, createAttrs: Record<string, string>, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(createAttrs)) {
      el.setAttribute(k, v);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function SeoHead() {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalizedPath = pathname === '/privacy' ? '/privacy-policy' : pathname;
    const isAppRoute = normalizedPath.startsWith('/app');
    const meta: RouteSeoMeta = isAppRoute
      ? {
          title: 'Workspace App | LeadPilot',
          description: 'LeadPilot CRM, AI Studio, and Human Approval Center.',
          noindex: true,
        }
      : ROUTE_META[normalizedPath] ?? ROUTE_META['/'];

    document.title = meta.title;
    upsertMeta('meta[name="description"]', { name: 'description' }, meta.description);
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, meta.title);
    upsertMeta('meta[property="og:description"]', { property: 'og:description' }, meta.description);
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, meta.title);
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, meta.description);
    upsertMeta('meta[name="robots"]', { name: 'robots' }, meta.noindex ? 'noindex, nofollow' : 'index, follow');

    const siteOrigin = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.replace(/\/$/, '') || DEFAULT_CANONICAL_ORIGIN;
    const cleanPath = normalizedPath !== '/' ? normalizedPath.replace(/\/+$/, '') : '/';
    const canonicalHref = `${siteOrigin}${cleanPath}`;

    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalHref);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalHref);
  }, [pathname]);

  return null;
}
