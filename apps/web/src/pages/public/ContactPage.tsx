import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, SuccessBanner } from '../../components/ui';
import { useAuth } from '../../lib/auth';

type FieldErrors = {
  fullName?: string;
  email?: string;
  subject?: string;
  message?: string;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactPage() {
  const { api } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [industry, setIndustry] = useState('Real Estate (Buyers / Sellers / Commercial)');
  const [message, setMessage] = useState('');
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ id: string; createdAt: string; message?: string } | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  function computeErrors(values: { fullName: string; email: string; subject: string; message: string }): FieldErrors {
    const errs: FieldErrors = {};
    if (values.fullName.trim().length < 2) {
      errs.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!EMAIL_REGEX.test(values.email.trim())) {
      errs.email = 'Please enter a valid email address in the format name@company.com.';
    }
    if (values.subject.trim().length < 3) {
      errs.subject = 'Please provide a brief subject (at least 3 characters).';
    }
    if (values.message.trim().length < 10) {
      errs.message = 'Please enter a message of at least 10 characters so our team can assist you.';
    }
    return errs;
  }

  function handleBlur(field: keyof FieldErrors) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors(computeErrors({ fullName, email, subject, message }));
  }

  function clearFieldError(field: keyof FieldErrors) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const allTouched = { fullName: true, email: true, subject: true, message: true };
    setTouched(allTouched);
    const errors = computeErrors({ fullName, email, subject, message });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      if (errors.fullName) nameRef.current?.focus();
      else if (errors.email) emailRef.current?.focus();
      else if (errors.subject) subjectRef.current?.focus();
      else if (errors.message) messageRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitPublicInquiry({
        inquiryType: 'CONTACT',
        fullName: fullName.trim(),
        email: email.trim(),
        industry,
        subject: subject.trim(),
        message: message.trim(),
        workflowGoals: `[Subject: ${subject.trim()}]\n\n${message.trim()}`,
        sourcePage: '/contact',
        website: websiteHoneypot,
      });
      setReceipt({
        id: res.id,
        createdAt: res.createdAt,
        message: res.message,
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your message right now. Please try again shortly.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const showError = (field: keyof FieldErrors) => Boolean(touched[field] && fieldErrors[field]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
      <header className="max-w-3xl">
        <Badge tone="neutral">CONTACT &amp; SUPPORT</Badge>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Contact the LeadPilot Team
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A1A1] sm:text-base">
          Reach out for workspace setup assistance, Google OAuth or AI provider configuration questions, data deletion requests, or enterprise deployment inquiries. Submissions save directly to our database support queue.
        </p>
      </header>

      <div className="mt-12 grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7">
          <Card
            title="Send a Support or Product Inquiry"
            subtitle="All required fields are marked with *. Inquiries are recorded in PostgreSQL for review."
          >
            {receipt ? (
              <div className="space-y-5" role="status" aria-live="polite">
                <SuccessBanner
                  message={
                    receipt.message ??
                    'Inquiry recorded in the LeadPilot support database. Our team will review and respond via email.'
                  }
                />
                <div className="rounded-xl border border-[#292929] bg-[#111111] p-4 text-xs text-[#A1A1A1] space-y-1.5">
                  <p className="flex items-center gap-2 font-semibold text-white">
                    <CheckCircle2 className="h-4 w-4 text-white" aria-hidden="true" /> Submission Confirmed
                  </p>
                  <p>
                    Reference ID: <code className="font-mono text-white">{receipt.id}</code>
                  </p>
                  <p>
                    Recorded At: <span className="text-white">{new Date(receipt.createdAt).toLocaleString()}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setReceipt(null);
                      setSubject('');
                      setMessage('');
                      setTouched({});
                      setFieldErrors({});
                    }}
                  >
                    Send Another Inquiry
                  </Button>
                  <Link
                    to="/login"
                    className="inline-flex items-center rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#E5E5E5] transition"
                  >
                    Workspace Sign In
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5" aria-labelledby="contact-form-heading">
                <h2 id="contact-form-heading" className="sr-only">
                  Contact and Support Inquiry Form
                </h2>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-white/40 bg-[#111111] px-4 py-3 text-xs text-white"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Honeypot anti-spam trap hidden from users and assistive tech */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="c-website">Company Website</label>
                  <input
                    id="c-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={websiteHoneypot}
                    onChange={(e) => setWebsiteHoneypot(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="c-name" className="block text-xs font-medium text-[#D4D4D4] mb-1.5">
                    Full Name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={nameRef}
                    id="c-name"
                    name="fullName"
                    type="text"
                    required
                    maxLength={200}
                    autoComplete="name"
                    enterKeyHint="next"
                    aria-invalid={showError('fullName') ? 'true' : 'false'}
                    aria-describedby={showError('fullName') ? 'c-name-error' : undefined}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearFieldError('fullName');
                    }}
                    onBlur={() => handleBlur('fullName')}
                    className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-3 text-base sm:text-sm text-white min-h-[48px] placeholder:text-[#737373]"
                    placeholder="Jordan Alvarez"
                  />
                  {showError('fullName') && (
                    <p id="c-name-error" className="mt-1.5 flex items-center gap-1.5 text-xs text-white">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Error: {fieldErrors.fullName}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="c-email" className="block text-xs font-medium text-[#D4D4D4] mb-1.5">
                    Work Email <span aria-hidden="true">*</span>
                  </label>
                  <p id="c-email-hint" className="mb-1.5 text-[11px] text-[#737373]">
                    Format: name@company.com
                  </p>
                  <input
                    ref={emailRef}
                    id="c-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    required
                    maxLength={255}
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    aria-invalid={showError('email') ? 'true' : 'false'}
                    aria-describedby={showError('email') ? 'c-email-hint c-email-error' : 'c-email-hint'}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    onBlur={() => handleBlur('email')}
                    className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-3 text-base sm:text-sm text-white min-h-[48px] placeholder:text-[#737373]"
                    placeholder="jordan@company.com"
                  />
                  {showError('email') && (
                    <p id="c-email-error" className="mt-1.5 flex items-center gap-1.5 text-xs text-white">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Error: {fieldErrors.email}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="c-ind" className="block text-xs font-medium text-[#D4D4D4] mb-1.5">
                    Industry / Organization Type
                  </label>
                  <select
                    id="c-ind"
                    name="industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-3 text-base sm:text-sm text-white min-h-[48px]"
                  >
                    <option>Real Estate (Buyers / Sellers / Commercial)</option>
                    <option>Consulting &amp; Professional Services</option>
                    <option>Marketing &amp; Creative Agency</option>
                    <option>Healthcare / Home Services</option>
                    <option>Other / Privacy &amp; Compliance Request</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="c-subject" className="block text-xs font-medium text-[#D4D4D4] mb-1.5">
                    Subject <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={subjectRef}
                    id="c-subject"
                    name="subject"
                    type="text"
                    required
                    maxLength={200}
                    enterKeyHint="next"
                    aria-invalid={showError('subject') ? 'true' : 'false'}
                    aria-describedby={showError('subject') ? 'c-subject-error' : undefined}
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      clearFieldError('subject');
                    }}
                    onBlur={() => handleBlur('subject')}
                    className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-3 text-base sm:text-sm text-white min-h-[48px] placeholder:text-[#737373]"
                    placeholder="Workspace onboarding, Gmail OAuth setup, or privacy inquiry"
                  />
                  {showError('subject') && (
                    <p id="c-subject-error" className="mt-1.5 flex items-center gap-1.5 text-xs text-white">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Error: {fieldErrors.subject}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="c-message" className="block text-xs font-medium text-[#D4D4D4] mb-1.5">
                    Message <span aria-hidden="true">*</span>
                  </label>
                  <p id="c-message-hint" className="mb-1.5 text-[11px] text-[#737373]">
                    Share how we can help (minimum 10 characters). Avoid sharing passwords or secret API tokens.
                  </p>
                  <textarea
                    ref={messageRef}
                    id="c-message"
                    name="message"
                    rows={5}
                    required
                    maxLength={4000}
                    aria-invalid={showError('message') ? 'true' : 'false'}
                    aria-describedby={showError('message') ? 'c-message-hint c-message-error' : 'c-message-hint'}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      clearFieldError('message');
                    }}
                    onBlur={() => handleBlur('message')}
                    className="w-full rounded-xl border border-[#2A2A2A] bg-black px-3.5 py-3 text-base sm:text-sm text-white placeholder:text-[#737373]"
                    placeholder="Describe your team workflow, integration question, or support request..."
                  />
                  {showError('message') && (
                    <p id="c-message-error" className="mt-1.5 flex items-center gap-1.5 text-xs text-white">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Error: {fieldErrors.message}</span>
                    </p>
                  )}
                </div>

                <p className="text-[11px] leading-relaxed text-[#737373]">
                  By submitting this form, you acknowledge that LeadPilot will store your inquiry details solely to review and respond to your message in accordance with our{' '}
                  <Link to="/privacy-policy" className="text-white underline underline-offset-4 hover:text-[#D4D4D4]">
                    Privacy Policy
                  </Link>{' '}
                  and{' '}
                  <Link to="/terms" className="text-white underline underline-offset-4 hover:text-[#D4D4D4]">
                    Terms and Conditions
                  </Link>
                  .
                </p>

                <Button type="submit" disabled={submitting} className="w-full sm:w-auto min-h-[48px]">
                  {submitting ? 'Submitting Inquiry...' : 'Submit Inquiry'}
                </Button>
              </form>
            )}
          </Card>
        </div>

        <aside className="lg:col-span-5 space-y-6">
          <Card title="Direct Support Channels" subtitle="Official contact placeholders prior to domain email confirmation">
            <div className="space-y-4 text-xs text-[#A1A1A1]">
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-white">Support &amp; Privacy Email</p>
                  <p className="mt-0.5 font-mono text-[#D4D4D4]">[SUPPORT_EMAIL_PLACEHOLDER]</p>
                  <p className="mt-1 text-[11px] text-[#737373]">
                    Replace with your custom domain support mailbox once DNS is connected.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-white">Operator &amp; Address</p>
                  <p className="mt-0.5 text-[#D4D4D4]">[YOUR_COMPANY_OR_LEGAL_ENTITY_NAME]</p>
                  <p className="mt-0.5 text-[#737373]">[YOUR_REGISTERED_BUSINESS_ADDRESS]</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-4 w-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-white">Data Governance &amp; Security</p>
                  <p className="mt-0.5 leading-relaxed">
                    Every contact submission is validated server-side, rate-limited against automated abuse, and stored in our PostgreSQL database.
                  </p>
                </div>
              </div>
            </div>
          </Card>

          <Card title="Support FAQ" subtitle="Common onboarding & account answers">
            <div className="space-y-3 text-xs">
              <details className="rounded-xl border border-[#292929] bg-[#111111] p-3.5">
                <summary className="cursor-pointer font-semibold text-white">
                  How do I connect or disconnect Gmail OAuth?
                </summary>
                <p className="mt-2 leading-relaxed text-[#A1A1A1]">
                  Sign in as an Organization Owner or Admin, open Integrations in the workspace sidebar, connect Google OAuth 2.0, or click Disconnect Gmail at any time to revoke workspace access.
                </p>
              </details>
              <details className="rounded-xl border border-[#292929] bg-[#111111] p-3.5">
                <summary className="cursor-pointer font-semibold text-white">
                  How do I request workspace or inquiry deletion?
                </summary>
                <p className="mt-2 leading-relaxed text-[#A1A1A1]">
                  Submit a message using this Contact form with the subject "Data Deletion Request" from your registered work email, or reach out via our support address placeholder above.
                </p>
              </details>
              <details className="rounded-xl border border-[#292929] bg-[#111111] p-3.5">
                <summary className="cursor-pointer font-semibold text-white">
                  Can I evaluate LeadPilot before paying?
                </summary>
                <p className="mt-2 leading-relaxed text-[#A1A1A1]">
                  Yes. LeadPilot currently collects zero online subscription fees on this site. You can register an organization workspace cleanly on{' '}
                  <Link to="/signup" className="text-white underline underline-offset-4">
                    /signup
                  </Link>
                  .
                </p>
              </details>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
