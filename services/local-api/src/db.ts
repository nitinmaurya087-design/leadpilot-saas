import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Permission, UserRole } from '@leadpilot/shared-types';
import { computePayloadHash, hashPassword } from './crypto.ts';
import { scoreLeadDeterministically } from './adapters.ts';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  PLATFORM_SUPER_ADMIN: [
    'LEADS_READ', 'LEADS_WRITE', 'DISCOVERY_RUN', 'CAMPAIGNS_WRITE',
    'APPROVALS_READ', 'APPROVALS_DECIDE', 'OUTBOUND_EXECUTE',
    'EMAILS_WRITE', 'CALLS_WRITE', 'DEALS_WRITE', 'TASKS_WRITE',
    'ANALYTICS_READ', 'EXPORTS_RUN', 'INTEGRATIONS_MANAGE',
    'BILLING_MANAGE', 'TEAM_ADMIN', 'PLATFORM_ADMIN',
  ],
  ORG_OWNER: [
    'LEADS_READ', 'LEADS_WRITE', 'DISCOVERY_RUN', 'CAMPAIGNS_WRITE',
    'APPROVALS_READ', 'APPROVALS_DECIDE', 'OUTBOUND_EXECUTE',
    'EMAILS_WRITE', 'CALLS_WRITE', 'DEALS_WRITE', 'TASKS_WRITE',
    'ANALYTICS_READ', 'EXPORTS_RUN', 'INTEGRATIONS_MANAGE',
    'BILLING_MANAGE', 'TEAM_ADMIN',
  ],
  ADMIN: [
    'LEADS_READ', 'LEADS_WRITE', 'DISCOVERY_RUN', 'CAMPAIGNS_WRITE',
    'APPROVALS_READ', 'APPROVALS_DECIDE', 'OUTBOUND_EXECUTE',
    'EMAILS_WRITE', 'CALLS_WRITE', 'DEALS_WRITE', 'TASKS_WRITE',
    'ANALYTICS_READ', 'EXPORTS_RUN', 'INTEGRATIONS_MANAGE', 'TEAM_ADMIN',
  ],
  MANAGER: [
    'LEADS_READ', 'LEADS_WRITE', 'DISCOVERY_RUN', 'CAMPAIGNS_WRITE',
    'APPROVALS_READ', 'APPROVALS_DECIDE', 'OUTBOUND_EXECUTE',
    'EMAILS_WRITE', 'CALLS_WRITE', 'DEALS_WRITE', 'TASKS_WRITE',
    'ANALYTICS_READ', 'EXPORTS_RUN',
  ],
  SALES_AGENT: [
    'LEADS_READ', 'LEADS_WRITE', 'DISCOVERY_RUN',
    'APPROVALS_READ', 'EMAILS_WRITE', 'CALLS_WRITE',
    'DEALS_WRITE', 'TASKS_WRITE', 'ANALYTICS_READ',
  ],
  ANALYST: ['LEADS_READ', 'APPROVALS_READ', 'ANALYTICS_READ', 'EXPORTS_RUN'],
  READ_ONLY: ['LEADS_READ', 'APPROVALS_READ', 'ANALYTICS_READ'],
};

