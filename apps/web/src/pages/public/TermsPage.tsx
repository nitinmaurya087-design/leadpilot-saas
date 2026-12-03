import React from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card } from '../../components/ui';

const TERMS_SECTIONS = [
  {
    id: 'acceptance-of-terms',
    number: '01',
    title: 'Acceptance of Terms',
    paragraphs: [
      'These Terms and Conditions ("Terms") govern access to and use of the LeadPilot website, web application, REST APIs, and LeadPilot mobile software operated by [YOUR_COMPANY_OR_LEGAL_ENTITY_NAME] ("LeadPilot", "we", "us").',
      'By creating an account, creating a workspace, or using LeadPilot services, you agree to be bound by these Terms on behalf of yourself and, if applicable, the organization you represent.',
    ],
  },
  {
    id: 'eligibility-and-accounts',
    number: '02',
    title: 'Eligibility & Account Registration',
    paragraphs: [
      'You must be legally capable of forming a binding agreement in your jurisdiction and using LeadPilot for legitimate business or professional purposes. You agree to provide accurate registration information, keep your credentials confidential, and notify us promptly at [SUPPORT_EMAIL_PLACEHOLDER] if you suspect unauthorized account access.',
    ],
  },
  {
    id: 'workspace-and-organizations',
    number: '03',
    title: 'Workspace & Organization Accounts',
    paragraphs: [
      'LeadPilot organizes CRM records, approval queues, integrations, and templates inside multi-tenant organizations and workspaces governed by role-based access control (RBAC). Organization owners and workspace administrators are responsible for assigning member roles, protecting workspace API/OAuth credentials, and reviewing member actions inside their workspace.',
    ],
  },
  {
    id: 'acceptable-use-policy',
    number: '04',
    title: 'Acceptable Use Policy',
    paragraphs: [
      'You agree NOT to use LeadPilot to: (a) violate any applicable local, national, or international law; (b) scrape private or unauthorized databases in violation of third-party terms; (c) attempt to bypass authentication, tenant isolation, rate limits, or Human Approval Gate controls; (d) upload malicious payloads or harmful code; or (e) impersonate third parties or forge sender identities.',
    ],
  },
  {
    id: 'prohibited-outreach-anti-spam',
    number: '05',
    title: 'Prohibited Outreach & Anti-Spam Rules',
    paragraphs: [
      'LeadPilot is built around consent-first communication and human accountability. Users and organizations are strictly prohibited from sending unsolicited bulk spam, deceptive commercial messages, or unconsented automated calls/messages.',
      'Before approving any outbound email, SMS, WhatsApp, or call action through LeadPilot, you must ensure a valid legal basis and compliance with applicable outreach and privacy laws (including CAN-SPAM, GDPR/UK GDPR, TCPA, CASL, DPDP, and TRAI frameworks where applicable) and immediately honor recipient opt-out or Do-Not-Contact requests.',
    ],
  },
  {
    id: 'third-party-integrations',
    number: '06',
    title: 'Third-Party Integrations',
    paragraphs: [
      'Optional third-party integrations—such as Google/Gmail OAuth 2.0, SMTP email providers, Twilio, Meta WhatsApp Cloud API, Microsoft Graph, or external AI model endpoints (including Ollama Cloud)—require valid authorization, API keys, or quotas from those respective providers. We are not responsible for outages, billing policies, quota restrictions, or policy changes enacted by external third-party platforms.',
    ],
  },
  {
    id: 'ai-feature-disclaimers',
    number: '07',
    title: 'AI Feature Disclaimers',
    paragraphs: [
      'LeadPilot’s AI scoring, enrichment, summary, and outreach drafting features are assistive tools designed to save research and drafting time. Generated outputs may contain errors, omissions, or assumptions that require verification.',
      'By design, LeadPilot’s Human Approval Gate requires an authorized human user to review and approve outbound payloads before external execution. You assume sole responsibility for checking accuracy, legal compliance, and appropriateness prior to approving or sending any communication.',
    ],
  },
  {
    id: 'intellectual-property',
    number: '08',
    title: 'Intellectual Property',
    paragraphs: [
      'All rights, title, and interest in the LeadPilot software architecture, user interface, trademarks, logos, documentation, and underlying platform code remain owned by [YOUR_COMPANY_OR_LEGAL_ENTITY_NAME] and its licensors, excluding customer-uploaded CRM data and open-source components governed by their respective licenses.',
    ],
  },
  {
    id: 'user-content-rights',
    number: '09',
    title: 'User Content & Workspace Data Rights',
    paragraphs: [
      'You retain full ownership of all leads, property listings, custom schemas, notes, templates, and communications uploaded or composed within your workspace. You grant LeadPilot only the limited technical right necessary to host, encrypt, index, render, and process that content to deliver the platform features you invoke.',
    ],
  },
  {
    id: 'availability-and-modifications',
    number: '10',
    title: 'Service Availability & Modifications',
    paragraphs: [
      'LeadPilot is continually updated and improved. Features may be enhanced, modified, or temporarily paused for maintenance or security updates. Unless expressly set forth in a separate executed enterprise agreement, LeadPilot does not guarantee uninterrupted uptime or a fixed SLA percentage.',
    ],
  },
  {
    id: 'plans-and-commercial-terms',
    number: '11',
    title: 'Access, Plans & Commercial Terms',
    paragraphs: [
      'LeadPilot is currently provided for workspace evaluation, onboarding, and self-hosted or custom-configured deployments with no automated credit-card checkout or paid online subscription billing active on this website. Should commercial paid tiers or billing agreements be introduced later, clear pricing, billing terms, and cancellation policies will be published before any charges apply.',
    ],
  },
  {
    id: 'suspension-and-termination',
    number: '12',
    title: 'Account Suspension & Termination',
    paragraphs: [
      'We reserve the right to suspend or terminate access to accounts or workspaces that engage in abuse, anti-spam violations, automated scraping attacks, security circumvention, or illegal conduct. You may stop using the service at any time and request workspace deletion via /contact or [SUPPORT_EMAIL_PLACEHOLDER].',
    ],
  },
  {
    id: 'limitation-of-liability',
    number: '13',
    title: 'Disclaimer of Warranties & Limitation of Liability',
    paragraphs: [
      'To the maximum extent permitted by applicable law, LeadPilot is provided on an "AS IS" and "AS AVAILABLE" basis without warranties of any kind, whether express or implied, including implied warranties of merchantability, fitness for a particular purpose, or non-infringement.',
      'To the fullest extent permitted by law, [YOUR_COMPANY_OR_LEGAL_ENTITY_NAME] shall not be liable for indirect, incidental, special, consequential, or lost-profit damages arising out of your use of LeadPilot or third-party integrations.',
    ],
  },
  {
    id: 'indemnification',
    number: '14',
    title: 'Indemnification',
    paragraphs: [
      'You agree to indemnify and hold harmless [YOUR_COMPANY_OR_LEGAL_ENTITY_NAME] from claims, liabilities, losses, and expenses (including reasonable legal fees) arising out of: (a) CRM data uploaded to your workspace without lawful rights; (b) outbound emails, calls, or messages approved by your workspace users; or (c) breach of these Terms.',
    ],
  },
  {
    id: 'governing-law',
    number: '15',
    title: 'Governing Law & Disputes',
    paragraphs: [
      'These Terms shall be governed by and construed in accordance with the laws of [YOUR_GOVERNING_JURISDICTION_AND_VENUE], without regard to conflict-of-law principles. Any formal legal disputes shall be resolved in the competent courts of [YOUR_GOVERNING_JURISDICTION_AND_VENUE], subject to mandatory consumer or data protection rights under applicable law.',
    ],
  },
  {
    id: 'contact-details',
    number: '16',
    title: 'Contact Information',
    paragraphs: [
      'Questions regarding these Terms and Conditions may be submitted using the details below (confirm corporate details prior to commercial release):',
      'Operator / Entity: [YOUR_COMPANY_OR_LEGAL_ENTITY_NAME] • Email: [SUPPORT_EMAIL_PLACEHOLDER] • Registered Address: [YOUR_REGISTERED_BUSINESS_ADDRESS] • Web Contact: https://leadpilot-web-lemon.vercel.app/contact',
    ],
  },
];

