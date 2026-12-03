import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';
import { LeadPilotApiClient } from '@leadpilot/api-client';

const MOBILE_ROOT = path.resolve(import.meta.dirname, '../..');
const MOBILE_APP_DIR = path.join(MOBILE_ROOT, 'app');

const REQUIRED_SCREEN_FILES = [
  'index.tsx',
  'onboarding.tsx',
  'login.tsx',
  'signup.tsx',
  'forgot-password.tsx',
  'workspaces.tsx',
  '(tabs)/_layout.tsx',
  '(tabs)/index.tsx',
  '(tabs)/leads.tsx',
  '(tabs)/pipeline.tsx',
  '(tabs)/ai.tsx',
  '(tabs)/tasks.tsx',
  '(tabs)/inbox.tsx',
  '(tabs)/more.tsx',
  '(tabs)/approvals.tsx',
  'profile-onboarding.tsx',
  'lead/[id].tsx',
  'buyers.tsx',
  'sellers.tsx',
  'discovery.tsx',
  'qualification.tsx',
  'campaigns.tsx',
  'campaign/[id].tsx',
  'approval/[id].tsx',
  'thread/[id].tsx',
  'email-draft.tsx',
  'calls.tsx',
  'call/[id].tsx',
  'deal/[id].tsx',
  'properties.tsx',
  'workflows.tsx',
  'agents.tsx',
  'analytics.tsx',
  'integrations.tsx',
  'billing.tsx',
  'admin.tsx',
  'tasks.tsx',
  'calendar.tsx',
  'meetings.tsx',
  'notifications.tsx',
  'team.tsx',
  'profile.tsx',
  'settings.tsx',
];