export function createDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      title TEXT NOT NULL,
      avatar_initials TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 1,
      two_factor_enabled INTEGER NOT NULL DEFAULT 0,
      is_super_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      industry_code TEXT NOT NULL,
      industry_name TEXT NOT NULL,
      timezone TEXT NOT NULL,
      locale TEXT NOT NULL,
      currency TEXT NOT NULL,
      plan_code TEXT NOT NULL DEFAULT 'FREE_DEMO',
      emergency_kill_switch INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id)
    );

    CREATE TABLE IF NOT EXISTS workspace_members (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      joined_at TEXT NOT NULL,
      UNIQUE (workspace_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS invitations (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS industry_configs (
      workspace_id TEXT PRIMARY KEY,
      config_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      email_lower TEXT,
      stage TEXT NOT NULL,
      category TEXT NOT NULL,
      do_not_contact INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lead_activities (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppression_records (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      lead_id TEXT,
      channel TEXT NOT NULL DEFAULT 'ALL',
      identifier_value TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (workspace_id, channel, identifier_value)
    );

    CREATE TABLE IF NOT EXISTS discovery_candidates (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS approval_requests (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      status TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS action_executions (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      approval_id TEXT NOT NULL UNIQUE,
      idempotency_key TEXT NOT NULL,
      execution_mode TEXT NOT NULL,
      provider_name TEXT NOT NULL,
      status TEXT NOT NULL,
      provider_message_id TEXT NOT NULL,
      executed_at TEXT NOT NULL,
      UNIQUE (workspace_id, idempotency_key)
    );

    CREATE TABLE IF NOT EXISTS demo_outbox (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      channel TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT,
      body TEXT NOT NULL,
      provider_message_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      last_message_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS call_records (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pipelines (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workflows (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_runs (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS integrations (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const count = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  if (count.c === 0) {
    seedDemoData(db);
  }
  return db;
}

function seedDemoData(db: DatabaseSync) {
  const now = new Date().toISOString();
  const futureExpiry = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
  const passHash = hashPassword('DemoPass123!');

  // Users
  const ownerId = '11111111-1111-4111-8111-111111111101';
  const agentId = '11111111-1111-4111-8111-111111111102';
  const viewerId = '11111111-1111-4111-8111-111111111103';
  const apexOwnerId = '11111111-1111-4111-8111-111111111104';

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, title, avatar_initials, email_verified, two_factor_enabled, is_super_admin, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?, ?)
  `);
  insertUser.run(ownerId, 'owner@northstar-demo.example', passHash, 'Maya Lin', 'Managing Broker & Owner', 'ML', 1, now);
  insertUser.run(agentId, 'agent@northstar-demo.example', passHash, 'Liam Carter', 'Senior Acquisition Advisor', 'LC', 0, now);
  insertUser.run(viewerId, 'viewer@northstar-demo.example', passHash, 'Noah Patel', 'Compliance Analyst (Read-Only)', 'NP', 0, now);
  insertUser.run(apexOwnerId, 'alex@apex-demo.example', passHash, 'Alex Rivera', 'Managing Partner', 'AR', 0, now);

  // Organizations & Workspaces
  const orgNorthstarId = '22222222-2222-4222-8222-222222222201';
  const orgApexId = '22222222-2222-4222-8222-222222222202';
  const wsNorthstarId = '33333333-3333-4333-8333-333333333301';
  const wsApexId = '33333333-3333-4333-8333-333333333302';

  db.prepare('INSERT INTO organizations (id, name, slug, status, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)')
    .run(orgNorthstarId, 'Northstar Realty Group', 'northstar-realty', 'ACTIVE', now);
  db.prepare('INSERT INTO organizations (id, name, slug, status, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)')
    .run(orgApexId, 'Apex Advisory Partners', 'apex-advisory', 'ACTIVE', now);

  db.prepare(`
    INSERT INTO workspaces (id, organization_id, name, slug, industry_code, industry_name, timezone, locale, currency, plan_code, emergency_kill_switch, is_demo, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 'ACTIVE', ?)
  `).run(wsNorthstarId, orgNorthstarId, 'Northstar Realty Demo', 'northstar-demo', 'real-estate', 'Real Estate', 'America/New_York', 'en-US', 'USD', 'PROFESSIONAL', now);

  db.prepare(`
    INSERT INTO workspaces (id, organization_id, name, slug, industry_code, industry_name, timezone, locale, currency, plan_code, emergency_kill_switch, is_demo, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 'ACTIVE', ?)
  `).run(wsApexId, orgApexId, 'Apex Advisory Demo', 'apex-demo', 'b2b-consulting', 'Consulting & Professional Services', 'America/Chicago', 'en-US', 'USD', 'STARTER', now);

  const insertMember = db.prepare('INSERT INTO workspace_members (id, workspace_id, user_id, role, status, joined_at) VALUES (?, ?, ?, ?, ?, ?)');
  insertMember.run(crypto.randomUUID(), wsNorthstarId, ownerId, 'ORG_OWNER', 'ACTIVE', now);
  insertMember.run(crypto.randomUUID(), wsNorthstarId, agentId, 'SALES_AGENT', 'ACTIVE', now);
  insertMember.run(crypto.randomUUID(), wsNorthstarId, viewerId, 'READ_ONLY', 'ACTIVE', now);
  // Owner can also switch to Apex Advisory Demo; Apex owner is strictly isolated to Apex!
  insertMember.run(crypto.randomUUID(), wsApexId, ownerId, 'ADMIN', 'ACTIVE', now);
  insertMember.run(crypto.randomUUID(), wsApexId, apexOwnerId, 'ORG_OWNER', 'ACTIVE', now);

  // Industry Configs
  db.prepare('INSERT INTO industry_configs (workspace_id, config_json) VALUES (?, ?)').run(
    wsNorthstarId,
    JSON.stringify({
      industryCode: 'real-estate',
      industryName: 'Real Estate',
      leadCategories: ['BUYER', 'SELLER', 'INVESTOR', 'PROPERTY_OWNER', 'TENANT', 'LANDLORD', 'COMMERCIAL_BUYER', 'COMMERCIAL_SELLER', 'BROKER_PARTNER', 'REFERRAL_PARTNER'],
      customFields: [
        { key: 'pre_approval_lender', label: 'Pre-Approval Lender', type: 'TEXT', required: false },
        { key: 'hoa_tolerance', label: 'HOA Tolerance', type: 'SELECT', required: false, options: ['Low', 'Moderate', 'No Limit'] },
        { key: 'school_district_priority', label: 'School District Priority', type: 'BOOLEAN', required: false },
      ],
      scoringWeights: { dataCompleteness: 20, budgetFit: 20, locationFit: 15, readiness: 25, engagement: 20 },
      pipelineStages: ['New Inquiry', 'Qualified', 'Tour / Valuation', 'Offer / Proposal', 'Under Contract', 'Closed Won'],
      outreachTemplates: [
        {
          id: 'tpl-re-buyer-1',
          name: 'Buyer Shortlist Intro (Demo)',
          channel: 'EMAIL',
          category: 'BUYER',
          subject: 'Curated homes matching your criteria in {{location}}',
          body: 'Hi {{name}}, based on your criteria in {{location}}, I prepared 3 matching properties for your review.',
        },
        {
          id: 'tpl-re-seller-1',
          name: 'Seller Market Demand Brief (Demo)',
          channel: 'EMAIL',
          category: 'SELLER',
          subject: 'Qualified buyer interest for {{location}} properties',
          body: 'Hello {{name}}, our advisory desk currently tracks active buyers seeking {{propertyType}} inventory in {{location}}.',
        },
      ],
    })
  );

  db.prepare('INSERT INTO industry_configs (workspace_id, config_json) VALUES (?, ?)').run(
    wsApexId,
    JSON.stringify({
      industryCode: 'b2b-consulting',
      industryName: 'Consulting & Professional Services',
      leadCategories: ['GENERAL_B2B', 'REFERRAL_PARTNER'],
      customFields: [
        { key: 'annual_revenue_band', label: 'Annual Revenue Band', type: 'SELECT', required: true, options: ['$1M-$5M', '$5M-$25M', '$25M+'] },
        { key: 'target_quarter', label: 'Target Engagement Quarter', type: 'TEXT', required: false },
      ],
      scoringWeights: { dataCompleteness: 25, budgetFit: 25, locationFit: 10, readiness: 25, engagement: 15 },
      pipelineStages: ['Discovery', 'Diagnostic', 'Proposal Sent', 'SOW Review', 'Retained'],
      outreachTemplates: [
        {
          id: 'tpl-b2b-1',
          name: 'Executive Diagnostic Intro (Demo)',
          channel: 'EMAIL',
          category: 'GENERAL_B2B',
          subject: 'Operations diagnostic benchmark for {{company}}',
          body: 'Hi {{name}}, we prepared an advisory benchmark note tailored to {{company}}.',
        },
      ],
    })
  );

  // Leads for Northstar Realty Demo
  const buyerLeadId = '44444444-4444-4444-8444-444444444401';
  const sellerLeadId = '44444444-4444-4444-8444-444444444402';
  const investorLeadId = '44444444-4444-4444-8444-444444444403';
  const unsubLeadId = '44444444-4444-4444-8444-444444444404';
  const commercialLeadId = '44444444-4444-4444-8444-444444444405';
  const tenantLeadId = '44444444-4444-4444-8444-444444444406';
  const apexLeadId = '44444444-4444-4444-8444-444444444499';

  const northstarLeads = [
    {
      id: buyerLeadId,
      workspaceId: wsNorthstarId,
      fullName: 'Sophia Bennett (Demo)',
      email: 'sophia.bennett@example.com',
      phone: '+1-555-0101',
      companyName: null,
      category: 'BUYER',
      stage: 'QUALIFIED',
      industryCode: 'real-estate',
      sourceType: 'DEMO_SYNTHETIC',
      sourceAttribution: 'DEMO: Northstar Open House Inquiry',
      dataConfidence: 92,
      lastVerifiedAt: now,
      assignedAgentId: agentId,
      assignedAgentName: 'Liam Carter',
      contactPreferences: ['EMAIL', 'CALL'],
      consentStatus: 'GRANTED',
      consentSource: 'Web Property Inquiry Form (Demo)',
      consentTimestamp: now,
      doNotContact: false,
      tags: ['pre-approved', 'west-lake', 'q4-move'],
      customFields: { pre_approval_lender: 'First Horizon Demo Bank', school_district_priority: true },
      buyerProfile: {
        preferredLocation: 'Austin, TX',
        preferredNeighborhood: 'Westlake Hills',
        propertyType: 'Single Family',
        minBudget: 750000,
        maxBudget: 950000,
        bedrooms: 4,
        bathrooms: 3,
        propertyAreaSqFt: 2800,
        amenities: ['Home Office', 'EV Charger', 'Yard'],
        readyToMovePreference: true,
        underConstructionPreference: false,
        financingStatus: 'PRE_APPROVED',
        cashOrMortgagePreference: 'MORTGAGE',
        buyingTimeline: '30-60 days',
        intendedUse: 'PRIMARY_RESIDENCE',
        requirements: 'Quiet cul-de-sac near Eanes ISD schools',
      },
      sellerProfile: null,
      aiSummary: 'Pre-approved Westlake Hills buyer seeking a 4-bed single-family home ($750k-$950k) within 60 days.',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: sellerLeadId,
      workspaceId: wsNorthstarId,
      fullName: 'Arthur Pendelton (Demo)',
      email: 'arthur.pendelton@example.com',
      phone: '+1-555-0102',
      companyName: null,
      category: 'SELLER',
      stage: 'MEETING_BOOKED',
      industryCode: 'real-estate',
      sourceType: 'DEMO_SYNTHETIC',
      sourceAttribution: 'DEMO: Seller Valuation Request',
      dataConfidence: 90,
      lastVerifiedAt: now,
      assignedAgentId: ownerId,
      assignedAgentName: 'Maya Lin',
      contactPreferences: ['EMAIL', 'CALL'],
      consentStatus: 'GRANTED',
      consentSource: 'Seller Consultation Request (Demo)',
      consentTimestamp: now,
      doNotContact: false,
      tags: ['exclusive-listing', 'zilker'],
      customFields: {},
      buyerProfile: null,
      sellerProfile: {
        propertyLocation: 'Zilker Park, Austin, TX',
        propertyType: 'Modern Townhome',
        propertySizeSqFt: 2450,
        expectedSalePrice: 1180000,
        estimatedMarketValue: 1150000,
        estimatedValueSource: 'DEMO Comparable Benchmark (Non-Appraisal)',
        ownershipAuthorityStatus: 'SOLE_OWNER',
        sellingMotivation: 'Relocating for executive role',
        desiredSellingTimeline: '45 days',
        occupancyStatus: 'OWNER_OCCUPIED',
        propertyListingStatus: 'OFF_MARKET',
        documentationStatus: 'READY',
      },
      aiSummary: 'Sole owner of a 2,450 sq ft Zilker townhome expecting $1.18M; documentation ready for listing prep.',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: investorLeadId,
      workspaceId: wsNorthstarId,
      fullName: 'Nadia Al-Mansoor (Demo)',
      email: 'nadia.almansoor@example.com',
      phone: '+1-555-0103',
      companyName: 'Horizon Capital Holdings (Demo)',
      category: 'INVESTOR',
      stage: 'NURTURING',
      industryCode: 'real-estate',
      sourceType: 'DEMO_SYNTHETIC',
      sourceAttribution: 'DEMO: Multifamily Investor Brief',
      dataConfidence: 85,
      lastVerifiedAt: now,
      assignedAgentId: agentId,
      assignedAgentName: 'Liam Carter',
      contactPreferences: ['EMAIL'],
      consentStatus: 'GRANTED',
      consentSource: 'Investor Newsletter Opt-in (Demo)',
      consentTimestamp: now,
      doNotContact: false,
      tags: ['cash-buyer', 'multifamily'],
      customFields: {},
      buyerProfile: {
        preferredLocation: 'Austin Metro, TX',
        preferredNeighborhood: 'East Cesar Chavez',
        propertyType: 'Duplex / Small Multifamily',
        minBudget: 1200000,
        maxBudget: 2400000,
        bedrooms: 6,
        bathrooms: 4,
        propertyAreaSqFt: 4200,
        amenities: ['Separate Meters', 'Off-Street Parking'],
        readyToMovePreference: true,
        underConstructionPreference: true,
        financingStatus: 'CASH_READY',
        cashOrMortgagePreference: 'CASH',
        buyingTimeline: '60-90 days',
        intendedUse: 'INVESTMENT',
        requirements: 'Target 6%+ gross yield with low deferred capex',
      },
      sellerProfile: null,
      aiSummary: 'All-cash multifamily investor targeting East Austin duplex/fourplex inventory ($1.2M-$2.4M).',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: unsubLeadId,
      workspaceId: wsNorthstarId,
      fullName: 'Daniel Brooks (Opted Out Demo)',
      email: 'daniel.brooks@example.com',
      phone: '+1-555-0104',
      companyName: null,
      category: 'BUYER',
      stage: 'LOST',
      industryCode: 'real-estate',
      sourceType: 'DEMO_SYNTHETIC',
      sourceAttribution: 'DEMO: Legacy Portal Export',
      dataConfidence: 70,
      lastVerifiedAt: now,
      assignedAgentId: null,
      assignedAgentName: null,
      contactPreferences: [],
      consentStatus: 'UNSUBSCRIBED',
      consentSource: 'User Unsubscribe Link (Demo)',
      consentTimestamp: now,
      doNotContact: true,
      tags: ['suppressed'],
      customFields: {},
      buyerProfile: {
        preferredLocation: 'Round Rock, TX',
        propertyType: 'Condo',
        maxBudget: 420000,
      },
      sellerProfile: null,
      aiSummary: 'Unsubscribed and flagged Do-Not-Contact. Outbound communication strictly blocked.',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: commercialLeadId,
      workspaceId: wsNorthstarId,
      fullName: 'Claire Thornton (Demo)',
      email: 'claire.thornton@example.com',
      phone: '+1-555-0105',
      companyName: 'Thornton Logistics (Demo)',
      category: 'COMMERCIAL_BUYER',
      stage: 'PROPOSAL',
      industryCode: 'real-estate',
      sourceType: 'REFERRAL',
      sourceAttribution: 'DEMO: Broker Partner Referral',
      dataConfidence: 88,
      lastVerifiedAt: now,
      assignedAgentId: ownerId,
      assignedAgentName: 'Maya Lin',
      contactPreferences: ['EMAIL', 'CALL'],
      consentStatus: 'GRANTED',
      consentSource: 'Partner Introduction Consent (Demo)',
      consentTimestamp: now,
      doNotContact: false,
      tags: ['commercial', 'warehouse'],
      customFields: {},
      buyerProfile: {
        preferredLocation: 'South Austin Industrial Corridor',
        propertyType: 'Light Industrial / Flex',
        minBudget: 2500000,
        maxBudget: 3800000,
        propertyAreaSqFt: 18000,
        financingStatus: 'PRE_APPROVED',
        buyingTimeline: '90 days',
        intendedUse: 'COMMERCIAL',
        requirements: 'Loading dock height >= 16ft, 3-phase power',
      },
      sellerProfile: null,
      aiSummary: 'Commercial buyer seeking 18,000 sq ft flex industrial space in South Austin ($2.5M-$3.8M).',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: tenantLeadId,
      workspaceId: wsNorthstarId,
      fullName: 'Ethan Morales (Demo)',
      email: 'ethan.morales@example.com',
      phone: '+1-555-0106',
      companyName: null,
      category: 'TENANT',
      stage: 'NEW',
      industryCode: 'real-estate',
      sourceType: 'DEMO_SYNTHETIC',
      sourceAttribution: 'DEMO: Lease Inquiry',
      dataConfidence: 76,
      lastVerifiedAt: now,
      assignedAgentId: agentId,
      assignedAgentName: 'Liam Carter',
      contactPreferences: ['EMAIL'],
      consentStatus: 'PENDING',
      consentSource: 'Inbound Chat Form (Demo)',
      consentTimestamp: now,
      doNotContact: false,
      tags: ['corporate-lease'],
      customFields: {},
      buyerProfile: {
        preferredLocation: 'Downtown Austin, TX',
        propertyType: 'Luxury Penthouse Lease',
        minBudget: 4500,
        maxBudget: 6500,
        bedrooms: 2,
        bathrooms: 2,
        buyingTimeline: '15-30 days',
      },
      sellerProfile: null,
      aiSummary: 'Corporate relocation tenant looking for a 2-bed downtown lease ($4.5k-$6.5k/mo).',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const insertLead = db.prepare(`
    INSERT INTO leads (id, workspace_id, data_json, email_lower, stage, category, do_not_contact, is_demo, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const raw of northstarLeads) {
    const score = scoreLeadDeterministically(raw as any);
    const full = { ...raw, score };
    insertLead.run(
      full.id,
      full.workspaceId,
      JSON.stringify(full),
      full.email ? full.email.toLowerCase() : null,
      full.stage,
      full.category,
      full.doNotContact ? 1 : 0,
      now,
      now
    );
  }

  // Suppression record for Daniel Brooks
  db.prepare(`
    INSERT INTO suppression_records (id, workspace_id, lead_id, channel, identifier_value, reason, created_at)
    VALUES (?, ?, ?, 'ALL', ?, ?, ?)
  `).run(crypto.randomUUID(), wsNorthstarId, unsubLeadId, 'daniel.brooks@example.com', 'User clicked unsubscribe (Demo)', now);

  // Apex Advisory Demo Lead (Tenant B)
  const apexRaw = {
    id: apexLeadId,
    workspaceId: wsApexId,
    fullName: 'Victor Sterling (Apex Demo)',
    email: 'victor.sterling@example.com',
    phone: '+1-555-0299',
    companyName: 'Sterling Manufacturing Co. (Demo)',
    category: 'GENERAL_B2B',
    stage: 'QUALIFIED',
    industryCode: 'b2b-consulting',
    sourceType: 'DEMO_SYNTHETIC',
    sourceAttribution: 'DEMO: Executive Roundtable',
    dataConfidence: 91,
    lastVerifiedAt: now,
    assignedAgentId: apexOwnerId,
    assignedAgentName: 'Alex Rivera',
    contactPreferences: ['EMAIL'],
    consentStatus: 'GRANTED',
    consentSource: 'Webinar Opt-In (Demo)',
    consentTimestamp: now,
    doNotContact: false,
    tags: ['enterprise', 'supply-chain'],
    customFields: { annual_revenue_band: '$25M+', target_quarter: 'Q1' },
    buyerProfile: null,
    sellerProfile: null,
    aiSummary: 'VP Ops at Sterling Manufacturing exploring Q1 supply-chain advisory retainer.',
    isDemo: true,
    createdAt: now,
    updatedAt: now,
  };
  insertLead.run(
    apexRaw.id,
    wsApexId,
    JSON.stringify({ ...apexRaw, score: scoreLeadDeterministically(apexRaw as any) }),
    apexRaw.email,
    apexRaw.stage,
    apexRaw.category,
    0,
    now,
    now
  );

  // Properties
  const prop1Id = '55555555-5555-4555-8555-555555555501';
  const prop2Id = '55555555-5555-4555-8555-555555555502';
  const prop3Id = '55555555-5555-4555-8555-555555555503';
  const insertProp = db.prepare('INSERT INTO properties (id, workspace_id, data_json) VALUES (?, ?, ?)');
  insertProp.run(prop1Id, wsNorthstarId, JSON.stringify({
    id: prop1Id, workspaceId: wsNorthstarId, title: '742 Cedar Crest Court (Demo Listing)',
    propertyType: 'Single Family', location: 'Austin, TX', neighborhood: 'Westlake Hills',
    price: 895000, areaSqFt: 2920, bedrooms: 4, bathrooms: 3, status: 'ACTIVE',
    listingSide: 'INVENTORY', ownerLeadId: null, isDemo: true, createdAt: now,
  }));
  insertProp.run(prop2Id, wsNorthstarId, JSON.stringify({
    id: prop2Id, workspaceId: wsNorthstarId, title: '1908 Barton Vista Townhome (Seller Rep Demo)',
    propertyType: 'Modern Townhome', location: 'Austin, TX', neighborhood: 'Zilker Park',
    price: 1180000, areaSqFt: 2450, bedrooms: 3, bathrooms: 3, status: 'OFF_MARKET',
    listingSide: 'SELLER_REPRESENTATION', ownerLeadId: sellerLeadId, isDemo: true, createdAt: now,
  }));
  insertProp.run(prop3Id, wsNorthstarId, JSON.stringify({
    id: prop3Id, workspaceId: wsNorthstarId, title: 'South Congress Flex Warehouse (Demo)',
    propertyType: 'Light Industrial / Flex', location: 'South Austin, TX', neighborhood: 'St. Elmo District',
    price: 3150000, areaSqFt: 18500, bedrooms: null, bathrooms: 2, status: 'ACTIVE',
    listingSide: 'INVENTORY', ownerLeadId: null, isDemo: true, createdAt: now,
  }));

  // Pipelines & Deals
  const buyerPipeId = '66666666-6666-4666-8666-666666666601';
  const sellerPipeId = '66666666-6666-4666-8666-666666666602';
  const apexPipeId = '66666666-6666-4666-8666-666666666603';

  const insertPipe = db.prepare('INSERT INTO pipelines (id, workspace_id, data_json) VALUES (?, ?, ?)');
  insertPipe.run(buyerPipeId, wsNorthstarId, JSON.stringify({
    id: buyerPipeId, workspaceId: wsNorthstarId, name: 'Buyer Acquisition Pipeline', verticalType: 'BUYER',
    stages: [
      { id: 'st-b1', name: 'New Buyer', position: 1, color: '#64748B' },
      { id: 'st-b2', name: 'Pre-Approved / Qualified', position: 2, color: '#6366F1' },
      { id: 'st-b3', name: 'Touring Homes', position: 3, color: '#22D3EE' },
      { id: 'st-b4', name: 'Offer Submitted', position: 4, color: '#F59E0B' },
      { id: 'st-b5', name: 'Closed Won', position: 5, color: '#10B981' },
    ],
  }));
  insertPipe.run(sellerPipeId, wsNorthstarId, JSON.stringify({
    id: sellerPipeId, workspaceId: wsNorthstarId, name: 'Seller Listing Pipeline', verticalType: 'SELLER',
    stages: [
      { id: 'st-s1', name: 'Valuation Inquiry', position: 1, color: '#64748B' },
      { id: 'st-s2', name: 'Listing Consultation', position: 2, color: '#8B5CF6' },
      { id: 'st-s3', name: 'Agreement Signed', position: 3, color: '#22D3EE' },
      { id: 'st-s4', name: 'Active / Under Offer', position: 4, color: '#F59E0B' },
      { id: 'st-s5', name: 'Sold', position: 5, color: '#10B981' },
    ],
  }));
  insertPipe.run(apexPipeId, wsApexId, JSON.stringify({
    id: apexPipeId, workspaceId: wsApexId, name: 'Advisory Retainer Pipeline', verticalType: 'GENERAL',
    stages: [
      { id: 'st-a1', name: 'Discovery', position: 1, color: '#64748B' },
      { id: 'st-a2', name: 'Diagnostic', position: 2, color: '#6366F1' },
      { id: 'st-a3', name: 'Proposal', position: 3, color: '#F59E0B' },
      { id: 'st-a4', name: 'Retained', position: 4, color: '#10B981' },
    ],
  }));

  const insertDeal = db.prepare('INSERT INTO deals (id, workspace_id, data_json, updated_at) VALUES (?, ?, ?, ?)');
  insertDeal.run('77777777-7777-4777-8777-777777777701', wsNorthstarId, JSON.stringify({
    id: '77777777-7777-4777-8777-777777777701', workspaceId: wsNorthstarId,
    pipelineId: buyerPipeId, pipelineName: 'Buyer Acquisition Pipeline',
    stageId: 'st-b3', stageName: 'Touring Homes',
    title: 'Bennett — 742 Cedar Crest Buyer Advisory (Demo)', value: 26850, probability: 65,
    expectedCloseDate: '2027-01-20', leadId: buyerLeadId, leadName: 'Sophia Bennett (Demo)',
    propertyId: prop1Id, propertyTitle: '742 Cedar Crest Court (Demo Listing)',
    ownerName: 'Liam Carter', winLossReason: null, isDemo: true, updatedAt: now,
  }), now);
  insertDeal.run('77777777-7777-4777-8777-777777777702', wsNorthstarId, JSON.stringify({
    id: '77777777-7777-4777-8777-777777777702', workspaceId: wsNorthstarId,
    pipelineId: sellerPipeId, pipelineName: 'Seller Listing Pipeline',
    stageId: 'st-s2', stageName: 'Listing Consultation',
    title: 'Pendelton — Zilker Townhome Listing Mandate (Demo)', value: 35400, probability: 75,
    expectedCloseDate: '2027-01-30', leadId: sellerLeadId, leadName: 'Arthur Pendelton (Demo)',
    propertyId: prop2Id, propertyTitle: '1908 Barton Vista Townhome (Seller Rep Demo)',
    ownerName: 'Maya Lin', winLossReason: null, isDemo: true, updatedAt: now,
  }), now);
  insertDeal.run('77777777-7777-4777-8777-777777777703', wsNorthstarId, JSON.stringify({
    id: '77777777-7777-4777-8777-777777777703', workspaceId: wsNorthstarId,
    pipelineId: buyerPipeId, pipelineName: 'Buyer Acquisition Pipeline',
    stageId: 'st-b4', stageName: 'Offer Submitted',
    title: 'Thornton Logistics — Flex Warehouse Acquisition (Demo)', value: 94500, probability: 80,
    expectedCloseDate: '2027-02-15', leadId: commercialLeadId, leadName: 'Claire Thornton (Demo)',
    propertyId: prop3Id, propertyTitle: 'South Congress Flex Warehouse (Demo)',
    ownerName: 'Maya Lin', winLossReason: null, isDemo: true, updatedAt: now,
  }), now);

  // Approvals (Pending + Pre-approved)
  const app1Id = '88888888-8888-4888-8888-888888888801';
  const app2Id = '88888888-8888-4888-8888-888888888802';
  const app3Id = '88888888-8888-4888-8888-888888888803';
  const appApexId = '88888888-8888-4888-8888-888888888899';

  const insertApproval = db.prepare('INSERT INTO approval_requests (id, workspace_id, lead_id, status, payload_hash, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');

  const a1Subj = '3 Westlake Hills homes matching your 4-bed criteria (Demo)';
  const a1Body = 'Hi Sophia,\n\nI shortlisted 742 Cedar Crest Court (4bd/3ba, $895,000, Eanes ISD) along with two private previews matching your pre-approved budget.\n\nWould Thursday afternoon work for a private tour?\n\nBest regards,\nLiam Carter — Northstar Realty Demo';
  const a1Hash = computePayloadHash({
    workspaceId: wsNorthstarId, leadId: buyerLeadId, channel: 'EMAIL',
    recipientAddress: 'sophia.bennett@example.com', subject: a1Subj, content: a1Body,
  });
  insertApproval.run(app1Id, wsNorthstarId, buyerLeadId, 'PENDING', a1Hash, JSON.stringify({
    id: app1Id, workspaceId: wsNorthstarId, leadId: buyerLeadId, leadName: 'Sophia Bennett (Demo)',
    actionType: 'EMAIL_SEND', channel: 'EMAIL', recipientAddress: 'sophia.bennett@example.com',
    contactSource: 'DEMO: Northstar Open House Inquiry', consentStatus: 'GRANTED', suppressionBlocked: false,
    subject: a1Subj, content: a1Body,
    aiRationale: 'Buyer is pre-approved ($750k-$950k) and matches 742 Cedar Crest Court inventory.',
    riskWarnings: ['Demo mode active: dispatch routes to LocalMockEmailProvider (SIMULATED).'],
    payloadHash: a1Hash, payloadVersion: 1, status: 'PENDING',
    requestedByName: 'Outreach Writer Agent (for Liam Carter)', approvedByName: null, decisionComment: null,
    expiresAt: futureExpiry, createdAt: now, updatedAt: now, executedAt: null, executionMode: 'DEMO', providerResult: null,
  }), now, now);

  const a2Body = 'Consent-verified outbound call script for Arthur Pendelton regarding 1908 Barton Vista Townhome listing timeline and photography prep.';
  const a2Hash = computePayloadHash({
    workspaceId: wsNorthstarId, leadId: sellerLeadId, channel: 'CALL',
    recipientAddress: '+1-555-0102', subject: 'Seller Listing Prep Call', content: a2Body,
  });
  insertApproval.run(app2Id, wsNorthstarId, sellerLeadId, 'PENDING', a2Hash, JSON.stringify({
    id: app2Id, workspaceId: wsNorthstarId, leadId: sellerLeadId, leadName: 'Arthur Pendelton (Demo)',
    actionType: 'CALL_OUTBOUND', channel: 'CALL', recipientAddress: '+1-555-0102',
    contactSource: 'DEMO: Seller Valuation Request', consentStatus: 'GRANTED', suppressionBlocked: false,
    subject: 'Seller Listing Prep Call', content: a2Body,
    aiRationale: 'Seller requested consultation on 45-day listing timeline; explicit approval required prior to dialing.',
    riskWarnings: ['Demo mode active: call executes through LocalMockTelephonyProvider (SIMULATED).'],
    payloadHash: a2Hash, payloadVersion: 1, status: 'PENDING',
    requestedByName: 'Calling Intelligence Agent (for Maya Lin)', approvedByName: null, decisionComment: null,
    expiresAt: futureExpiry, createdAt: now, updatedAt: now, executedAt: null, executionMode: 'DEMO', providerResult: null,
  }), now, now);

  const a3Subj = 'East Austin Duplex Cap-Rate Brief (Demo)';
  const a3Body = 'Hello Nadia,\n\nAttached is the East Cesar Chavez duplex comparison sheet ($1.45M-$1.95M) with projected rental comps.\n\nBest,\nLiam Carter';
  const a3Hash = computePayloadHash({
    workspaceId: wsNorthstarId, leadId: investorLeadId, channel: 'EMAIL',
    recipientAddress: 'nadia.almansoor@example.com', subject: a3Subj, content: a3Body,
  });
  insertApproval.run(app3Id, wsNorthstarId, investorLeadId, 'APPROVED', a3Hash, JSON.stringify({
    id: app3Id, workspaceId: wsNorthstarId, leadId: investorLeadId, leadName: 'Nadia Al-Mansoor (Demo)',
    actionType: 'EMAIL_SEND', channel: 'EMAIL', recipientAddress: 'nadia.almansoor@example.com',
    contactSource: 'DEMO: Multifamily Investor Brief', consentStatus: 'GRANTED', suppressionBlocked: false,
    subject: a3Subj, content: a3Body,
    aiRationale: 'Cash-ready investor matched with East Austin duplex cohort.',
    riskWarnings: [],
    payloadHash: a3Hash, payloadVersion: 1, status: 'APPROVED',
    requestedByName: 'Liam Carter', approvedByName: 'Maya Lin', decisionComment: 'Approved for simulated dispatch',
    expiresAt: futureExpiry, createdAt: now, updatedAt: now, executedAt: null, executionMode: 'DEMO', providerResult: null,
  }), now, now);

  const apexSubj = 'Q1 Supply Chain Diagnostic Scope (Apex Demo)';
  const apexBody = 'Hi Victor, sharing the 3-week operational diagnostic agenda for Sterling Manufacturing.';
  const apexHash = computePayloadHash({
    workspaceId: wsApexId, leadId: apexLeadId, channel: 'EMAIL',
    recipientAddress: 'victor.sterling@example.com', subject: apexSubj, content: apexBody,
  });
  insertApproval.run(appApexId, wsApexId, apexLeadId, 'PENDING', apexHash, JSON.stringify({
    id: appApexId, workspaceId: wsApexId, leadId: apexLeadId, leadName: 'Victor Sterling (Apex Demo)',
    actionType: 'EMAIL_SEND', channel: 'EMAIL', recipientAddress: 'victor.sterling@example.com',
    contactSource: 'DEMO: Executive Roundtable', consentStatus: 'GRANTED', suppressionBlocked: false,
    subject: apexSubj, content: apexBody,
    aiRationale: 'Follow-up after roundtable diagnostic inquiry.',
    riskWarnings: [],
    payloadHash: apexHash, payloadVersion: 1, status: 'PENDING',
    requestedByName: 'Alex Rivera', approvedByName: null, decisionComment: null,
    expiresAt: futureExpiry, createdAt: now, updatedAt: now, executedAt: null, executionMode: 'DEMO', providerResult: null,
  }), now, now);

  // Conversations (Simulated Inbox)
  const conv1Id = '99999999-9999-4999-8999-999999999901';
  db.prepare('INSERT INTO conversations (id, workspace_id, lead_id, data_json, last_message_at) VALUES (?, ?, ?, ?, ?)').run(
    conv1Id, wsNorthstarId, buyerLeadId,
    JSON.stringify({
      id: conv1Id, workspaceId: wsNorthstarId, leadId: buyerLeadId, leadName: 'Sophia Bennett (Demo)',
      channel: 'EMAIL', subject: 'Westlake Hills 4-Bedroom Shortlist (DEMO)',
      status: 'NEEDS_REVIEW', unreadCount: 1, assignedToName: 'Liam Carter',
      aiSummary: 'Buyer confirmed pre-approval letter is ready and asked about Thursday tour availability.',
      intentClassification: 'MEETING_INTEREST',
      suggestedReply: 'Thursday at 3:00 PM works great for 742 Cedar Crest Court. Shall I send the calendar invite?',
      labels: ['DEMO', 'HOT_BUYER'],
      isSimulated: true,
      lastMessageAt: now,
      messages: [
        {
          id: 'msg-1', threadId: conv1Id, direction: 'OUTBOUND', channel: 'EMAIL',
          sender: 'liam.carter@northstar-demo.example', recipient: 'sophia.bennett@example.com',
          subject: 'Westlake Hills 4-Bedroom Shortlist (DEMO)',
          body: 'Hi Sophia, here are three 4-bedroom Westlake Hills homes under $950k matching your Eanes ISD criteria.',
          status: 'SIMULATED', isSimulated: true, createdAt: now,
        },
        {
          id: 'msg-2', threadId: conv1Id, direction: 'INBOUND', channel: 'EMAIL',
          sender: 'sophia.bennett@example.com', recipient: 'liam.carter@northstar-demo.example',
          subject: 'Re: Westlake Hills 4-Bedroom Shortlist (DEMO)',
          body: 'Thanks Liam! 742 Cedar Crest looks ideal. Can we schedule a tour this Thursday afternoon?',
          status: 'DELIVERED', isSimulated: true, createdAt: now,
        },
      ],
    }),
    now
  );

  // Simulated Call Records
  const call1Id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  db.prepare('INSERT INTO call_records (id, workspace_id, lead_id, data_json, created_at) VALUES (?, ?, ?, ?, ?)').run(
    call1Id, wsNorthstarId, sellerLeadId,
    JSON.stringify({
      id: call1Id, workspaceId: wsNorthstarId, leadId: sellerLeadId, leadName: 'Arthur Pendelton (Demo)',
      direction: 'INBOUND', phoneNumber: '+1-555-0102', provider: 'LocalMockTelephonyProvider',
      status: 'SIMULATED_COMPLETED', durationSeconds: 264,
      script: 'Inbound seller consultation intake script.',
      transcript: 'Advisor: Thanks for calling Northstar Realty Demo. Arthur: I own 1908 Barton Vista and plan to list in 45 days. Can we review comparables on Wednesday?',
      aiSummary: 'Sole owner confirmed 45-day selling timeline and requested comparable pricing briefing.',
      nextActionSuggestion: 'Prepare seller CMA brief and schedule Wednesday consultation.',
      outcome: 'CONSULTATION_REQUESTED',
      consentMetadata: 'Simulated inbound call recording disclosure acknowledged (DEMO)',
      approvalId: null, isSimulated: true, scheduledAt: null, createdAt: now,
    }),
    now
  );

  // Campaigns
  const camp1Id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  db.prepare('INSERT INTO campaigns (id, workspace_id, data_json, created_at) VALUES (?, ?, ?, ?)').run(
    camp1Id, wsNorthstarId,
    JSON.stringify({
      id: camp1Id, workspaceId: wsNorthstarId, name: 'Q4 Westlake Pre-Approved Buyers (Demo)',
      goal: 'Book private property tours for qualified buyers',
      targetCategory: 'BUYER', channel: 'EMAIL', status: 'AWAITING_APPROVAL',
      timezone: 'America/New_York', quietHoursStart: '20:00', quietHoursEnd: '08:00',
      dailyLimit: 25, testMode: true, enrolledCount: 2, pendingApprovalCount: 1,
      simulatedSendCount: 1, liveSendCount: 0,
      steps: [
        {
          id: 'step-1', stepOrder: 1, delayHours: 0, channel: 'EMAIL',
          subjectTemplate: 'New Westlake Inventory Match for {{fullName}}',
          bodyTemplate: 'Hi {{fullName}}, we identified matching homes in your target budget. Would you like a private preview?',
          requiresHumanApproval: true,
        },
        {
          id: 'step-2', stepOrder: 2, delayHours: 72, channel: 'EMAIL',
          subjectTemplate: 'Quick follow-up on your home search, {{fullName}}',
          bodyTemplate: 'Hi {{fullName}}, wanted to check if weekend open house slots work better for your schedule.',
          requiresHumanApproval: true,
        },
      ],
      createdAt: now,
    }),
    now
  );

  // Workflows
  const insertWf = db.prepare('INSERT INTO workflows (id, workspace_id, data_json) VALUES (?, ?, ?)');
  insertWf.run('cccccccc-cccc-4ccc-8ccc-cccccccccccc', wsNorthstarId, JSON.stringify({
    id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', workspaceId: wsNorthstarId,
    name: 'New Buyer Lead -> Score -> Draft -> Human Approval',
    description: 'Scores incoming buyer leads, prepares personalized shortlist email, and enforces Human Approval Gate.',
    status: 'PUBLISHED', version: 2, lastExecutedAt: now,
    nodes: [
      { id: 'n1', type: 'TRIGGER', label: 'New Buyer Lead Imported', config: { event: 'lead.created' }, x: 40, y: 80 },
      { id: 'n2', type: 'ACTION', label: 'Qualify & Score Lead', config: { agent: 'LEAD_QUALIFICATION_AGENT' }, x: 260, y: 80 },
      { id: 'n3', type: 'ACTION', label: 'Draft Personalized Email', config: { agent: 'OUTREACH_WRITER_AGENT' }, x: 480, y: 80 },
      { id: 'n4', type: 'HUMAN_APPROVAL', label: 'Human Approval Gate (Mandatory)', config: { policy: 'explicit_payload_hash' }, x: 700, y: 80 },
      { id: 'n5', type: 'END', label: 'Dispatch via Verified Adapter', config: { mode: 'DEMO_SAFE' }, x: 920, y: 80 },
    ],
    edges: [
      { id: 'e1', source: 'n1', target: 'n2' },
      { id: 'e2', source: 'n2', target: 'n3' },
      { id: 'e3', source: 'n3', target: 'n4' },
      { id: 'e4', source: 'n4', target: 'n5', label: 'Approved' },
    ],
  }));
  insertWf.run('cccccccc-cccc-4ccc-8ccc-cccccccccccd', wsNorthstarId, JSON.stringify({
    id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccd', workspaceId: wsNorthstarId,
    name: 'Unsubscribe -> Immediate Suppression Enforcement',
    description: 'Immediately adds opt-out contacts to suppression list and blocks pending approvals.',
    status: 'PUBLISHED', version: 1, lastExecutedAt: now,
    nodes: [
      { id: 'u1', type: 'TRIGGER', label: 'Opt-Out / Unsubscribe Detected', config: { event: 'consent.opt_out' }, x: 60, y: 80 },
      { id: 'u2', type: 'ACTION', label: 'Add to Suppression List', config: { scope: 'ALL_CHANNELS' }, x: 340, y: 80 },
      { id: 'u3', type: 'END', label: 'Block All Outbound', config: {}, x: 620, y: 80 },
    ],
    edges: [
      { id: 'ue1', source: 'u1', target: 'u2' },
      { id: 'ue2', source: 'u2', target: 'u3' },
    ],
  }));

  // Tasks & Meetings
  const insertTask = db.prepare('INSERT INTO tasks (id, workspace_id, data_json) VALUES (?, ?, ?)');
  insertTask.run('dddddddd-dddd-4ddd-8ddd-dddddddddddd', wsNorthstarId, JSON.stringify({
    id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', workspaceId: wsNorthstarId,
    leadId: buyerLeadId, leadName: 'Sophia Bennett (Demo)',
    title: 'Review & approve Westlake shortlist email for Sophia Bennett',
    description: 'Verify pre-approval lender field and approve email draft in Human Approval Center.',
    priority: 'HIGH', status: 'OPEN', dueAt: futureExpiry, assignedToName: 'Maya Lin', recurringRule: null,
  }));
  insertTask.run('dddddddd-dddd-4ddd-8ddd-ddddddddddde', wsNorthstarId, JSON.stringify({
    id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddde', workspaceId: wsNorthstarId,
    leadId: sellerLeadId, leadName: 'Arthur Pendelton (Demo)',
    title: 'Prepare Zilker comparable valuation packet',
    description: 'Compile 3 recent Zilker townhome comps prior to Wednesday listing call.',
    priority: 'MEDIUM', status: 'IN_PROGRESS', dueAt: futureExpiry, assignedToName: 'Maya Lin', recurringRule: null,
  }));

  const insertMeeting = db.prepare('INSERT INTO meetings (id, workspace_id, data_json) VALUES (?, ?, ?)');
  insertMeeting.run('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', wsNorthstarId, JSON.stringify({
    id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', workspaceId: wsNorthstarId,
    leadId: sellerLeadId, leadName: 'Arthur Pendelton (Demo)',
    title: 'Listing Consultation — 1908 Barton Vista (Demo)',
    startAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    endAt: new Date(Date.now() + 25 * 3600 * 1000).toISOString(),
    timezone: 'America/New_York',
    attendees: ['arthur.pendelton@example.com', 'owner@northstar-demo.example'],
    locationOrLink: 'LocalMockCalendarProvider (Demo Meeting)',
    status: 'SCHEDULED', notes: 'Discuss pricing strategy and 45-day launch timeline.',
    provider: 'LocalMockCalendarProvider', isSimulated: true,
  }));

  // Agent Runs
  db.prepare('INSERT INTO agent_runs (id, workspace_id, data_json, created_at) VALUES (?, ?, ?, ?)').run(
    'ffffffff-ffff-4fff-8fff-ffffffffffff', wsNorthstarId,
    JSON.stringify({
      id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', workspaceId: wsNorthstarId,
      agentType: 'OUTREACH_WRITER_AGENT', provider: 'LocalMockAIProvider',
      promptVersion: 'v1.2.0', status: 'COMPLETED',
      inputSummary: 'Draft personalized tour invite for Sophia Bennett (BUYER)',
      outputJson: { subject: a1Subj, approvalRequired: true },
      tokenBudget: 4000, tokensUsed: 240, durationMs: 42, isSimulated: true, createdAt: now,
    }),
    now
  );

  // Notifications
  const insertNotif = db.prepare('INSERT INTO notifications (id, workspace_id, data_json, created_at) VALUES (?, ?, ?, ?)');
  insertNotif.run('12121212-1212-4121-8121-121212121201', wsNorthstarId, JSON.stringify({
    id: '12121212-1212-4121-8121-121212121201', workspaceId: wsNorthstarId,
    type: 'APPROVAL_PENDING', title: '2 outbound actions awaiting human approval',
    body: 'Sophia Bennett (Email) and Arthur Pendelton (Call Script) require explicit approval before dispatch.',
    deepLink: '/app/approvals', read: false, isSimulated: true, createdAt: now,
  }), now);
  insertNotif.run('12121212-1212-4121-8121-121212121202', wsNorthstarId, JSON.stringify({
    id: '12121212-1212-4121-8121-121212121202', workspaceId: wsNorthstarId,
    type: 'NEW_REPLY', title: 'Simulated reply from Sophia Bennett',
    body: 'Intent classified as MEETING_INTEREST. Review suggested response in Unified Inbox.',
    deepLink: '/app/inbox', read: false, isSimulated: true, createdAt: now,
  }), now);

  // Integrations (Honest status — external live providers DISCONNECTED, local mock adapters DEMO)
  const insertInteg = db.prepare('INSERT INTO integrations (id, workspace_id, data_json) VALUES (?, ?, ?)');
  const defaultIntegrations = [
    { id: 'int-1', providerCode: 'local_mock_ai', displayName: 'LocalMockAIProvider', category: 'AI', status: 'DEMO', isExternalLive: false, lastSyncAt: now, healthMessage: 'Active local deterministic AI adapter (zero paid APIs)', adapterClass: 'LocalMockAIProvider' },
    { id: 'int-2', providerCode: 'ollama', displayName: 'Local Ollama AI (Optional)', category: 'AI', status: 'DISCONNECTED', isExternalLive: false, lastSyncAt: null, healthMessage: 'Disabled unless OLLAMA_ENABLED=true and local server running', adapterClass: 'OllamaAIProvider' },
    { id: 'int-3', providerCode: 'local_mock_email', displayName: 'LocalMockEmailProvider (Demo Outbox)', category: 'EMAIL', status: 'DEMO', isExternalLive: false, lastSyncAt: now, healthMessage: 'Simulated outbox active; zero real emails sent', adapterClass: 'LocalMockEmailProvider' },
    { id: 'int-4', providerCode: 'gmail_oauth', displayName: 'Gmail API (OAuth)', category: 'EMAIL', status: 'DISCONNECTED', isExternalLive: false, lastSyncAt: null, healthMessage: 'Not connected — requires OAuth credentials', adapterClass: 'GmailEmailProvider' },
    { id: 'int-5', providerCode: 'ms_graph', displayName: 'Microsoft Graph Mail', category: 'EMAIL', status: 'DISCONNECTED', isExternalLive: false, lastSyncAt: null, healthMessage: 'Not connected — requires Azure AD OAuth', adapterClass: 'MicrosoftGraphEmailProvider' },
    { id: 'int-6', providerCode: 'smtp_custom', displayName: 'Custom SMTP', category: 'EMAIL', status: 'DISCONNECTED', isExternalLive: false, lastSyncAt: null, healthMessage: 'Not configured', adapterClass: 'SmtpEmailProvider' },
    { id: 'int-7', providerCode: 'local_mock_tel', displayName: 'LocalMockTelephonyProvider', category: 'TELEPHONY', status: 'DEMO', isExternalLive: false, lastSyncAt: now, healthMessage: 'Simulated call logging active; zero real calls placed', adapterClass: 'LocalMockTelephonyProvider' },
    { id: 'int-8', providerCode: 'twilio', displayName: 'Twilio Voice & SMS', category: 'TELEPHONY', status: 'DISCONNECTED', isExternalLive: false, lastSyncAt: null, healthMessage: 'Not connected — external credentials disabled', adapterClass: 'TwilioTelephonyProvider' },
    { id: 'int-9', providerCode: 'exotel', displayName: 'Exotel Voice', category: 'TELEPHONY', status: 'DISCONNECTED', isExternalLive: false, lastSyncAt: null, healthMessage: 'Not connected — external credentials disabled', adapterClass: 'ExotelTelephonyProvider' },
    { id: 'int-10', providerCode: 'whatsapp_biz', displayName: 'WhatsApp Business Cloud', category: 'MESSAGING', status: 'DISCONNECTED', isExternalLive: false, lastSyncAt: null, healthMessage: 'Not connected — Meta Business verification required', adapterClass: 'WhatsAppBusinessProvider' },
    { id: 'int-11', providerCode: 'local_mock_cal', displayName: 'LocalMockCalendarProvider', category: 'CALENDAR', status: 'DEMO', isExternalLive: false, lastSyncAt: now, healthMessage: 'Local demo calendar active', adapterClass: 'LocalMockCalendarProvider' },
    { id: 'int-12', providerCode: 'local_storage', displayName: 'LocalFileStorageProvider', category: 'STORAGE', status: 'DEMO', isExternalLive: false, lastSyncAt: now, healthMessage: 'Local filesystem attachment storage active', adapterClass: 'LocalFileStorageProvider' },
  ];
  for (const integ of defaultIntegrations) {
    insertInteg.run(`${wsNorthstarId}-${integ.id}`, wsNorthstarId, JSON.stringify(integ));
    insertInteg.run(`${wsApexId}-${integ.id}`, wsApexId, JSON.stringify(integ));
  }
}
