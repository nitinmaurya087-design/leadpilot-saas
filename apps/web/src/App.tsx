import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './lib/auth';
import { PublicLayout } from './components/PublicLayout';
import { AppShell } from './components/AppShell';
import { SeoHead } from './components/SeoHead';
import { LoadingState } from './components/ui';
import { CatalogPage, HomePage } from './pages/public/PublicPages';
import { PrivacyPolicyPage } from './pages/public/PrivacyPolicyPage';
import { TermsPage } from './pages/public/TermsPage';
import { ContactPage } from './pages/public/ContactPage';
import { ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from './pages/public/AuthPages';
import { DashboardPage } from './pages/app/DashboardPage';
import { DiscoveryPage, LeadDetailPage, LeadsPage } from './pages/app/LeadsPages';
import { ApprovalsPage, CallingPage, EmailStudioPage, InboxPage } from './pages/app/ApprovalsAndCommsPages';
import { CampaignsPage, PipelinesPage, TasksCalendarPage, WorkflowsPage } from './pages/app/PipelineCampaignWorkflowPages';
import {
  AdminConsolePage,
  AgentsPage,
  AnalyticsPage,
  BillingPage,
  IndustryConfigPage,
  IntegrationsPage,
  NotificationsPage,
  SettingsPage,
  TeamPage,
} from './pages/app/OperationsAndAdminPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="p-10"><LoadingState label="Restoring session..." /></div>;
  if (!session) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <>
      <SeoHead />
      <Routes>
      {/* Public Marketing Website (All 23 pages) */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/product" element={<CatalogPage pageKey="product" />} />
        <Route path="/features" element={<CatalogPage pageKey="features" />} />
        <Route path="/solutions" element={<CatalogPage pageKey="solutions" />} />
        <Route path="/industries" element={<CatalogPage pageKey="industries" />} />
        <Route path="/real-estate" element={<CatalogPage pageKey="real-estate" />} />
        <Route path="/ai-agents" element={<CatalogPage pageKey="ai-agents" />} />
        <Route path="/lead-generation" element={<CatalogPage pageKey="lead-generation" />} />
        <Route path="/crm" element={<CatalogPage pageKey="crm" />} />
        <Route path="/sales-automation" element={<CatalogPage pageKey="sales-automation" />} />
        <Route path="/security" element={<CatalogPage pageKey="security" />} />
        <Route path="/integrations" element={<CatalogPage pageKey="integrations" />} />
        <Route path="/pricing" element={<CatalogPage pageKey="pricing" />} />
        <Route path="/about" element={<CatalogPage pageKey="about" />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/book-demo" element={<CatalogPage pageKey="book-demo" />} />
        <Route path="/help" element={<CatalogPage pageKey="help" />} />
        <Route path="/docs" element={<CatalogPage pageKey="docs" />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/cookies" element={<CatalogPage pageKey="cookies" />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Protected Multi-Tenant SaaS Application */}
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="discovery" element={<DiscoveryPage />} />
        <Route path="leads" element={<LeadsPage />} />
        <Route path="leads/:id" element={<LeadDetailPage />} />
        <Route path="buyers" element={<LeadsPage defaultCategory="BUYER" />} />
        <Route path="sellers" element={<LeadsPage defaultCategory="SELLER" />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="email-studio" element={<EmailStudioPage />} />
        <Route path="inbox" element={<InboxPage />} />
        <Route path="calls" element={<CallingPage />} />
        <Route path="pipelines" element={<PipelinesPage />} />
        <Route path="campaigns" element={<CampaignsPage />} />
        <Route path="workflows" element={<WorkflowsPage />} />
        <Route path="agents" element={<AgentsPage />} />
        <Route path="tasks" element={<TasksCalendarPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="industry-config" element={<IndustryConfigPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="integrations" element={<IntegrationsPage />} />
        <Route path="billing" element={<BillingPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="admin" element={<AdminConsolePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