describe('LeadPilot Expo Mobile App Structure & Safety Checks', () => {
  it('contains all required Expo Router native screens without WebView wrappers', () => {
    for (const rel of REQUIRED_SCREEN_FILES) {
      const fullPath = path.join(MOBILE_APP_DIR, rel);
      assert.ok(fs.existsSync(fullPath), `Missing mobile screen: ${rel}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.equal(content.includes('react-native-webview'), false, `WebView wrapper prohibited in ${rel}`);
    }
  });

  it('notification listener never auto-approves or auto-sends', () => {
    const layoutContent = fs.readFileSync(path.join(MOBILE_APP_DIR, '_layout.tsx'), 'utf8');
    assert.equal(layoutContent.includes('decideApproval'), false);
    assert.equal(layoutContent.includes('executeApproval'), false);
  });

  it('enforces high-contrast monochrome UI tokens with zero invisible primary button text', () => {
    const appJson = fs.readFileSync(path.join(MOBILE_ROOT, 'app.json'), 'utf8');
    assert.equal(appJson.includes('#060A14'), false);
    assert.equal(appJson.includes('#000000'), true);

    const uiTsx = fs.readFileSync(path.join(MOBILE_ROOT, 'src/ui.tsx'), 'utf8');
    assert.equal(uiTsx.includes("const fg = isLightSurface ? '#000000' : '#FFFFFF';"), true);
    for (const deprecatedHex of ['#A5B4FC', '#FCD34D', '#6EE7B7', '#FCA5A5', '#67E8F9']) {
      assert.equal(uiTsx.includes(deprecatedHex), false, `Unexpected legacy accent color ${deprecatedHex}`);
    }
  });

  it('resolves LAN IP instead of loopback localhost when running on a physical device via Expo Go', async () => {
    const apiConfigPath = path.join(MOBILE_ROOT, 'src/apiConfig.ts');
    const { pickMobileApiBaseUrl } = (await import(apiConfigPath)) as {
      pickMobileApiBaseUrl: (opts: {
        overrideUrl?: string | null;
        configuredEnvUrl?: string | null;
        expoHostCandidates: Array<string | null | undefined>;
        platformOs: string;
        isDev?: boolean;
      }) => string;
    };
    const resolvedFromHostUri = pickMobileApiBaseUrl({
      configuredEnvUrl: 'http://localhost:8080/api/v1',
      expoHostCandidates: ['10.16.192.161:8081'],
      platformOs: 'ios',
      isDev: true,
    });
    assert.equal(resolvedFromHostUri, 'http://10.16.192.161:8080/api/v1');

    const resolvedAndroidDevice = pickMobileApiBaseUrl({
      configuredEnvUrl: undefined,
      expoHostCandidates: ['exp://10.16.192.161:8081/--/login'],
      platformOs: 'android',
      isDev: true,
    });
    assert.equal(resolvedAndroidDevice, 'http://10.16.192.161:8080/api/v1');

    const resolvedProd = pickMobileApiBaseUrl({
      configuredEnvUrl: 'https://leadpilot-backend-o1j0.onrender.com/api/v1',
      expoHostCandidates: ['10.16.192.161:8081'],
      platformOs: 'ios',
      isDev: false,
    });
    assert.equal(resolvedProd, 'https://leadpilot-backend-o1j0.onrender.com/api/v1');

    const resolvedStandaloneFallback = pickMobileApiBaseUrl({
      configuredEnvUrl: undefined,
      expoHostCandidates: [],
      platformOs: 'android',
      isDev: false,
    });
    assert.equal(resolvedStandaloneFallback, 'https://leadpilot-backend-o1j0.onrender.com/api/v1');
  });
});

describe('LeadPilot Mobile API Contract & End-to-End Workflows', () => {
  let server: http.Server;
  let baseUrl = '';
  let token: string | null = null;
  let client: LeadPilotApiClient;

  before(async () => {
    const dbModPath = path.resolve(MOBILE_ROOT, '../../services/local-api/src/db.ts');
    const serverModPath = path.resolve(MOBILE_ROOT, '../../services/local-api/src/server.ts');
    const { createDatabase } = await import(dbModPath);
    const { createLeadPilotServer } = await import(serverModPath);
    const db = createDatabase(':memory:');
    server = createLeadPilotServer(db);
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
    client = new LeadPilotApiClient({
      baseUrl,
      getToken: () => token,
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('authenticates mobile owner account and reads dashboard analytics, buyers, sellers, and team', async () => {
    const session = await client.login('owner@northstar-demo.example', 'DemoPass123!');
    token = session.accessToken;
    assert.equal(session.activeWorkspace.industryCode, 'real-estate');

    const analytics = await client.getAnalytics();
    assert.ok(analytics.leads.total >= 1);

    const buyers = await client.listLeads({ category: 'BUYER' });
    assert.ok(buyers.items.length >= 1);

    const sellers = await client.listLeads({ category: 'SELLER' });
    assert.ok(sellers.items.length >= 1);

    const team = await client.listTeam();
    assert.ok(team.members.length >= 1);
  });

  it('supports lead creation, note addition, AI draft queueing, approval & simulated execution', async () => {
    const createdLead = await client.createLead({
      fullName: 'Mobile Verification Buyer',
      email: 'mobile-buyer@demo.example',
      phone: '+1-512-555-0188',
      category: 'BUYER',
      sourceAttribution: 'Mobile Test',
    });
    assert.ok(createdLead.id);

    const note = await client.addLeadNote(createdLead.id, 'Qualified via mobile detail screen');
    assert.equal(note.description, 'Qualified via mobile detail screen');

    const detail = await client.getLead(createdLead.id);
    assert.ok(detail.activities.some((a) => a.type === 'NOTE' && a.description === 'Qualified via mobile detail screen'));

    const aiDraft = await client.generateAiEmailDraft({
      leadId: createdLead.id,
      tone: 'PROFESSIONAL',
      goal: 'schedule consultation',
    });
    assert.equal(aiDraft.isSimulated, true);

    const approval = await client.createApprovalDraft({
      leadId: createdLead.id,
      channel: 'EMAIL',
      actionType: 'EMAIL_SEND',
      recipientAddress: 'mobile-buyer@demo.example',
      subject: aiDraft.subject,
      content: aiDraft.body,
    });
    assert.equal(approval.status, 'PENDING');

    const edited = await client.editApprovalPayload(approval.id, {
      subject: `${aiDraft.subject} (Edited on Mobile)`,
      content: aiDraft.body,
    });
    assert.equal(edited.payloadVersion, 2);

    const approved = await client.decideApproval(approval.id, 'APPROVE', 'Approved from mobile');
    assert.equal(approved.status, 'APPROVED');

    const executed = await client.executeApproval(approval.id, `mobile-test-${Date.now()}`);
    assert.equal(executed.status, 'COMPLETED');
    assert.equal(executed.executionMode, 'DEMO');
  });

  it('supports inbox threads, campaigns, tasks/meetings, calls, notifications & workspace switch', async () => {
    const inbox = await client.listConversations();
    assert.ok(inbox.items.length >= 1);

    const campaigns = await client.listCampaigns();
    assert.ok(campaigns.items.length >= 1);

    const task = await client.createTask({
      title: 'Follow up with buyer from iOS app',
      description: 'Confirm lender pre-approval letter',
      priority: 'HIGH',
      dueAt: new Date(Date.now() + 86400000).toISOString(),
    });
    const completed = await client.toggleTask(task.id, 'COMPLETED');
    assert.equal(completed.status, 'COMPLETED');

    const calls = await client.listCalls();
    assert.ok(calls.items.length >= 1);

    const notifications = await client.listNotifications();
    assert.ok(notifications.items.length >= 1);
    const readNotif = await client.markNotificationRead(notifications.items[0].id);
    assert.equal(readNotif.read, true);

    const wf = await client.listWorkflows();
    assert.ok(wf.items.length >= 1);

    const agentRun = await client.runAgent('LEAD_QUALIFICATION_AGENT', undefined, 'Mobile parity verification');
    assert.equal(agentRun.status, 'COMPLETED');

    const integrations = await client.listIntegrations();
    assert.ok(integrations.items.length >= 1);

    const billing = await client.getBilling();
    assert.equal(billing.billingAdapter, 'LocalNoChargeBillingAdapter');
  });
});
