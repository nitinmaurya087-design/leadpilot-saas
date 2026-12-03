import React from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card } from '../../components/ui';

const SECTIONS = [
  {
    id: 'introduction-scope',
    number: '01',
    title: 'Introduction & Scope',
    paragraphs: [
      'This Privacy Policy describes how LeadPilot ("[YOUR_COMPANY_OR_LEGAL_ENTITY_NAME]", "LeadPilot", "we", "us") collects, stores, processes, and safeguards personal and workspace information across our public website (https://leadpilot-web-lemon.vercel.app), our web application (/app), our REST API, and our LeadPilot mobile application (Android package com.leadpilot.app).',
      'LeadPilot is a multi-tenant client acquisition and CRM software platform featuring an explicit Human Approval Gate for outbound communications. By accessing our website or creating a workspace account, you acknowledge the practices described in this policy.',
    ],
  },
  {
    id: 'information-we-collect',
    number: '02',
    title: 'Information We Collect',
    paragraphs: [
      'Depending on how you use LeadPilot, we collect information in three categories: (a) information you provide directly during registration, onboarding, or public inquiry submissions; (b) CRM, lead, property, and communication workflow records imported or created inside your workspace; and (c) essential technical logs needed to operate authentication, tenant isolation, and rate limiting.',
    ],
  },
  {
    id: 'account-registration-info',
    number: '03',
    title: 'Account & Registration Information',
    paragraphs: [
      'When you create an account or organization in LeadPilot, we collect your full name, work email address, organization/workspace name, selected industry vertical (such as Real Estate, Consulting, Agency, Healthcare, or Home Services), and optional profile onboarding details such as city and country.',
      'Passwords are stored using cryptographic one-way hashing (BCrypt) and are never stored in plain text. If you submit a Contact or Demo Inquiry form on our public site, we record your full name, email address, subject, message, optional industry, and submission timestamp.',
    ],
  },
  {
    id: 'workspace-crm-data',
    number: '04',
    title: 'Workspace, CRM & Lead Data Uploaded by Users',
    paragraphs: [
      'Workspace members may add, import via CSV, or edit business lead records, buyer and seller qualification profiles, property listings, notes, pipeline deals, tasks, templates, and consent or suppression records.',
      'Your workspace acts as the controller of this CRM data. Every database query in LeadPilot enforces server-verified organization and workspace isolation so workspace records are not exposed across unrelated tenant organizations.',
    ],
  },
  {
    id: 'how-we-use-information',
    number: '05',
    title: 'How We Use Information',
    paragraphs: [
      'We process collected information strictly to: (1) authenticate users and issue short-lived JWT access tokens and revocable refresh tokens; (2) deliver CRM pipeline, discovery filter, approval verification, and mobile/web sync functionality; (3) generate AI-assisted lead scores, summaries, or drafts when explicitly triggered by a workspace user; (4) prevent duplicate or unapproved dispatches via SHA-256 payload hashing and opt-out suppression checks; (5) respond to contact or support requests; and (6) enforce security rate limits.',
      'We do not sell personal information or customer CRM records to third parties or data brokers.',
    ],
  },
  {
    id: 'storage-and-security',
    number: '06',
    title: 'Data Storage & Security Measures',
    paragraphs: [
      'Workspace data is persisted in PostgreSQL relational databases hosted on Neon (with TLS transport encryption) and served through our Spring Boot backend hosted on Render and frontend hosted on Vercel.',
      'Applied technical safeguards include: HTTPS/TLS encryption in transit, BCrypt password hashing, HMAC-signed JWT access tokens, single-use time-limited password reset tokens, server-derived workspace RBAC checks, and AES-256-GCM encryption at rest for workspace integration credentials and OAuth tokens. While we implement strong technical controls, no online system can guarantee absolute security.',
    ],
  },
  {
    id: 'third-party-integrations',
    number: '07',
    title: 'Third-Party Integrations & Service Providers',
    paragraphs: [
      'LeadPilot relies on infrastructure hosting providers (Vercel for static web hosting, Render for application runtime hosting, and Neon for PostgreSQL database hosting) and supports optional external communication or AI providers that a workspace administrator chooses to configure (such as Google/Gmail OAuth 2.0, custom SMTP relays, Microsoft Graph, Meta WhatsApp Cloud API, Twilio, and configured Ollama model endpoints).',
      'Optional external messaging transports remain inactive until real workspace credentials or OAuth authorization tokens are configured and verified. Use of any third-party service is also subject to that provider’s own privacy terms.',
    ],
  },
  {
    id: 'google-oauth-gmail',
    number: '08',
    title: 'Google OAuth & Gmail Data Handling',
    paragraphs: [
      'If a workspace administrator voluntarily connects a Google account via OAuth 2.0, LeadPilot requests scoped permissions (by default: https://www.googleapis.com/auth/gmail.send and https://www.googleapis.com/auth/userinfo.email) solely to identify the connected sender email address and dispatch individual outbound emails after a workspace member reviews and approves each exact payload in the Human Approval Center.',
      'OAuth access and refresh tokens are encrypted with AES-256-GCM inside your workspace configuration, used exclusively for user-initiated approved email delivery, never used for serving advertisements or training generalized AI models, and never sold or shared with unaffiliated third parties. Administrators can disconnect Gmail OAuth at any time from Workspace Integrations or revoke access in Google Account Security settings.',
    ],
  },
  {
    id: 'ai-processing',
    number: '09',
    title: 'AI Processing (Ollama & Configured Model Endpoints)',
    paragraphs: [
      'When a workspace member initiates AI scoring, enrichment, email drafting, reply classification, or call script preparation, relevant lead context and prompt instructions are sent to the server’s configured AI inference provider (such as an Ollama Cloud or compatible Qwen endpoint) to generate structured JSON or text responses.',
      'Prompts include instruction isolation safeguards and token budgets, and generated drafts are never sent externally without explicit human confirmation in the Approval Center. Avoid entering unnecessary sensitive government IDs, payment card numbers, or health secrets into free-form AI prompts.',
    ],
  },
  {
    id: 'cookies-local-storage',
    number: '10',
    title: 'Cookies, Session Tokens & Local Storage',
    paragraphs: [
      'LeadPilot web clients use essential browser localStorage keys (for example, access/refresh session tokens and active workspace state) solely to preserve your signed-in session across reloads and route transitions. Our mobile app uses secure device storage for session tokens.',
      'LeadPilot currently embeds zero third-party behavioral advertising cookies, cross-site tracking pixels, or ad remarketing tags. See our Cookie & Storage Policy (/cookies) for additional detail.',
    ],
  },
  {
    id: 'data-retention',
    number: '11',
    title: 'Data Retention',
    paragraphs: [
      'Workspace CRM records, communication logs, and approval audit entries are retained for as long as your workspace remains active or as needed to maintain workspace auditability. Public contact and demo inquiries are retained until reviewed and resolved, or removed earlier upon verified deletion request.',
      'Single-use password reset tokens and short-lived OAuth CSRF state tokens expire automatically (for example, within 20 minutes or 10 minutes respectively).',
    ],
  },
  {
    id: 'data-deletion-requests',
    number: '12',
    title: 'Data Deletion Requests',
    paragraphs: [
      'Authorized workspace users can remove leads, manage suppression lists, or disconnect Gmail OAuth credentials immediately within the LeadPilot application. To request complete deletion of your user account, organization workspace, or previously submitted contact inquiry, email [SUPPORT_EMAIL_PLACEHOLDER] from your registered email address or submit a request via our Contact page (/contact).',
    ],
  },
  {
    id: 'user-rights',
    number: '13',
    title: 'Your Privacy Rights',
    paragraphs: [
      'Depending on your jurisdiction, you may have rights to request access to personal data we hold about you, correction of inaccurate account records, export of workspace records, objection to or restriction of certain processing, withdrawal of optional integration consent (such as OAuth disconnection), or deletion of your personal data.',
      'For CRM records uploaded into LeadPilot by a business organization, end-recipients who wish to opt out of communications can trigger Do-Not-Contact suppression directly with that organization or via contact details provided in this policy.',
    ],
  },
  {
    id: 'childrens-privacy',
    number: '14',
    title: "Children's Privacy",
    paragraphs: [
      'LeadPilot is a B2B and professional client acquisition software platform not intended for individuals under the age of 13 (or the higher minimum digital consent age applicable in your country). We do not knowingly collect personal information from children.',
    ],
  },
  {
    id: 'policy-updates',
    number: '15',
    title: 'Updates to This Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time as LeadPilot features, subprocessors, or legal requirements evolve. Any revision will be published on this page with an updated "Last Updated" date.',
    ],
  },
  {
    id: 'contact-information',
    number: '16',
    title: 'Contact Information',
    paragraphs: [
      'Questions, privacy requests, or data deletion inquiries should be directed to the platform operator using the details below (replace bracketed placeholders with confirmed corporate entity details before commercial launch):',
      'Operator / Entity: [YOUR_COMPANY_OR_LEGAL_ENTITY_NAME] • Privacy & Support Email: [SUPPORT_EMAIL_PLACEHOLDER] • Registered Address: [YOUR_REGISTERED_BUSINESS_ADDRESS] • Online Contact Form: https://leadpilot-web-lemon.vercel.app/contact',
    ],
  },
];

