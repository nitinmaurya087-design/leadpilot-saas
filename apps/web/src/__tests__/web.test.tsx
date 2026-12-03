import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../lib/auth';
import { AppRoutes } from '../App';

const PUBLIC_ROUTES = [
  { path: '/', heading: /Find Better Leads/i },
  { path: '/product', heading: /One Client Acquisition Operating System/i },
  { path: '/features', heading: /Complete Acquisition, Outreach & CRM Feature Set/i },
  { path: '/solutions', heading: /Built for Relationship-Driven Revenue Teams/i },
  { path: '/industries', heading: /Configurable Vertical Schemas/i },
  { path: '/real-estate', heading: /Real Estate Buyers, Sellers/i },
  { path: '/ai-agents', heading: /Modular, Auditable AI Agent System/i },
  { path: '/lead-generation', heading: /Lawful Lead Discovery/i },
  { path: '/crm', heading: /Modern Dark CRM/i },
  { path: '/sales-automation', heading: /Automation With Mandatory Human Checkpoints/i },
  { path: '/security', heading: /Enterprise Tenant Isolation/i },
  { path: '/integrations', heading: /Honest Integration Status/i },
  { path: '/pricing', heading: /Workspace Access & Configurable Quota Tiers/i },
  { path: '/about', heading: /Human-First AI/i },
  { path: '/contact', heading: /Contact the LeadPilot Team/i },
  { path: '/book-demo', heading: /Schedule a Guided LeadPilot Walkthrough/i },
  { path: '/help', heading: /Guides, Role Permissions/i },
  { path: '/docs', heading: /LeadPilot Architecture & API Documentation/i },
  { path: '/privacy-policy', heading: /LeadPilot Privacy Policy/i },
  { path: '/privacy', heading: /LeadPilot Privacy Policy/i },
  { path: '/terms', heading: /Terms and Conditions/i },
  { path: '/cookies', heading: /Essential Session Storage/i },
  { path: '/login', heading: /Sign In to LeadPilot/i },
  { path: '/signup', heading: /Create Your LeadPilot Organization/i },
  { path: '/forgot-password', heading: /Reset Your Password/i },
  { path: '/reset-password', heading: /Reset Your Password|Choose a New Password/i },
];

