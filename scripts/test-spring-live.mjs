import assert from 'node:assert/strict';
import { LeadPilotApiClient } from '../packages/api-client/dist/index.js';

const baseUrl = process.env.API_BASE_URL || process.argv[2] || 'http://localhost:8080/api/v1';
let token = null;

const client = new LeadPilotApiClient({
  baseUrl,
  getToken: () => token,
});

async function main() {
  const health = await client.health();
  assert.equal(health.status, 'UP');
  assert.equal(health.mode, 'spring-boot');
  assert.equal(health.database, 'postgresql');
  assert.equal(health.allowExternalOutbound, false);

  const session = await client.login('owner@northstar-demo.example', 'DemoPass123!');
  token = session.accessToken;
  assert.ok(token);
  assert.equal(session.activeWorkspace.industryCode, 'real-estate');
  assert.ok(session.workspaces.length >= 2);

  const refreshed = await client.refreshSession(session.refreshToken);
  assert.ok(refreshed.accessToken);
  token = refreshed.accessToken;

  const me = await client.me();
  assert.equal(me.user.email, 'owner@northstar-demo.example');

  const analytics = await client.getAnalytics();
  assert.ok(analytics.leads.total >= 6);
  assert.ok(analytics.sales.totalPipelineValue > 0);

  const buyers = await client.listLeads({ category: 'BUYER' });
  const sellers = await client.listLeads({ category: 'SELLER' });
  assert.ok(buyers.items.length >= 1);
  assert.ok(sellers.items.length >= 1);

  const createdLead = await client.createLead({
    fullName: 'PostgreSQL Integration Buyer',
    email: `pg-buyer-${Date.now()}@demo.example`,
    phone: '+1-512-555-0155',
    category: 'BUYER',
    buyerProfile: {
      preferredLocation: 'Westlake Hills, Austin',
      propertyType: 'Single Family',
      maxBudget: 1100000,
      financingStatus: 'PRE_APPROVED',
    },
  });
  assert.ok(createdLead.id);

  const note = await client.addLeadNote(createdLead.id, 'Persisted to PostgreSQL 16');
  assert.equal(note.description, 'Persisted to PostgreSQL 16');

  const aiStatus = await client.getAiStatus();
  assert.equal(aiStatus.reachable, true);

  const draft = await client.generateAiEmailDraft({
    leadId: createdLead.id,
    channel: 'EMAIL',
    tone: 'PROFESSIONAL',
    goal: 'schedule showing',
  });
  assert.equal(draft.isSimulated, false);
  assert.ok(draft.provider.startsWith('Ollama:'));

  const rewritten = await client.rewriteAiDraft({
    channel: 'EMAIL',
    mode: 'IMPROVE',
    subject: draft.subject,
    content: draft.body,
    goal: 'schedule showing',
  });
  assert.equal(rewritten.isSimulated, false);
  assert.ok(rewritten.body.length > 10);

  const waDraft = await client.generateAiEmailDraft({
    leadId: createdLead.id,
    channel: 'WHATSAPP',
    tone: 'FRIENDLY',
    goal: 'confirm weekend tour availability',
  });
  assert.equal(waDraft.isSimulated, false);
  assert.ok(waDraft.body.length > 5);

  const specialistRun = await client.runAgent('SALES_ASSISTANT_AGENT', createdLead.id, 'Recommend next follow-up step for this buyer');
  assert.equal(specialistRun.status, 'COMPLETED');
  assert.equal(specialistRun.isSimulated, false);

  const insights = await client.generateLeadInsights(createdLead.id);
  assert.ok(insights.summary);
  assert.equal(insights.isSimulated, false);

  const approval = await client.createApprovalDraft({
    leadId: createdLead.id,
    channel: 'EMAIL',
    actionType: 'EMAIL_SEND',
    recipientAddress: createdLead.email,
    subject: draft.subject,
    content: draft.body,
  });
  const approved = await client.decideApproval(approval.id, 'APPROVE', 'Approved in PostgreSQL E2E');
  assert.equal(approved.status, 'APPROVED');

  let blocked428 = false;
  try {
    await client.executeApproval(approval.id, `pg-e2e-${Date.now()}`);
  } catch (err) {
    blocked428 = err?.status === 428;
  }
  assert.equal(blocked428, true, 'Unconfigured email provider must block send with 428 instead of simulating');

  const smtpOauthCfg = await client.getIntegrationOAuthConfig('smtp');
  assert.ok(Array.isArray(smtpOauthCfg.requiredEnvVars));

  const pubInq = await client.submitPublicInquiry({
    inquiryType: 'BOOK_DEMO',
    fullName: 'Live E2E Prospect',
    email: `prospect-${Date.now()}@example.com`,
    industry: 'Real Estate',
    workflowGoals: 'Verify PostgreSQL public inquiry persistence',
  });
  assert.equal(pubInq.status, 'RECEIVED');

  const pipes = await client.listPipelines();
  assert.ok(pipes.pipelines.length >= 1);
  assert.ok(pipes.deals.length >= 1);

  const camps = await client.listCampaigns();
  assert.ok(camps.items.length >= 1);

  const wf = await client.listWorkflows();
  assert.ok(wf.items.length >= 1);

  const tm = await client.listTasksAndMeetings();
  assert.ok(tm.tasks.length >= 1);
  assert.ok(tm.meetings.length >= 1);

  const convs = await client.listConversations();
  assert.ok(convs.items.length >= 1);

  const calls = await client.listCalls();
  assert.ok(calls.items.length >= 1);

  const team = await client.listTeam();
  assert.ok(team.members.length >= 3);

  const billing = await client.getBilling();
  assert.equal(billing.billingAdapter, 'PostgreSQL Plan Entitlements');

  const admin = await client.getAdminOverview();
  assert.ok(admin.auditLogs.length >= 1);

  // Operational extensions persisted to PostgreSQL 16
  const patched = await client.updateLead(createdLead.id, {
    stage: 'QUALIFIED',
    assignedAgentName: 'Marcus Vance',
    tags: ['pg-live', 'westlake'],
    customFields: { preApprovalAmount: '1400000' },
  });
  assert.equal(patched.assignedAgentName, 'Marcus Vance');
  assert.ok(patched.tags.includes('pg-live'));

  const searchRes = await client.globalSearch('PostgreSQL Integration');
  assert.ok(searchRes.leads.length >= 1);

  const tpl = await client.createTemplate({
    name: `Luxury Tour Template ${Date.now()}`,
    channel: 'EMAIL',
    leadCategory: 'BUYER',
    subjectTemplate: 'Curated Austin Showings',
    bodyTemplate: 'Hello {{fullName}}, private tour times available.',
  });
  assert.ok(tpl.id);
  const tpls = await client.listTemplates();
  assert.ok(tpls.items.length >= 1);

  const failedExec = await client.executeWorkflow(wf.items[0].id, true);
  assert.equal(failedExec.status, 'FAILED');
  const recoveredExec = await client.retryWorkflowExecution(failedExec.id);
  assert.equal(recoveredExec.status, 'COMPLETED');
  const execLogs = await client.listWorkflowExecutions(wf.items[0].id);
  assert.ok(execLogs.items.length >= 1);

  const updatedPrefs = await client.updateNotificationPreferences({ approvalAlerts: true, digestFrequency: 'DAILY' });
  assert.equal(updatedPrefs.digestFrequency, 'DAILY');

  const oauthCfg = await client.getIntegrationOAuthConfig('gmail_oauth');
  assert.equal(oauthCfg.configured, false);
  const toggled = await client.toggleIntegration('gmail_oauth');
  assert.equal(toggled.isExternalLive, false);

  await client.deleteLead(createdLead.id);

  console.log('LIVE SPRING BOOT + POSTGRESQL + OLLAMA + MOBILE/WEB API E2E PASSED (ALL 32 CHECKS OK)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
