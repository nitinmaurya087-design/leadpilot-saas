import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { LeadPilotApiClient } from '../packages/api-client/dist/index.js';

const SQLITE_PATH = path.resolve(import.meta.dirname, '../services/local-api/data/leadpilot.sqlite');
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8080/api/v1';

async function main() {
  assert.ok(fs.existsSync(SQLITE_PATH), `SQLite DB not found at ${SQLITE_PATH}`);
  const db = new DatabaseSync(SQLITE_PATH, { readOnly: true });

  const sqliteLeads = db.prepare('SELECT id, workspace_id, data_json FROM leads').all();
  const customLeads = sqliteLeads
    .filter((r) => !String(r.id).startsWith('44444444-'))
    .map((r) => JSON.parse(String(r.data_json)));

  let token = null;
  const client = new LeadPilotApiClient({ baseUrl: API_BASE_URL, getToken: () => token });
  const session = await client.login('owner@northstar-demo.example', 'DemoPass123!');
  token = session.accessToken;

  const existing = await client.listLeads({ pageSize: 200 });
  const existingEmails = new Set(existing.items.map((l) => (l.email || '').toLowerCase()).filter(Boolean));

  let migratedLeads = 0;
  let skippedLeads = 0;
  for (const lead of customLeads) {
    const emailLower = (lead.email || '').toLowerCase();
    if (emailLower && existingEmails.has(emailLower)) {
      skippedLeads++;
      continue;
    }
    await client.createLead({
      fullName: lead.fullName,
      email: lead.email,
      phone: lead.phone,
      companyName: lead.companyName,
      category: lead.category,
      stage: lead.stage,
      industryCode: lead.industryCode,
      sourceType: lead.sourceType,
      sourceAttribution: `${lead.sourceAttribution || 'SQLite Migration'} (Migrated from SQLite)`,
      consentStatus: lead.consentStatus,
      consentSource: lead.consentSource,
      doNotContact: lead.doNotContact,
      tags: lead.tags,
      buyerProfile: lead.buyerProfile,
      sellerProfile: lead.sellerProfile,
      aiSummary: lead.aiSummary,
    });
    migratedLeads++;
  }

  // Also ensure any custom signup user accounts exist cleanly if non-demo
  const customUsers = db.prepare("SELECT email, full_name FROM users WHERE email NOT LIKE '%-demo.example'").all();
  let migratedUsers = 0;
  for (const u of customUsers) {
    try {
      const tmpClient = new LeadPilotApiClient({ baseUrl: API_BASE_URL, getToken: () => null });
      await tmpClient.signup({
        fullName: String(u.full_name),
        email: String(u.email),
        password: 'MigratedTempPass123!',
        organizationName: `${String(u.full_name)} Organization`,
        industryCode: 'real-estate',
      });
      migratedUsers++;
    } catch {
      // Already exists (409 Conflict) — preserve idempotently
    }
  }

  const verifiedAfter = await client.listLeads({ pageSize: 200 });
  console.log(JSON.stringify({
    sqliteCustomLeadsFound: customLeads.length,
    migratedLeads,
    skippedExistingLeads: skippedLeads,
    migratedCustomUsers: migratedUsers,
    postgresTotalNorthstarLeads: verifiedAfter.total,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