export function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-4xl px-4 py-16 sm:px-8">
      <header className="border-b border-[#292929] pb-8">
        <Badge tone="neutral">LEGAL &amp; DATA GOVERNANCE</Badge>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          LeadPilot Privacy Policy
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A1A1]">
          Effective &amp; Last Updated: <time dateTime="2026-12-03">December 3, 2026</time> • Applies to{' '}
          <span className="text-white">leadpilot-web-lemon.vercel.app</span>, API services, and{' '}
          <code className="font-mono text-xs text-white">com.leadpilot.app</code>.
        </p>
        <p className="mt-3 text-xs text-[#737373]">
          Entity: <span className="text-[#D4D4D4]">[YOUR_COMPANY_OR_LEGAL_ENTITY_NAME]</span> • Support:{' '}
          <span className="text-[#D4D4D4]">[SUPPORT_EMAIL_PLACEHOLDER]</span>
        </p>
      </header>

      <nav aria-label="Privacy policy sections" className="mt-8 rounded-2xl border border-[#292929] bg-[#111111] p-5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Policy Contents</h2>
        <ol className="mt-3 grid gap-2 text-xs text-[#A1A1A1] sm:grid-cols-2">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="hover:text-white transition-colors">
                <span className="font-mono text-[#737373] mr-2">{s.number}</span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 space-y-6">
        {SECTIONS.map((section) => (
          <Card key={section.id}>
            <section id={section.id} aria-labelledby={`${section.id}-heading`}>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-[#737373]">{section.number}</span>
                <h2 id={`${section.id}-heading`} className="text-lg font-semibold tracking-tight text-white">
                  {section.title}
                </h2>
              </div>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-[#A1A1A1]">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </section>
          </Card>
        ))}
      </div>

      <footer className="mt-12 rounded-2xl border border-[#292929] bg-[#111111] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-[#A1A1A1]">
          Need to exercise a privacy right or submit a deletion request?
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/contact"
            className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#E5E5E5] transition"
          >
            Contact Support Team
          </Link>
          <Link
            to="/terms"
            className="rounded-full border border-white/25 bg-black px-5 py-2.5 text-xs font-semibold text-white hover:border-white transition"
          >
            Read Terms &amp; Conditions
          </Link>
        </div>
      </footer>
    </article>
  );
}
