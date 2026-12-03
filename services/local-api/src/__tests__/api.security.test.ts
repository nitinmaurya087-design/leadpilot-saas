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

describe('LeadPilot Critical Security, Tenant Isolation & Approval Gate Tests', () => {
  let northstarOwnerToken = '';
  let northstarViewerToken = '';
  let apexOwnerToken = '';

  before(async () => {
    const db = createDatabase(':memory:');
    server = createLeadPilotServer(db);
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

    const ownerLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'owner@northstar-demo.example', password: 'DemoPass123!' }),
    });
    northstarOwnerToken = ownerLogin.data.accessToken;

    const viewerLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'viewer@northstar-demo.example', password: 'DemoPass123!' }),
    });
    northstarViewerToken = viewerLogin.data.accessToken;

    const apexLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alex@apex-demo.example', password: 'DemoPass123!' }),
    });
    apexOwnerToken = apexLogin.data.accessToken;
  });

  after(() => {
    server.close();
  });

  it('0. Health endpoint reports UP with external outbound disabled', async () => {
    const res = await api('/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'UP');
    assert.equal(res.data.demoMode, true);
    assert.equal(res.data.allowExternalOutbound, false);
  });

  it('1. Tenant A cannot access Tenant B leads or switch into unauthorized workspace', async () => {
    // Apex Advisory owner tries to fetch Northstar Realty lead directly
    const northstarLeadId = '44444444-4444-4444-8444-444444444401';
    const res = await api(`/leads/${northstarLeadId}`, { token: apexOwnerToken });
    assert.equal(res.status, 404);

    // Apex Advisory owner tries to switch into Northstar workspace
    const sw = await api('/auth/switch-workspace', {
      method: 'POST',
      token: apexOwnerToken,
      body: JSON.stringify({ workspaceId: '33333333-3333-4333-8333-333333333301' }),
    });
    assert.equal(sw.status, 403);
  });

  it('2. Read-only users cannot approve communications', async () => {
    const pendingAppId = '88888888-8888-4888-8888-888888888801';
    const res = await api(`/approvals/${pendingAppId}/decide`, {
      method: 'POST',
      token: northstarViewerToken,
      body: JSON.stringify({ decision: 'APPROVE', comment: 'Viewer attempt' }),
    });
    assert.equal(res.status, 403);
  });

  it('3. Draft (PENDING) messages cannot be executed without explicit human approval', async () => {
    const pendingAppId = '88888888-8888-4888-8888-888888888801';
    const res = await api(`/approvals/${pendingAppId}/execute`, {
      method: 'POST',
      token: northstarOwnerToken,
      headers: { 'Idempotency-Key': 'idem-unapproved-1' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 409);
    assert.equal(res.data.code, 'NOT_APPROVED');
  });

  it('4 & 5. Editing an approved message content or recipient invalidates approval and blocks execution', async () => {
    const create = await api('/approvals', {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({
        leadId: '44444444-4444-4444-8444-444444444401',
        channel: 'EMAIL',
        actionType: 'EMAIL_SEND',
        recipientAddress: 'sophia.bennett@example.com',
        subject: 'Initial Subject',
        content: 'Initial approved body',
      }),
    });
    assert.equal(create.status, 201);
    const appId = create.data.id;

    const approve = await api(`/approvals/${appId}/decide`, {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    assert.equal(approve.data.status, 'APPROVED');

    // Edit content -> INVALIDATED
    const editContent = await api(`/approvals/${appId}`, {
      method: 'PATCH',
      token: northstarOwnerToken,
      body: JSON.stringify({ content: 'Tampered body text' }),
    });
    assert.equal(editContent.data.status, 'INVALIDATED');

    // Execution blocked
    const exec1 = await api(`/approvals/${appId}/execute`, {
      method: 'POST',
      token: northstarOwnerToken,
      headers: { 'Idempotency-Key': 'idem-invalidated-1' },
      body: JSON.stringify({}),
    });
    assert.equal(exec1.status, 409);

    // Re-approve, then edit recipient -> INVALIDATED
    await api(`/approvals/${appId}/decide`, {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    const editRecipient = await api(`/approvals/${appId}`, {
      method: 'PATCH',
      token: northstarOwnerToken,
      body: JSON.stringify({ recipientAddress: 'other.recipient@example.com' }),
    });
    assert.equal(editRecipient.data.status, 'INVALIDATED');
  });

  it('6. Unsubscribed leads cannot be contacted', async () => {
    const unsubLeadId = '44444444-4444-4444-8444-444444444404';
    const draft = await api('/approvals', {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({
        leadId: unsubLeadId,
        channel: 'EMAIL',
        actionType: 'EMAIL_SEND',
        recipientAddress: 'daniel.brooks@example.com',
        subject: 'Attempt to suppressed lead',
        content: 'Should be blocked at execution',
      }),
    });
    await api(`/approvals/${draft.data.id}/decide`, {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    const exec = await api(`/approvals/${draft.data.id}/execute`, {
      method: 'POST',
      token: northstarOwnerToken,
      headers: { 'Idempotency-Key': 'idem-suppressed-1' },
      body: JSON.stringify({}),
    });
    assert.equal(exec.status, 403);
    assert.equal(exec.data.code, 'SUPPRESSED_RECIPIENT');
  });

  it('7, 8 & 11. Duplicate approvals cannot trigger duplicate execution, mock email stays DEMO/SIMULATED, and analytics separates DEMO vs LIVE', async () => {
    const preApprovedId = '88888888-8888-4888-8888-888888888803';
    const firstExec = await api(`/approvals/${preApprovedId}/execute`, {
      method: 'POST',
      token: northstarOwnerToken,
      headers: { 'Idempotency-Key': 'idem-dup-test-1' },
      body: JSON.stringify({}),
    });
    assert.equal(firstExec.status, 200);
    assert.equal(firstExec.data.status, 'COMPLETED');
    assert.equal(firstExec.data.executionMode, 'DEMO');
    assert.match(firstExec.data.providerResult, /SIMULATED/);

    // Duplicate attempt blocked
    const secondExec = await api(`/approvals/${preApprovedId}/execute`, {
      method: 'POST',
      token: northstarOwnerToken,
      headers: { 'Idempotency-Key': 'idem-dup-test-2' },
      body: JSON.stringify({}),
    });
    assert.equal(secondExec.status, 409);
    assert.equal(secondExec.data.code, 'DUPLICATE_EXECUTION');

    // Analytics separates DEMO vs LIVE
    const analytics = await api('/analytics', { token: northstarOwnerToken });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.executionModeBreakdown.liveSentEmails, 0);
    assert.ok(analytics.data.executionModeBreakdown.demoSimulatedEmails >= 1);
  });

  it('9. Mock calling provider requires approval and never places a real call', async () => {
    const prep = await api('/calls/prepare', {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({ leadId: '44444444-4444-4444-8444-444444444401' }),
    });
    assert.equal(prep.status, 201);
    assert.equal(prep.data.call.isSimulated, true);
    assert.equal(prep.data.approval.status, 'PENDING');

    await api(`/approvals/${prep.data.approval.id}/decide`, {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    const exec = await api(`/approvals/${prep.data.approval.id}/execute`, {
      method: 'POST',
      token: northstarOwnerToken,
      headers: { 'Idempotency-Key': 'idem-call-1' },
      body: JSON.stringify({}),
    });
    assert.equal(exec.status, 200);
    assert.match(exec.data.providerResult, /No real telephone call was placed/);
  });

  it('10. Failed provider actions report FAILED cleanly', async () => {
    const draft = await api('/approvals', {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({
        leadId: '44444444-4444-4444-8444-444444444401',
        channel: 'EMAIL',
        actionType: 'EMAIL_SEND',
        recipientAddress: 'sophia.bennett@example.com',
        subject: '[SIMULATE_PROVIDER_FAILURE] Outage test',
        content: 'Testing failure state',
      }),
    });
    await api(`/approvals/${draft.data.id}/decide`, {
      method: 'POST',
      token: northstarOwnerToken,
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    const exec = await api(`/approvals/${draft.data.id}/execute`, {
      method: 'POST',
      token: northstarOwnerToken,
      headers: { 'Idempotency-Key': 'idem-fail-1' },
      body: JSON.stringify({}),
    });
    assert.equal(exec.status, 502);
    assert.equal(exec.data.status, 'FAILED');
    assert.match(exec.data.providerResult, /FAILED/);
  });
});