export function TermsPage() {
  return (
    <article className="mx-auto max-w-4xl px-4 py-16 sm:px-8">
      <header className="border-b border-[#292929] pb-8">
        <Badge tone="neutral">PLATFORM AGREEMENT</Badge>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Terms and Conditions
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A1A1]">
          Effective &amp; Last Updated: <time dateTime="2026-12-03">December 3, 2026</time> • Applies to LeadPilot Web,
          API, and Mobile Services.
        </p>
        <p className="mt-3 text-xs text-[#737373]">
          Operator: <span className="text-[#D4D4D4]">[YOUR_COMPANY_OR_LEGAL_ENTITY_NAME]</span> • Support:{' '}
          <span className="text-[#D4D4D4]">[SUPPORT_EMAIL_PLACEHOLDER]</span>
        </p>
      </header>

      <nav aria-label="Terms sections" className="mt-8 rounded-2xl border border-[#292929] bg-[#111111] p-5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Agreement Outline</h2>
        <ol className="mt-3 grid gap-2 text-xs text-[#A1A1A1] sm:grid-cols-2">
          {TERMS_SECTIONS.map((s) => (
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
        {TERMS_SECTIONS.map((section) => (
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
          Review how we protect workspace and OAuth data in our Privacy Policy.
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/privacy-policy"
            className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#E5E5E5] transition"
          >
            Read Privacy Policy
          </Link>
          <Link
            to="/contact"
            className="rounded-full border border-white/25 bg-black px-5 py-2.5 text-xs font-semibold text-white hover:border-white transition"
          >
            Contact Support
          </Link>
        </div>
      </footer>
    </article>
  );
}
