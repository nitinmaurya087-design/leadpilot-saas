import assert from 'node:assert/strict';
import { LeadPilotApiClient } from '../packages/api-client/dist/index.js';

const baseUrl = (process.env.API_BASE_URL || process.argv[2] || 'https://leadpilot-backend-o1j0.onrender.com/api/v1').replace(/\/+$/, '');
const webOrigin = process.env.WEB_ORIGIN || 'https://leadpilot-web-lemon.vercel.app';

async function main() {
  const results = [];
  const record = (name, detail) => {
    console.log(`[PASS] ${name}: ${detail}`);
    results.push({ name, detail });
  };

  // 1. Health & AI availability check
  let tokenA = null;
  const clientA = new LeadPilotApiClient({ baseUrl, getToken: () => tokenA });
  const health = await clientA.health();
  assert.equal(health.status, 'UP');
  assert.equal(health.database, 'postgresql');
  assert.equal(health.allowExternalOutbound, false);
  record('Health', `status=${health.status}, db=${health.database}, demoMode=${health.demoMode}, ollamaAvailable=${health.ollamaAvailable}`);

  // 2. Unauthenticated access rejection (Phase 6 #12 & Security)
  for (const protectedPath of ['/leads', '/admin/overview', '/agents/runs']) {
    const res = await fetch(`${baseUrl}${protectedPath}`);
    assert.equal(res.status, 401, `Expected 401 on unauthenticated ${protectedPath}, got ${res.status}`);
  }
  record('Auth Guard', 'Unauthenticated /leads, /admin/overview, /agents/runs returned 401');

  // 3. CORS Preflight for Vercel Origin
  const corsRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: webOrigin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type,Authorization',
    },
  });
  assert.equal(corsRes.status, 200);
  assert.equal(corsRes.headers.get('access-control-allow-origin'), webOrigin);
  record('CORS Preflight', `Allowed origin ${webOrigin} cleanly`);

  // 4. Register new account + create Workspace A
  const stamp = Date.now();
  const emailA = `qa-user-a-${stamp}@leadpilot-qa.example`;
  const passwordA = `QaPass!${stamp}`;
  const signupA = await clientA.signup({
    fullName: 'QA Production Owner A',
    email: emailA,
    password: passwordA,
    organizationName: `QA Realty Org ${stamp}`,
    industryCode: 'real-estate',
  });
  assert.ok(signupA.accessToken);
  assert.ok(signupA.refreshToken);
  tokenA = signupA.accessToken;
  record('Signup + Workspace', `org=${signupA.activeWorkspace.organizationName}, ws=${signupA.activeWorkspace.id}`);

  // 5. Refresh Token Rotation & Replay Protection
  const refreshed = await clientA.refreshSession(signupA.refreshToken);
  assert.ok(refreshed.accessToken);
  assert.ok(refreshed.refreshToken && refreshed.refreshToken !== signupA.refreshToken);
  let oldRefreshRejected = false;
  try {
    await clientA.refreshSession(signupA.refreshToken);
  } catch (err) {
    oldRefreshRejected = err?.status === 401;
  }
  assert.equal(oldRefreshRejected, true, 'Reused refresh token must return 401');
  tokenA = refreshed.accessToken;
  record('JWT Refresh Rotation', 'Rotated refresh token & rejected replay with 401');

  // 6. Profile update & persistence
  const updatedProfile = await clientA.updateProfile({
    fullName: 'QA Production Owner A',
    title: 'Managing Broker',
    city: 'Austin',
    country: 'USA',
    onboardingCompleted: true,
  });
  assert.equal(updatedProfile.title, 'Managing Broker');
  record('Profile Onboarding', `Saved title=${updatedProfile.title}`);

  // 7. Create, View, Edit, and Add Note to Lead in Neon PostgreSQL
  const lead = await clientA.createLead({
    fullName: 'Elena Vance QA Buyer',
    email: `elena-${stamp}@leadpilot-qa.example`,
    phone: '+1-512-555-0199',
    category: 'BUYER',
    consentStatus: 'GRANTED',
    consentSource: 'Production QA Form',
    buyerProfile: {
      preferredLocation: 'Westlake Hills, Austin',
      propertyType: 'Single Family Home',
      maxBudget: 1350000,
      financingStatus: 'PRE_APPROVED',
    },
  });
  assert.ok(lead.id);
  const patchedLead = await clientA.updateLead(lead.id, {
    stage: 'QUALIFIED',
    tags: ['qa-live', 'westlake'],
  });
  assert.equal(patchedLead.stage, 'QUALIFIED');
  const note = await clientA.addLeadNote(lead.id, 'Verified pre-approval in Neon QA test');
  assert.equal(note.description, 'Verified pre-approval in Neon QA test');
  record('Leads CRUD + Neon Persistence', `Created, edited stage=${patchedLead.stage}, added note on lead=${lead.id}`);

  // 8. Real Ollama Cloud AI Inference + Persistence
  const aiStatus = await clientA.getAiStatus();
  assert.equal(aiStatus.enabled, true);
  assert.equal(aiStatus.reachable, true);

  let draftSubject = `Tour availability for ${lead.fullName}`;
  let draftBody = `Hi ${lead.fullName.split(' ')[0]}, let us know your preferred time for a private tour in Westlake Hills.`;
  let aiPassed = false;
  let aiFailureReason = null;

  try {
    const insights = await clientA.generateLeadInsights(lead.id);
    assert.equal(insights.isSimulated, false);
    assert.ok(String(insights.provider).startsWith('Ollama:'));
    assert.ok(insights.summary && String(insights.summary).length > 10);

    const reloadedAfterInsights = await clientA.getLead(lead.id);
    assert.ok(reloadedAfterInsights.lead.aiSummary && reloadedAfterInsights.lead.aiSummary.length > 10, 'AI summary must persist in PostgreSQL');

    const draft = await clientA.generateAiEmailDraft({
      leadId: lead.id,
      channel: 'EMAIL',
      tone: 'PROFESSIONAL',
      goal: 'schedule private tour',
    });
    assert.equal(draft.isSimulated, false);
    assert.ok(String(draft.provider).startsWith('Ollama:'));
    assert.ok(draft.subject && draft.body);
    draftSubject = draft.subject;
    draftBody = draft.body;

    const runs = await clientA.listAgentRuns();
    assert.ok(runs.items.length >= 2);
    aiPassed = true;
    record('Real AI Inference + DB Persistence', `provider=${draft.provider}, tokens=${draft.tokensUsed ?? 'n/a'}, runs=${runs.items.length}`);
  } catch (err) {
    aiFailureReason = err?.message ?? String(err);
    console.log(`[FAIL] Real AI Inference + DB Persistence: ${aiFailureReason} (installedModels=${aiStatus.installedModels.slice(0, 5).join(',')}...)`);
  }

  // 9. Human Approval Gate Workflow
  const approval = await clientA.createApprovalDraft({
    leadId: lead.id,
    channel: 'EMAIL',
    actionType: 'EMAIL_SEND',
    recipientAddress: lead.email,
    subject: draftSubject,
    content: draftBody,
  });
  assert.equal(approval.status, 'PENDING');
  const editedApproval = await clientA.editApprovalPayload(approval.id, {
    subject: `${draftSubject} (Reviewed)`,
    content: draftBody,
  });
  assert.equal(editedApproval.payloadVersion, 2);
  const decided = await clientA.decideApproval(approval.id, 'APPROVE', 'Approved in QA');
  assert.equal(decided.status, 'APPROVED');

  let blocked428 = false;
  try {
    await clientA.executeApproval(approval.id, `qa-exec-${stamp}`);
  } catch (err) {
    blocked428 = err?.status === 428;
  }
  assert.equal(blocked428, true, 'Missing SMTP credentials must block outbound execution with 428');
  record('Approval Workflow + Fail-Closed 428', `Edited v2 -> APPROVED -> blocked execution cleanly with HTTP 428`);

  // 10. Dashboard Analytics
  const analytics = await clientA.getAnalytics();
  assert.ok(analytics.leads.total >= 1);
  assert.ok((analytics.approvals.approved + analytics.approvals.failed + analytics.approvals.pending + analytics.approvals.completed) >= 1);
  record('Dashboard Analytics', `leads=${analytics.leads.total}, approvalsApproved=${analytics.approvals.approved}, approvalsFailed=${analytics.approvals.failed}, aiRuns=${analytics.ai.totalAgentRuns}`);

  // 11. Cross-Tenant Isolation Check (Org B cannot access Org A resources)
  let tokenB = null;
  const clientB = new LeadPilotApiClient({ baseUrl, getToken: () => tokenB });
  const signupB = await clientB.signup({
    fullName: 'QA Tenant B User',
    email: `qa-user-b-${stamp}@leadpilot-qa.example`,
    password: `QaPassB!${stamp}`,
    organizationName: `QA Tenant B ${stamp}`,
    industryCode: 'real-estate',
  });
  tokenB = signupB.accessToken;

  let isolatedLeadBlocked = false;
  try {
    await clientB.getLead(lead.id);
  } catch (err) {
    isolatedLeadBlocked = err?.status === 403 || err?.status === 404;
  }
  assert.equal(isolatedLeadBlocked, true, 'Cross-tenant lead read must fail');

  let isolatedApprovalBlocked = false;
  try {
    await clientB.decideApproval(approval.id, 'APPROVE', 'Cross-tenant attempt');
  } catch (err) {
    isolatedApprovalBlocked = err?.status === 403 || err?.status === 404;
  }
  assert.equal(isolatedApprovalBlocked, true, 'Cross-tenant approval decide must fail');
  record('Multi-Tenant Isolation', 'Tenant B blocked from Tenant A lead & approval');

  // 12. Logout, Refresh Token Revocation & Re-Login Persistence Verification
  await clientA.logout();
  let revokedRefreshRejected = false;
  try {
    await clientA.refreshSession(refreshed.refreshToken);
  } catch (err) {
    revokedRefreshRejected = err?.status === 401;
  }
  assert.equal(revokedRefreshRejected, true, 'Logout must revoke refresh tokens');

  const reloginA = await clientA.login(emailA, passwordA);
  tokenA = reloginA.accessToken;
  const persistedLead = await clientA.getLead(lead.id);
  assert.equal(persistedLead.lead.fullName, 'Elena Vance QA Buyer');
  if (aiPassed) {
    assert.ok(persistedLead.lead.aiSummary);
  }
  record('Logout + Re-Login Persistence', `Refresh revoked on logout; re-login confirmed Neon lead persisted (aiPassed=${aiPassed})`);

  if (!aiPassed) {
    console.log(`\nLIVE NON-AI CHECKS PASSED (${results.length}); REAL AI FAILED: ${aiFailureReason}`);
    process.exit(2);
  }
  console.log(`\nALL ${results.length} LIVE PRODUCTION QA CHECKS PASSED`);
}

main().catch((err) => {
  console.error('PRODUCTION_QA_FAILED:', err);
  process.exit(1);
});
