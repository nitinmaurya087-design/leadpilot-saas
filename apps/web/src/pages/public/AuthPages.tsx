import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card } from '../../components/ui';

const DEMO_ACCOUNTS = [
  {
    label: 'Maya Lin — Org Owner (Northstar Realty + Apex)',
    email: 'owner@northstar-demo.example',
    role: 'ORG_OWNER / SUPER_ADMIN',
    note: 'Full access: approve outbound actions, switch workspaces, admin kill switch.',
  },
  {
    label: 'Liam Carter — Sales Agent (Northstar Realty)',
    email: 'agent@northstar-demo.example',
    role: 'SALES_AGENT',
    note: 'Can manage leads and draft outreach; cannot approve or dispatch.',
  },
  {
    label: 'Noah Patel — Read-Only Analyst (Northstar Realty)',
    email: 'viewer@northstar-demo.example',
    role: 'READ_ONLY',
    note: 'Read-only compliance check: blocked from approving or editing.',
  },
  {
    label: 'Alex Rivera — Owner (Apex Advisory B2B Only)',
    email: 'alex@apex-demo.example',
    role: 'ORG_OWNER (Tenant B)',
    note: 'Multi-industry proof & tenant isolation test: cannot see Northstar leads.',
  },
];

export function LoginPage() {
  const { login, notify } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('owner@northstar-demo.example');
  const [password, setPassword] = useState('DemoPass123!');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      notify('Signed in to LeadPilot Local Demo workspace', 'success');
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  async function quickDemoLogin(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('DemoPass123!');
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, 'DemoPass123!');
      notify(`Signed in as ${demoEmail}`, 'success');
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-8">
      <div className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight text-white">Sign In to LeadPilot</h1>
        <p className="mt-1.5 text-sm text-[#A1A1A1]">Authenticated workspace session with role-based permissions.</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-2 items-start">
        <Card
          title="Workspace Sign In"
          subtitle="Enter your credentials or choose a local demo role."
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-xl border border-white/40 bg-[#111111] px-3.5 py-2.5 text-xs text-white">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">
                Email address *
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">
                Password *
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 pr-11 text-sm text-white min-h-[44px]"
                />
                <button
                  type="button"
                  aria-pressed={showPw}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#A1A1A1] hover:text-white"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <Link to="/forgot-password" className="text-xs text-[#A1A1A1] hover:text-white underline underline-offset-4">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>

            <p className="text-xs text-[#A1A1A1] text-center">
              Need a new organization?{' '}
              <Link to="/signup" className="text-white underline underline-offset-4 hover:text-[#A1A1A1] font-medium">
                Create Organization &amp; Workspace
              </Link>
            </p>
          </form>
        </Card>

        <Card
          title="Local Demo Accounts (Instant Test Sign-In)"
          subtitle="Clearly marked synthetic workspaces. Password: DemoPass123!"
          actions={<Badge tone="warning">DEMO MODE</Badge>}
        >
          <div className="space-y-3">
            {DEMO_ACCOUNTS.map((acc) => (
              <div
                key={acc.email}
                className="rounded-xl border border-[#292929] bg-[#111111] p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">{acc.label}</span>
                    <Badge tone="neutral">{acc.role}</Badge>
                  </div>
                  <p className="text-xs text-[#A1A1A1] mt-1">{acc.note}</p>
                  <p className="text-[11px] font-mono text-white/80 mt-0.5">{acc.email}</p>
                </div>
                <Button size="sm" variant="secondary" disabled={submitting} onClick={() => quickDemoLogin(acc.email)}>
                  Use Account
                </Button>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-[#A1A1A1]">
            <ShieldCheck className="h-4 w-4 text-white shrink-0" aria-hidden="true" />
            <span>Try signing in as Noah Patel (Read-Only) or Alex Rivera (Tenant B) to verify RBAC &amp; tenant isolation live.</span>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function SignupPage() {
  const { signup, notify } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [industryCode, setIndustryCode] = useState('real-estate');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signup({ fullName, email, password, organizationName, industryCode });
      notify('Organization and workspace created!', 'success');
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-white">Create Your LeadPilot Organization</h1>
        <p className="mt-1.5 text-sm text-[#A1A1A1]">Creates an isolated multi-tenant organization, primary workspace, and industry configuration.</p>
      </div>
      <Card
        title="Organization Onboarding"
        subtitle="Configure your primary industry vertical."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-xl border border-white/40 bg-[#111111] px-3.5 py-2.5 text-xs text-white">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="su-name" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Full Name *</label>
            <input id="su-name" required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]" />
          </div>
          <div>
            <label htmlFor="su-org" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Organization Name *</label>
            <input id="su-org" required placeholder="e.g. Summit Realty Advisors" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]" />
          </div>
          <div>
            <label htmlFor="su-ind" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Primary Industry Vertical *</label>
            <select id="su-ind" value={industryCode} onChange={(e) => setIndustryCode(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]">
              <option value="real-estate">Real Estate (Buyers, Sellers, Investors, Commercial)</option>
              <option value="b2b-consulting">Consulting &amp; Professional Services</option>
              <option value="marketing-agency">Marketing Agency</option>
              <option value="healthcare">Healthcare Services</option>
              <option value="home-services">Home Services</option>
            </select>
          </div>
          <div>
            <label htmlFor="su-email" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Work Email *</label>
            <input id="su-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]" />
          </div>
          <div>
            <label htmlFor="su-pw" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">Password * (min 8 chars)</label>
            <input id="su-pw" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]" />
            <p id="pw-hint" className="text-[11px] text-[#A1A1A1] mt-1">At least 8 characters. Hashed with scrypt locally.</p>
          </div>
          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Creating Workspace...' : 'Create Organization & Launch'}
          </Button>
          <p className="text-xs text-[#A1A1A1] text-center">
            Already have an account?{' '}
            <Link to="/login" className="text-white underline underline-offset-4">Sign In</Link>
          </p>
        </form>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { api, notify } = useAuth();
  const [email, setEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email.trim());
      setStatusMsg(res.message);
      notify('Reset instructions processed.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-white">Reset Your Password</h1>
        <p className="mt-1.5 text-sm text-[#A1A1A1]">
          Enter your LeadPilot email address to receive a single-use password reset link valid for 20 minutes.
        </p>
      </div>
      <Card title="Password Recovery" subtitle="Transactional SMTP delivery with SHA-256 hashed single-use tokens.">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-xl border border-white/40 bg-[#111111] px-3.5 py-2.5 text-xs text-white">
              {error}
            </div>
          )}
          {statusMsg && (
            <div role="status" className="rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-3 text-xs text-white flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-white shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}
          <div>
            <label htmlFor="fp-email" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">
              Registered Email Address *
            </label>
            <input
              id="fp-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]"
            />
          </div>
          <Button type="submit" disabled={submitting} className="w-full">
            <Mail className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
          </Button>
          <p className="text-xs text-[#A1A1A1] text-center">
            Remembered your password?{' '}
            <Link to="/login" className="text-white underline underline-offset-4">Back to Sign In</Link>
          </p>
        </form>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const { api, notify } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token.trim()) {
      setError('Missing password reset token. Open the link from your email or request a new reset.');
      return;
    }
    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.resetPassword(token.trim(), newPassword);
      setSuccessMsg(res.message);
      notify('Password updated! Redirecting to login...', 'success');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-white">Choose a New Password</h1>
        <p className="mt-1.5 text-sm text-[#A1A1A1]">
          Updating your password invalidates all previous refresh sessions across devices.
        </p>
      </div>
      <Card title="Complete Password Reset" subtitle="Minimum 8 characters with letters and numbers.">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-xl border border-white/40 bg-[#111111] px-3.5 py-2.5 text-xs text-white">
              {error}
            </div>
          )}
          {successMsg && (
            <div role="status" className="rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-3 text-xs text-white flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-white shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}
          <div>
            <label htmlFor="rp-new" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">
              New Password *
            </label>
            <div className="relative">
              <input
                id="rp-new"
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 pr-11 text-sm text-white min-h-[44px]"
              />
              <button
                type="button"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#A1A1A1] hover:text-white"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="rp-confirm" className="block text-xs font-medium text-[#A1A1A1] mb-1.5">
              Confirm New Password *
            </label>
            <input
              id="rp-confirm"
              type={showPw ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-[#292929] bg-black px-3.5 py-2.5 text-sm text-white min-h-[44px]"
            />
          </div>
          <Button type="submit" disabled={submitting || Boolean(successMsg)} className="w-full">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Updating Password...' : 'Update Password'}
          </Button>
          <p className="text-xs text-[#A1A1A1] text-center">
            <Link to="/forgot-password" className="text-white underline underline-offset-4">Request a new reset link</Link>
          </p>
        </form>
      </Card>
    </div>
  );
}