function renderAt(route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('LeadPilot Web Public Routes, Interactive Controls & Auth Guard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders all 23 public marketing & auth routes without broken pages', () => {
    for (const r of PUBLIC_ROUTES) {
      const { unmount } = renderAt(r.path);
      expect(screen.getByRole('heading', { level: 1, name: r.heading })).toBeInTheDocument();
      unmount();
    }
  });

  it('switches interactive dashboard preview tabs on homepage', () => {
    renderAt('/');
    const buyersTab = screen.getByRole('tab', { name: /Buyer Pipeline/i });
    fireEvent.click(buyersTab);
    expect(screen.getByText(/Sophia Bennett \(Demo Buyer\)/i)).toBeInTheDocument();
    const sellersTab = screen.getByRole('tab', { name: /Seller Profiles/i });
    fireEvent.click(sellersTab);
    expect(screen.getByText(/Arthur Pendelton/i)).toBeInTheDocument();
  });

  it('renders realistic monochrome ambassador portrait and interactive 11-step product demo player', () => {
    renderAt('/');
    expect(screen.getByAltText(/LeadPilot Executive Advisor in monochrome studio lighting/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /See LeadPilot in Action/i })).toBeInTheDocument();
    expect(screen.getByText(/Discover how LeadPilot helps you find, qualify, manage and convert potential clients/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Play interactive product demonstration/i }));
    expect(screen.getByText(/Creates an account\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /09/i }));
    expect(screen.getByText(/Approves communication\./i)).toBeInTheDocument();
    expect(screen.getByText(/^LEADPILOT MOBILE$/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Your Business\. Your Leads\. Everywhere\./i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Explore LeadPilot Mobile/i })).toBeInTheDocument();
  });

  it('submits book-demo form and persists inquiry via public API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 'inq-1', inquiryType: 'BOOK_DEMO', status: 'RECEIVED', createdAt: new Date().toISOString() }), { status: 201 })
    );
    renderAt('/book-demo');
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Jordan Taylor' } });
    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'jordan@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Request/i }));
    await waitFor(() => {
      expect(screen.getByText(/Request saved to LeadPilot database/i)).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated /app visits to /login', () => {
    renderAt('/app');
    expect(screen.getByRole('heading', { name: /Sign In to LeadPilot/i })).toBeInTheDocument();
  });

  it('performs real login flow and renders Dashboard + Approval Center with mocked API', async () => {
    const fakeSession = {
      accessToken: 'jwt-test-token',
      refreshToken: 'refresh-test',
      expiresInSeconds: 3600,
      demoMode: true,
      user: {
        id: 'u1',
        email: 'owner@northstar-demo.example',
        fullName: 'Maya Lin',
        title: 'Owner',
        avatarInitials: 'ML',
        emailVerified: true,
        twoFactorEnabled: false,
        isSuperAdmin: true,
        city: 'New York',
        country: 'United States',
        onboardingCompleted: true,
        createdAt: new Date().toISOString(),
      },
      activeWorkspace: {
        id: 'ws1',
        organizationId: 'org1',
        organizationName: 'Northstar Realty Group',
        name: 'Northstar Realty Demo',
        slug: 'northstar-demo',
        industryCode: 'real-estate',
        industryName: 'Real Estate',
        timezone: 'America/New_York',
        locale: 'en-US',
        currency: 'USD',
        role: 'ORG_OWNER',
        permissions: ['LEADS_READ', 'LEADS_WRITE', 'APPROVALS_READ', 'APPROVALS_DECIDE', 'OUTBOUND_EXECUTE'],
        isDemo: true,
        planCode: 'PROFESSIONAL',
        emergencyKillSwitch: false,
      },
      workspaces: [],
    };
    fakeSession.workspaces = [fakeSession.activeWorkspace as never];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/login') || url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(fakeSession), { status: 200 });
      }
      if (url.endsWith('/analytics')) {
        return new Response(
          JSON.stringify({
            executionModeBreakdown: {
              demoLeads: 6, liveLeads: 0, demoSimulatedEmails: 1, liveSentEmails: 0, demoSimulatedCalls: 1, liveCompletedCalls: 0,
            },
            leads: { total: 6, qualified: 4, buyers: 3, sellers: 1, investorsAndOthers: 2, avgScore: 84, avgCompleteness: 90, suppressedCount: 1 },
            approvals: { pending: 2, approved: 1, rejected: 0, invalidated: 0, completed: 0, failed: 0 },
            sales: { totalPipelineValue: 156750, weightedForecastValue: 118000, openDeals: 3, wonDeals: 0, meetingsScheduled: 1 },
            ai: { totalAgentRuns: 1, activeProvider: 'LocalMockAIProvider' },
            bySource: [{ source: 'DEMO_SYNTHETIC', count: 5 }],
            byStage: [{ stage: 'QUALIFIED', count: 2 }],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/approvals')) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    renderAt('/login');
    const useAccountButtons = screen.getAllByRole('button', { name: /Use Account/i });
    fireEvent.click(useAccountButtons[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Northstar Realty Demo/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/LOCAL DEMO MODE — EXTERNAL SEND DISABLED/i)).toBeInTheDocument();
  });

  it('collects first-time user profile onboarding details when onboardingCompleted is false and greets saved name', async () => {
    const onboardingSession = {
      accessToken: 'jwt-onboard-123',
      refreshToken: 'refresh-onboard',
      expiresInSeconds: 3600,
      demoMode: true,
      user: {
        id: 'u-new',
        email: 'jordan@vancerealty.example',
        fullName: 'Jordan Vance',
        title: 'Organization Owner',
        avatarInitials: 'JV',
        emailVerified: true,
        twoFactorEnabled: false,
        isSuperAdmin: false,
        onboardingCompleted: false,
        createdAt: new Date().toISOString(),
      },
      activeWorkspace: {
        id: 'ws-new',
        organizationId: 'org-new',
        organizationName: 'Vance Realty Group',
        name: 'Vance Realty Group Workspace',
        slug: 'vance-realty',
        industryCode: 'real-estate',
        industryName: 'Real Estate',
        timezone: 'America/Chicago',
        locale: 'en-US',
        currency: 'USD',
        role: 'ORG_OWNER',
        permissions: ['LEADS_READ', 'LEADS_WRITE'],
        isDemo: true,
        planCode: 'FREE_DEMO',
        emergencyKillSwitch: false,
      },
      workspaces: [],
    };
    onboardingSession.workspaces = [onboardingSession.activeWorkspace as never];
    localStorage.setItem('leadpilot_access_token', 'jwt-onboard-123');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(onboardingSession), { status: 200 });
      }
      if (url.endsWith('/auth/profile') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            ...onboardingSession.user,
            ...body,
            onboardingCompleted: true,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/analytics')) {
        return new Response(
          JSON.stringify({
            executionModeBreakdown: {
              demoLeads: 0, liveLeads: 0, demoSimulatedEmails: 0, liveSentEmails: 0, demoSimulatedCalls: 0, liveCompletedCalls: 0,
            },
            leads: { total: 0, qualified: 0, buyers: 0, sellers: 0, investorsAndOthers: 0, avgScore: 0, avgCompleteness: 0, suppressedCount: 0 },
            approvals: { pending: 0, approved: 0, rejected: 0, invalidated: 0, completed: 0, failed: 0 },
            sales: { totalPipelineValue: 0, weightedForecastValue: 0, openDeals: 0, wonDeals: 0, meetingsScheduled: 0 },
            ai: { totalAgentRuns: 0, activeProvider: 'LocalMockAIProvider' },
            bySource: [],
            byStage: [],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ items: [], tasks: [] }), { status: 200 });
    });

    renderAt('/app');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Complete Your LeadPilot Profile/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/e\.g\., Austin/i), { target: { value: 'Austin' } });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\., United States/i), { target: { value: 'United States' } });
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue to Dashboard/i }));

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Complete Your LeadPilot Profile/i })).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Hi, Jordan/i)).toBeInTheDocument();
  });

  it('submits forgot-password and reset-password forms against real auth API', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/forgot-password')) {
        return new Response(JSON.stringify({ accepted: true, simulated: false, message: 'Password reset instructions sent.' }), { status: 200 });
      }
      if (url.endsWith('/auth/reset-password')) {
        return new Response(JSON.stringify({ reset: true, message: 'Password updated cleanly.' }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    });

    const fp = renderAt('/forgot-password');
    fireEvent.change(screen.getByLabelText(/Registered Email Address/i), { target: { value: 'broker@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Link/i }));
    await waitFor(() => {
      expect(screen.getByText(/Password reset instructions sent\./i)).toBeInTheDocument();
    });
    fp.unmount();

    renderAt('/reset-password?token=valid-reset-tok-123');
    fireEvent.change(screen.getByLabelText(/^New Password/i), { target: { value: 'StrongPass99!' } });
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), { target: { value: 'StrongPass99!' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));
    await waitFor(() => {
      expect(screen.getByText(/Password updated cleanly\./i)).toBeInTheDocument();
    });
  });

  it('displays Gmail OAuth callback status and Connect/Disconnect controls cleanly', async () => {
    const prodSession = {
      accessToken: 'jwt-prod-token',
      refreshToken: 'refresh-prod',
      expiresInSeconds: 3600,
      demoMode: false,
      user: {
        id: 'u-prod', email: 'owner@example.com', fullName: 'Owner User', title: 'Owner',
        avatarInitials: 'OU', emailVerified: true, twoFactorEnabled: false, isSuperAdmin: false,
        onboardingCompleted: true, createdAt: new Date().toISOString(),
      },
      activeWorkspace: {
        id: 'ws-prod', organizationId: 'org-prod', organizationName: 'Apex Brokerage',
        name: 'Apex Workspace', slug: 'apex', industryCode: 'real-estate', industryName: 'Real Estate',
        timezone: 'UTC', locale: 'en-US', currency: 'USD', role: 'ORG_OWNER',
        permissions: ['INTEGRATIONS_MANAGE'], isDemo: false, planCode: 'STARTER', emergencyKillSwitch: false,
      },
      workspaces: [],
    };
    prodSession.workspaces = [prodSession.activeWorkspace as never];
    localStorage.setItem('leadpilot_access_token', 'jwt-prod-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(prodSession), { status: 200 });
      }
      if (url.endsWith('/integrations')) {
        return new Response(JSON.stringify({
          items: [{
            id: 'g1', providerCode: 'gmail_oauth', displayName: 'Gmail API (OAuth 2.0)',
            category: 'EMAIL', status: 'CONNECTED', isExternalLive: true,
            adapterClass: 'GmailOAuthTransport', healthMessage: 'Connected Google account: owner@gmail.com',
            requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
          }],
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [], tasks: [] }), { status: 200 });
    });

    renderAt('/app/integrations?provider=gmail_oauth&status=connected&email=owner%40gmail.com');
    await waitFor(() => {
      expect(screen.getAllByText(/Gmail OAuth connected cleanly \(owner@gmail\.com\)\./i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('button', { name: /Disconnect Gmail/i })).toBeInTheDocument();
      expect(screen.getByText(/PRODUCTION MODE — APPROVAL GATE ENFORCED/i)).toBeInTheDocument();
    });
  });

  it('validates and submits the dedicated /contact support form to /api/v1/public/inquiries', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 'contact-inq-42',
          inquiryType: 'CONTACT',
          status: 'RECEIVED',
          createdAt: '2026-12-03T10:30:00Z',
          message: 'Your inquiry has been saved. We will respond via your contact email once reviewed.',
        }),
        { status: 201 }
      )
    );

    renderAt('/contact');
    fireEvent.click(screen.getByRole('button', { name: /Submit Inquiry/i }));
    expect(screen.getByText(/Please enter your full name/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Elena Gomez' } });
    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'elena@gomezrealty.com' } });
    fireEvent.change(screen.getByLabelText(/Subject/i), { target: { value: 'Gmail OAuth Setup' } });
    fireEvent.change(screen.getByLabelText(/Message/i), { target: { value: 'Need help configuring OAuth callback for our brokerage workspace.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Inquiry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Submission Confirmed/i)).toBeInTheDocument();
      expect(screen.getByText('contact-inq-42')).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('sets canonical URL, index meta on legal/public pages, and noindex on auth routes', async () => {
    const p1 = renderAt('/privacy-policy');
    await waitFor(() => {
      expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
        'https://leadpilot-web-lemon.vercel.app/privacy-policy'
      );
      expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
    });
    p1.unmount();

    const p2 = renderAt('/forgot-password');
    await waitFor(() => {
      expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
    });
    p2.unmount();
  });
});
