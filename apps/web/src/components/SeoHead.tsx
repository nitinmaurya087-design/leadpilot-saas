import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface RouteSeoMeta {
  title: string;
  description: string;
  noindex?: boolean;
}

const ROUTE_META: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'LeadPilot — AI Client Acquisition Operating System',
    description:
      'Real-estate-first AI client acquisition CRM with lead scoring, Ollama AI outreach drafting, and a mandatory Human Approval Gate.',
  },
  '/product': {
    title: 'Product Overview | LeadPilot',
    description: 'Explore LeadPilot unified CRM, buyer and seller pipelines, Ollama AI studio, and mobile client app.',
  },
  '/features': {
    title: 'Features | LeadPilot',
    description: 'Human-approved AI drafting, WhatsApp & email workflows, buyer/seller tracking, and mobile workspace access.',
  },
  '/solutions': {
    title: 'Solutions | LeadPilot',
    description: 'Client acquisition workflows designed for brokerages, property advisors, agencies, and consultative teams.',
  },
  '/real-estate': {
    title: 'Real Estate CRM & AI Operating System | LeadPilot',
    description: 'Built for real estate buyers, sellers, property matching, tour scheduling, and human-approved follow-up.',
  },
  '/industries': {
    title: 'Multi-Industry Engine | LeadPilot',
    description: 'Configure Real Estate, B2B Consulting, Marketing Agencies, Healthcare, or Home Services fields per workspace.',
  },
  '/ai-agents': {
    title: 'AI Specialist Agents | LeadPilot',
    description: '10 specialist AI agents powered by local Ollama (qwen3.5:4b) with grounded CRM facts and explainable rationales.',
  },
  '/lead-generation': {
    title: 'Lead Discovery & Enrichment | LeadPilot',
    description: 'Source compliant client leads, enrich missing contact attributes, and score buying readiness transparently.',
  },
  '/crm': {
    title: 'CRM & Pipeline Management | LeadPilot',
    description: 'Track buyers, sellers, property inventory, deal stages, notes, tasks, and complete audit histories.',
  },
  '/sales-automation': {
    title: 'Workflow Automation | LeadPilot',
    description: 'Execute and monitor step-based client follow-up workflows with built-in Human Approval Gates.',
  },
  '/security': {
    title: 'Security & Human Approval Gate | LeadPilot',
    description: 'AES-256-GCM encrypted transport credentials, SHA-256 payload hashing, RBAC, and mandatory human sign-off.',
  },
  '/integrations': {
    title: 'Integrations | LeadPilot',
    description: 'Connect Custom SMTP, Gmail OAuth, Microsoft Graph, Meta WhatsApp Cloud API, Twilio, and Ollama LLM.',
  },
  '/pricing': {
    title: 'Pricing & Deployment Tiers | LeadPilot',
    description: 'Run self-hosted at $0 with PostgreSQL and local Ollama or scale multi-workspace teams.',
  },
  '/about': {
    title: 'About LeadPilot | Human-First AI',
    description: 'LeadPilot pairs local AI speed with strict human accountability for high-trust client relationships.',
  },
  '/contact': {
    title: 'Contact LeadPilot',
    description: 'Reach the LeadPilot team for deployment guidance, architecture reviews, or custom integrations.',
  },
  '/book-demo': {
    title: 'Book a Live Walkthrough | LeadPilot',
    description: 'Schedule a walkthrough of the LeadPilot web platform and native Expo mobile app.',
  },
  '/docs': {
    title: 'Documentation & REST API | LeadPilot',
    description: 'Developer documentation for the Spring Boot 3.3 /api/v1 API, PostgreSQL schema, Ollama, and mobile app.',
  },
  '/help': {
    title: 'Help Center | LeadPilot',
    description: 'Answers on Human Approval Gates, Ollama configuration, mobile LAN connections, and RBAC.',
  },
  '/privacy': {
    title: 'Privacy Policy | LeadPilot',
    description: 'Consent verification, suppression list enforcement, PII protection, and workspace data export policies.',
  },
  '/terms': {
    title: 'Terms of Service | LeadPilot',
    description: 'Service terms for operating LeadPilot workspaces and external messaging transports.',
  },
  '/cookies': {
    title: 'Cookie Policy | LeadPilot',
    description: 'Minimal storage policy for LeadPilot web session authentication and workspace state.',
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
    const isAppRoute = pathname.startsWith('/app');
    const meta: RouteSeoMeta = isAppRoute
      ? {
          title: 'Workspace App | LeadPilot',
          description: 'LeadPilot CRM, AI Studio, and Human Approval Center.',
          noindex: true,
        }
      : ROUTE_META[pathname] ?? ROUTE_META['/'];

    document.title = meta.title;
    upsertMeta('meta[name="description"]', { name: 'description' }, meta.description);
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, meta.title);
    upsertMeta('meta[property="og:description"]', { property: 'og:description' }, meta.description);
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, meta.title);
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, meta.description);
    upsertMeta('meta[name="robots"]', { name: 'robots' }, meta.noindex ? 'noindex, nofollow' : 'index, follow');

    const canonicalHref = `${window.location.origin}${pathname}`;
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
