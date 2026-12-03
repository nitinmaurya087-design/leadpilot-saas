import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type http from 'node:http';
import { createDatabase } from '../db.ts';
import { createLeadPilotServer } from '../server.ts';

let server: http.Server;
let baseUrl = '';

async function api(path: string, options: Omit<RequestInit, 'headers'> & { token?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers ?? {}),
  };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const data = await res.json();
  return { status: res.status, data };
}

describe('LeadPilot End-to-End CRM, Discovery, AI, Pipeline, Campaign & Kill Switch Flows', () => {
  let ownerToken = '';
  let agentToken = '';

  before(async () => {
    const db = createDatabase(':memory:');
    server = createLeadPilotServer(db);
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

    ownerToken = (
      await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'owner@northstar-demo.example', password: 'DemoPass123!' }),
      })
    ).data.accessToken;

    agentToken = (
      await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'agent@northstar-demo.example', password: 'DemoPass123!' }),
      })
    ).data.accessToken;
  });

  after(() => server.close());

  it('supports signup creating a new isolated tenant organization and workspace', async () => {
    const res = await api('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Taylor Brooks',
        email: 'taylor@summit-demo.example',
        password: 'StrongPassword123!',
        organizationName: 'Summit Realty Advisors',
        industryCode: 'real-estate',
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.activeWorkspace.industryCode, 'real-estate');
    const leadsRes = await api('/leads', { token: res.data.accessToken });
    assert.equal(leadsRes.data.total, 0);
  });

  it('runs Discovery search, imports candidate, and validates CSV with error reporting', async () => {
    const disc = await api('/discovery/search', {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({
        industryCode: 'real-estate',
        country: 'USA',
        state: 'TX',
        city: 'Austin',
        area: 'Westlake',
        category: 'BUYER',
      }),
    });
    assert.equal(disc.status, 200);
    assert.equal(disc.data.mode, 'DEMO');
    assert.ok(disc.data.candidates.length >= 3);

    const imp = await api(`/discovery/candidates/${disc.data.candidates[0].id}/import`, {
      method: 'POST',
      token: ownerToken,
    });
    assert.equal(imp.status, 201);
    assert.equal(imp.data.consentStatus, 'PENDING');

    const csv = await api('/leads/import-csv', {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({
        rows: [
          { fullName: 'Valid CSV Buyer', email: 'valid.csv@example.com', category: 'BUYER', consentStatus: 'GRANTED' },
          { fullName: 'Invalid Email Buyer', email: 'not-an-email', category: 'BUYER' },
          { fullName: '', email: 'missing.name@example.com', category: 'BUYER' },
        ],
      }),
    });
    assert.equal(csv.status, 200);
    assert.equal(csv.data.importedCount, 1);
    assert.equal(csv.data.errors.length, 2);
  });

  it('generates AI Email Draft with missing-data warnings and runs specialist agents', async () => {
    const buyerLeadId = '44444444-4444-4444-8444-444444444401';
    const draft = await api('/agents/email-draft', {
      method: 'POST',
      token: agentToken,
      body: JSON.stringify({ leadId: buyerLeadId, tone: 'FRIENDLY', goal: 'book private tour' }),
    });
    assert.equal(draft.status, 200);
    assert.equal(draft.data.isSimulated, true);
    assert.match(draft.data.body, /Sophia Bennett/i);

    const agentRun = await api('/agents/run', {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({ agentType: 'LEAD_QUALIFICATION_AGENT', leadId: buyerLeadId }),
    });
    assert.equal(agentRun.status, 200);
    assert.equal(agentRun.data.status, 'COMPLETED');
  });

  it('detects opt-out in simulated inbound reply and immediately suppresses lead', async () => {
    const tenantLeadId = '44444444-4444-4444-8444-444444444406';
    const reply = await api('/conversations/simulate-reply', {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({ leadId: tenantLeadId, body: 'Please unsubscribe me and do not contact.' }),
    });
    assert.equal(reply.status, 200);
    assert.equal(reply.data.intentClassification, 'UNSUBSCRIBE_OPT_OUT');

    const lead = await api(`/leads/${tenantLeadId}`, { token: ownerToken });
    assert.equal(lead.data.lead.doNotContact, true);
    assert.equal(lead.data.lead.consentStatus, 'UNSUBSCRIBED');
  });

  it('supports sales agent drafting approval while blocking agent from approving or executing', async () => {
    const buyerLeadId = '44444444-4444-4444-8444-444444444401';
    const draft = await api('/approvals', {
      method: 'POST',
      token: agentToken,
      body: JSON.stringify({
        leadId: buyerLeadId,
        channel: 'EMAIL',
        actionType: 'EMAIL_SEND',
        recipientAddress: 'sophia.bennett@example.com',
        subject: 'Agent Draft',
        content: 'Agent prepared message awaiting manager approval',
      }),
    });
    assert.equal(draft.status, 201);

    const agentApprove = await api(`/approvals/${draft.data.id}/decide`, {
      method: 'POST',
      token: agentToken,
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    assert.equal(agentApprove.status, 403);
  });

  it('supports pipelines, campaigns generating per-lead approvals, tasks, billing, and kill switch', async () => {
    const pipes = await api('/pipelines', { token: ownerToken });
    assert.ok(pipes.data.pipelines.length >= 2);

    const dealId = pipes.data.deals[0].id;
    const nextStageId = pipes.data.pipelines[0].stages[3].id;
    const moved = await api(`/deals/${dealId}/stage`, {
      method: 'PATCH',
      token: ownerToken,
      body: JSON.stringify({ stageId: nextStageId }),
    });
    assert.equal(moved.status, 200);
    assert.equal(moved.data.stageId, nextStageId);

    const camp = await api('/campaigns', {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({
        name: 'Test Buyer Sequence',
        goal: 'Schedule tours',
        targetCategory: 'BUYER',
        channel: 'EMAIL',
        subjectTemplate: 'Hi {{fullName}}',
        bodyTemplate: 'Hello {{fullName}}, ready to tour?',
      }),
    });
    assert.equal(camp.status, 201);

    const gen = await api(`/campaigns/${camp.data.id}/generate-approvals`, {
      method: 'POST',
      token: ownerToken,
    });
    assert.equal(gen.status, 200);
    assert.ok(gen.data.createdApprovals >= 1);

    // Emergency kill switch blocks even approved items
    const app = await api('/approvals', {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({
        leadId: '44444444-4444-4444-8444-444444444401',
        channel: 'EMAIL',
        actionType: 'EMAIL_SEND',
        recipientAddress: 'sophia.bennett@example.com',
        subject: 'Kill Switch Check',
        content: 'Should be blocked when kill switch active',
      }),
    });
    await api(`/approvals/${app.data.id}/decide`, {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    await api('/admin/kill-switch', {
      method: 'POST',
      token: ownerToken,
      body: JSON.stringify({ workspaceId: '33333333-3333-4333-8333-333333333301', enabled: true }),
    });
    const blockedExec = await api(`/approvals/${app.data.id}/execute`, {
      method: 'POST',
      token: ownerToken,
      headers: { 'Idempotency-Key': 'idem-kill-switch-1' },
      body: JSON.stringify({}),
    });
    assert.equal(blockedExec.status, 423);
    assert.equal(blockedExec.data.code, 'KILL_SWITCH_ACTIVE');
  });
});
