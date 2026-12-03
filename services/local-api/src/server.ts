import http from 'node:http';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AgentRun,
  ApprovalRequest,
  Campaign,
  ChannelType,
  ConversationThread,
  Deal,
  DiscoverySearchRequest,
  Lead,
  MeetingEvent,
  Permission,
  TaskItem,
  UserRole,
  WorkspaceSummary,
} from '@leadpilot/shared-types';
import { ROLE_PERMISSIONS } from './db.ts';
import {
  computePayloadHash,
  hashPassword,
  signJwt,
  verifyJwt,
  verifyPassword,
} from './crypto.ts';
import {
  classifyReplyIntent,
  LocalMockAIProvider,
  LocalMockEmailProvider,
  LocalMockLeadDiscoveryProvider,
  LocalMockTelephonyProvider,
  scoreLeadDeterministically,
} from './adapters.ts';

interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  workspaceId: string;
  organizationId: string;
  role: UserRole;
  permissions: Permission[];
}

export function createLeadPilotServer(db: DatabaseSync) {
  const aiProvider = new LocalMockAIProvider();
  const emailProvider = new LocalMockEmailProvider();
  const telephonyProvider = new LocalMockTelephonyProvider();
  const discoveryProvider = new LocalMockLeadDiscoveryProvider();

  function logAudit(workspaceId: string, actorEmail: string, action: string, resourceType: string, resourceId: string) {
    db.prepare(
      'INSERT INTO audit_logs (id, workspace_id, actor_email, action, resource_type, resource_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), workspaceId, actorEmail, action, resourceType, resourceId, new Date().toISOString());
  }

  function getUserWorkspaces(userId: string): WorkspaceSummary[] {
    const rows = db.prepare(`
      SELECT w.*, o.name as org_name, wm.role as member_role
      FROM workspace_members wm
      JOIN workspaces w ON w.id = wm.workspace_id
      JOIN organizations o ON o.id = w.organization_id
      WHERE wm.user_id = ? AND wm.status = 'ACTIVE'
    `).all(userId) as Array<Record<string, unknown>>;

    return rows.map((r) => {
      const role = r.member_role as UserRole;
      return {
        id: String(r.id),
        organizationId: String(r.organization_id),
        organizationName: String(r.org_name),
        name: String(r.name),
        slug: String(r.slug),
        industryCode: String(r.industry_code),
        industryName: String(r.industry_name),
        timezone: String(r.timezone),
        locale: String(r.locale),
        currency: String(r.currency),
        role,
        permissions: ROLE_PERMISSIONS[role] ?? ['LEADS_READ'],
        isDemo: Boolean(r.is_demo),
        planCode: r.plan_code as WorkspaceSummary['planCode'],
        emergencyKillSwitch: Boolean(r.emergency_kill_switch),
      };
    });
  }

  function authenticate(req: http.IncomingMessage): AuthContext | null {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) return null;
    const claims = verifyJwt(header.slice(7));
    if (!claims) return null;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(claims.sub) as Record<string, unknown> | undefined;
    if (!user) return null;

    const member = db.prepare(
      "SELECT wm.role, w.organization_id FROM workspace_members wm JOIN workspaces w ON w.id = wm.workspace_id WHERE wm.workspace_id = ? AND wm.user_id = ? AND wm.status = 'ACTIVE'"
    ).get(claims.workspaceId, claims.sub) as { role: UserRole; organization_id: string } | undefined;

    if (!member) return null;

    return {
      userId: String(user.id),
      email: String(user.email),
      fullName: String(user.full_name),
      isSuperAdmin: Boolean(user.is_super_admin),
      workspaceId: claims.workspaceId,
      organizationId: member.organization_id,
      role: member.role,
      permissions: ROLE_PERMISSIONS[member.role] ?? ['LEADS_READ'],
    };
  }

  function hasPermission(ctx: AuthContext, perm: Permission): boolean {
    return ctx.isSuperAdmin || ctx.permissions.includes(perm);
  }

  return http.createServer(async (req, res) => {
    setSecurityHeaders(res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathName = url.pathname;
    const method = req.method ?? 'GET';

    try {
      // Health
      if (method === 'GET' && pathName === '/api/v1/health') {
        return json(res, 200, {
          status: 'UP',
          mode: 'local-api-sqlite',
          demoMode: true,
          allowExternalOutbound: false,
          ollamaAvailable: process.env.OLLAMA_ENABLED === 'true',
          database: 'sqlite',
        });
      }

      // Auth: Login
      if (method === 'POST' && pathName === '/api/v1/auth/login') {
        const body = await readJson<{ email?: string; password?: string }>(req);
        if (!body.email || !body.password) {
          return json(res, 400, { code: 'VALIDATION_ERROR', message: 'Email and password are required' });
        }
        const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(body.email) as Record<string, unknown> | undefined;
        if (!user || !verifyPassword(body.password, String(user.password_hash))) {
          return json(res, 401, { code: 'UNAUTHORIZED', message: 'Invalid email or password' });
        }
        const workspaces = getUserWorkspaces(String(user.id));
        if (workspaces.length === 0) {
          return json(res, 403, { code: 'NO_WORKSPACE', message: 'No active workspace membership' });
        }
        const activeWorkspace = workspaces[0];
        const accessToken = signJwt({ sub: String(user.id), email: String(user.email), workspaceId: activeWorkspace.id });
        logAudit(activeWorkspace.id, String(user.email), 'USER_LOGIN', 'SESSION', String(user.id));
        return json(res, 200, {
          accessToken,
          refreshToken: `refresh-${crypto.randomUUID()}`,
          expiresInSeconds: 28800,
          demoMode: true,
          user: {
            id: String(user.id),
            email: String(user.email),
            fullName: String(user.full_name),
            title: String(user.title),
            avatarInitials: String(user.avatar_initials),
            emailVerified: Boolean(user.email_verified),
            twoFactorEnabled: Boolean(user.two_factor_enabled),
            isSuperAdmin: Boolean(user.is_super_admin),
            createdAt: String(user.created_at),
          },
          activeWorkspace,
          workspaces,
        });
      }

      // Auth: Signup
      if (method === 'POST' && pathName === '/api/v1/auth/signup') {
        const body = await readJson<{
          fullName?: string;
          email?: string;
          password?: string;
          organizationName?: string;
          industryCode?: string;
        }>(req);
        if (!body.fullName || !body.email || !body.password || !body.organizationName) {
          return json(res, 400, { code: 'VALIDATION_ERROR', message: 'All signup fields are required' });
        }
        if (body.password.length < 8) {
          return json(res, 400, { code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters' });
        }
        const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(body.email);
        if (existing) {
          return json(res, 409, { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' });
        }

        const now = new Date().toISOString();
        const userId = crypto.randomUUID();
        const orgId = crypto.randomUUID();
        const wsId = crypto.randomUUID();
        const indCode = body.industryCode || 'real-estate';
        const indName = indCode === 'real-estate' ? 'Real Estate' : 'Configurable Business Vertical';

        db.prepare(
          'INSERT INTO users (id, email, password_hash, full_name, title, avatar_initials, email_verified, two_factor_enabled, is_super_admin, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, ?)'
        ).run(
          userId,
          body.email.toLowerCase(),
          hashPassword(body.password),
          body.fullName,
          'Organization Owner',
          body.fullName.slice(0, 2).toUpperCase(),
          now
        );
        db.prepare('INSERT INTO organizations (id, name, slug, status, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)').run(
          orgId,
          body.organizationName,
          `org-${orgId.slice(0, 8)}`,
          'ACTIVE',
          now
        );
        db.prepare(
          'INSERT INTO workspaces (id, organization_id, name, slug, industry_code, industry_name, timezone, locale, currency, plan_code, emergency_kill_switch, is_demo, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)'
        ).run(
          wsId,
          orgId,
          `${body.organizationName} Workspace`,
          `ws-${wsId.slice(0, 8)}`,
          indCode,
          indName,
          'America/New_York',
          'en-US',
          'USD',
          'FREE_DEMO',
          'ACTIVE',
          now
        );
        db.prepare('INSERT INTO workspace_members (id, workspace_id, user_id, role, status, joined_at) VALUES (?, ?, ?, ?, ?, ?)').run(
          crypto.randomUUID(),
          wsId,
          userId,
          'ORG_OWNER',
          'ACTIVE',
          now
        );
        db.prepare('INSERT INTO industry_configs (workspace_id, config_json) VALUES (?, ?)').run(
          wsId,
          JSON.stringify({
            industryCode: indCode,
            industryName: indName,
            leadCategories: indCode === 'real-estate' ? ['BUYER', 'SELLER', 'INVESTOR'] : ['GENERAL_B2B'],
            customFields: [],
            scoringWeights: { dataCompleteness: 20, budgetFit: 20, locationFit: 20, readiness: 20, engagement: 20 },
            pipelineStages: ['New', 'Qualified', 'Proposal', 'Won'],
            outreachTemplates: [],
          })
        );
        db.prepare('INSERT INTO pipelines (id, workspace_id, data_json) VALUES (?, ?, ?)').run(
          crypto.randomUUID(),
          wsId,
          JSON.stringify({
            id: crypto.randomUUID(),
            workspaceId: wsId,
            name: 'Primary Acquisition Pipeline',
            verticalType: indCode === 'real-estate' ? 'BUYER' : 'GENERAL',
            stages: [
              { id: 'st-1', name: 'New', position: 1, color: '#64748B' },
              { id: 'st-2', name: 'Qualified', position: 2, color: '#6366F1' },
              { id: 'st-3', name: 'Proposal', position: 3, color: '#F59E0B' },
              { id: 'st-4', name: 'Won', position: 4, color: '#10B981' },
            ],
          })
        );

        const workspaces = getUserWorkspaces(userId);
        const accessToken = signJwt({ sub: userId, email: body.email.toLowerCase(), workspaceId: wsId });
        return json(res, 201, {
          accessToken,
          refreshToken: `refresh-${crypto.randomUUID()}`,
          expiresInSeconds: 28800,
          demoMode: true,
          user: {
            id: userId,
            email: body.email.toLowerCase(),
            fullName: body.fullName,
            title: 'Organization Owner',
            avatarInitials: body.fullName.slice(0, 2).toUpperCase(),
            emailVerified: true,
            twoFactorEnabled: false,
            isSuperAdmin: false,
            createdAt: now,
          },
          activeWorkspace: workspaces[0],
          workspaces,
        });
      }

      // All routes below require authentication
      const ctx = authenticate(req);
      if (!ctx) {
        return json(res, 401, { code: 'UNAUTHORIZED', message: 'Authentication required' });
      }

      // Auth: Me
      if (method === 'GET' && pathName === '/api/v1/auth/me') {
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(ctx.userId) as Record<string, unknown>;
        const workspaces = getUserWorkspaces(ctx.userId);
        const activeWorkspace = workspaces.find((w) => w.id === ctx.workspaceId) ?? workspaces[0];
        return json(res, 200, {
          accessToken: req.headers['authorization']!.slice(7),
          refreshToken: 'active-session',
          expiresInSeconds: 28800,
          demoMode: true,
          user: {
            id: String(user.id),
            email: String(user.email),
            fullName: String(user.full_name),
            title: String(user.title),
            avatarInitials: String(user.avatar_initials),
            emailVerified: Boolean(user.email_verified),
            twoFactorEnabled: Boolean(user.two_factor_enabled),
            isSuperAdmin: Boolean(user.is_super_admin),
            createdAt: String(user.created_at),
          },
          activeWorkspace,
          workspaces,
        });
      }

      // Auth: Switch Workspace (validates membership!)
      if (method === 'POST' && pathName === '/api/v1/auth/switch-workspace') {
        const body = await readJson<{ workspaceId?: string }>(req);
        const workspaces = getUserWorkspaces(ctx.userId);
        const target = workspaces.find((w) => w.id === body.workspaceId);
        if (!target) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'You do not belong to the requested workspace' });
        }
        const accessToken = signJwt({ sub: ctx.userId, email: ctx.email, workspaceId: target.id });
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(ctx.userId) as Record<string, unknown>;
        return json(res, 200, {
          accessToken,
          refreshToken: `refresh-${crypto.randomUUID()}`,
          expiresInSeconds: 28800,
          demoMode: true,
          user: {
            id: String(user.id),
            email: String(user.email),
            fullName: String(user.full_name),
            title: String(user.title),
            avatarInitials: String(user.avatar_initials),
            emailVerified: Boolean(user.email_verified),
            twoFactorEnabled: Boolean(user.two_factor_enabled),
            isSuperAdmin: Boolean(user.is_super_admin),
            createdAt: String(user.created_at),
          },
          activeWorkspace: target,
          workspaces,
        });
      }

      // Leads List
      if (method === 'GET' && pathName === '/api/v1/leads') {
        const rows = db.prepare('SELECT data_json FROM leads WHERE workspace_id = ? ORDER BY updated_at DESC').all(ctx.workspaceId) as Array<{ data_json: string }>;
        let items = rows.map((r) => JSON.parse(r.data_json) as Lead);
        const search = url.searchParams.get('search')?.toLowerCase();
        const category = url.searchParams.get('category');
        const stage = url.searchParams.get('stage');
        if (search) {
          items = items.filter(
            (l) =>
              l.fullName.toLowerCase().includes(search) ||
              (l.email ?? '').toLowerCase().includes(search) ||
              (l.aiSummary ?? '').toLowerCase().includes(search)
          );
        }
        if (category && category !== 'ALL') items = items.filter((l) => l.category === category);
        if (stage && stage !== 'ALL') items = items.filter((l) => l.stage === stage);
        const page = Number(url.searchParams.get('page') || 1);
        const pageSize = Number(url.searchParams.get('pageSize') || 50);
        return json(res, 200, {
          items: items.slice((page - 1) * pageSize, page * pageSize),
          total: items.length,
          page,
          pageSize,
        });
      }

      // Create Lead
      if (method === 'POST' && pathName === '/api/v1/leads') {
        if (!hasPermission(ctx, 'LEADS_WRITE')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'LEADS_WRITE permission required' });
        }
        const body = await readJson<Partial<Lead>>(req);
        if (!body.fullName || !body.category) {
          return json(res, 400, { code: 'VALIDATION_ERROR', message: 'fullName and category are required' });
        }
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const baseLead: Lead = {
          id,
          workspaceId: ctx.workspaceId,
          fullName: body.fullName,
          email: body.email ?? null,
          phone: body.phone ?? null,
          companyName: body.companyName ?? null,
          category: body.category,
          stage: body.stage ?? 'NEW',
          industryCode: body.industryCode ?? 'real-estate',
          sourceType: body.sourceType ?? 'MANUAL',
          sourceAttribution: body.sourceAttribution ?? 'Manual Entry',
          dataConfidence: body.dataConfidence ?? 75,
          lastVerifiedAt: now,
          assignedAgentId: ctx.userId,
          assignedAgentName: ctx.fullName,
          contactPreferences: body.contactPreferences ?? ['EMAIL'],
          consentStatus: body.consentStatus ?? 'PENDING',
          consentSource: body.consentSource ?? 'Manual CRM Entry',
          consentTimestamp: body.consentStatus === 'GRANTED' ? now : null,
          doNotContact: Boolean(body.doNotContact),
          tags: body.tags ?? [],
          customFields: body.customFields ?? {},
          buyerProfile: body.buyerProfile ?? null,
          sellerProfile: body.sellerProfile ?? null,
          score: {} as Lead['score'],
          aiSummary: body.aiSummary ?? null,
          isDemo: true,
          createdAt: now,
          updatedAt: now,
        };
        baseLead.score = scoreLeadDeterministically(baseLead);
        db.prepare(
          'INSERT INTO leads (id, workspace_id, data_json, email_lower, stage, category, do_not_contact, is_demo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)'
        ).run(
          id,
          ctx.workspaceId,
          JSON.stringify(baseLead),
          baseLead.email ? baseLead.email.toLowerCase() : null,
          baseLead.stage,
          baseLead.category,
          baseLead.doNotContact ? 1 : 0,
          now,
          now
        );
        logAudit(ctx.workspaceId, ctx.email, 'LEAD_CREATED', 'LEAD', id);
        return json(res, 201, baseLead);
      }

      // CSV Import
      if (method === 'POST' && pathName === '/api/v1/leads/import-csv') {
        if (!hasPermission(ctx, 'DISCOVERY_RUN')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'DISCOVERY_RUN permission required' });
        }
        const body = await readJson<{ rows?: Array<Record<string, string>> }>(req);
        const rows = body.rows ?? [];
        const existingRows = db.prepare('SELECT email_lower FROM leads WHERE workspace_id = ? AND email_lower IS NOT NULL').all(ctx.workspaceId) as Array<{ email_lower: string }>;
        const existingEmails = new Set(existingRows.map((r) => r.email_lower));
        const imported: Lead[] = [];
        const errors: Array<{ row: number; message: string }> = [];
        let duplicateCount = 0;
        const now = new Date().toISOString();

        rows.forEach((row, index) => {
          const fullName = row.fullName || row.name || row.full_name;
          const email = row.email?.trim() || null;
          if (!fullName) {
            errors.push({ row: index + 1, message: 'Missing fullName' });
            return;
          }
          if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            errors.push({ row: index + 1, message: `Invalid email format: ${email}` });
            return;
          }
          if (email && existingEmails.has(email.toLowerCase())) {
            duplicateCount++;
            return;
          }
          if (email) existingEmails.add(email.toLowerCase());
          const id = crypto.randomUUID();
          const lead: Lead = {
            id,
            workspaceId: ctx.workspaceId,
            fullName,
            email,
            phone: row.phone ?? null,
            companyName: row.company ?? null,
            category: (row.category as Lead['category']) || 'BUYER',
            stage: 'NEW',
            industryCode: 'real-estate',
            sourceType: 'CSV_IMPORT',
            sourceAttribution: 'User CSV Upload',
            dataConfidence: email && row.phone ? 84 : 64,
            lastVerifiedAt: now,
            assignedAgentId: ctx.userId,
            assignedAgentName: ctx.fullName,
            contactPreferences: ['EMAIL'],
            consentStatus: row.consentStatus === 'GRANTED' ? 'GRANTED' : 'PENDING',
            consentSource: 'CSV Import Mapping',
            consentTimestamp: row.consentStatus === 'GRANTED' ? now : null,
            doNotContact: false,
            tags: ['csv-import'],
            customFields: {},
            buyerProfile: row.location ? { preferredLocation: row.location, propertyType: row.propertyType || 'Single Family' } : null,
            sellerProfile: null,
            score: {} as Lead['score'],
            aiSummary: `Imported via CSV (${row.location || 'location pending'}).`,
            isDemo: true,
            createdAt: now,
            updatedAt: now,
          };
          lead.score = scoreLeadDeterministically(lead);
          db.prepare(
            'INSERT INTO leads (id, workspace_id, data_json, email_lower, stage, category, do_not_contact, is_demo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?, ?)'
          ).run(id, ctx.workspaceId, JSON.stringify(lead), email ? email.toLowerCase() : null, lead.stage, lead.category, now, now);
          imported.push(lead);
        });

        return json(res, 200, { importedCount: imported.length, duplicateCount, errors, leads: imported });
      }

      // Single Lead GET / PATCH / Notes / Score / Unsubscribe
      const leadMatch = pathName.match(/^\/api\/v1\/leads\/([^/]+)(?:\/(notes|score|unsubscribe))?$/);
      if (leadMatch) {
        const [, leadId, subAction] = leadMatch;
        const row = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(leadId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) {
          return json(res, 404, { code: 'NOT_FOUND', message: 'Lead not found in active workspace' });
        }
        const lead = JSON.parse(row.data_json) as Lead;

        if (method === 'GET' && !subAction) {
          const activities = (db.prepare('SELECT data_json FROM lead_activities WHERE lead_id = ? AND workspace_id = ? ORDER BY created_at DESC').all(leadId, ctx.workspaceId) as Array<{ data_json: string }>).map((a) => JSON.parse(a.data_json));
          const approvals = (db.prepare('SELECT data_json FROM approval_requests WHERE lead_id = ? AND workspace_id = ? ORDER BY created_at DESC').all(leadId, ctx.workspaceId) as Array<{ data_json: string }>).map((a) => JSON.parse(a.data_json));
          const deals = (db.prepare('SELECT data_json FROM deals WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((d) => JSON.parse(d.data_json) as Deal).filter((d) => d.leadId === leadId);
          return json(res, 200, { lead, activities, approvals, deals });
        }

        if (method === 'PATCH' && !subAction) {
          if (!hasPermission(ctx, 'LEADS_WRITE')) {
            return json(res, 403, { code: 'FORBIDDEN', message: 'LEADS_WRITE permission required' });
          }
          const patch = await readJson<Partial<Lead>>(req);
          const updated: Lead = { ...lead, ...patch, id: lead.id, workspaceId: ctx.workspaceId, updatedAt: new Date().toISOString() };
          updated.score = scoreLeadDeterministically(updated);
          db.prepare('UPDATE leads SET data_json = ?, stage = ?, category = ?, do_not_contact = ?, updated_at = ? WHERE id = ? AND workspace_id = ?')
            .run(JSON.stringify(updated), updated.stage, updated.category, updated.doNotContact ? 1 : 0, updated.updatedAt, leadId, ctx.workspaceId);
          return json(res, 200, updated);
        }

        if (method === 'POST' && subAction === 'notes') {
          if (!hasPermission(ctx, 'LEADS_WRITE')) {
            return json(res, 403, { code: 'FORBIDDEN', message: 'LEADS_WRITE permission required' });
          }
          const body = await readJson<{ content?: string }>(req);
          const act = {
            id: crypto.randomUUID(),
            leadId,
            type: 'NOTE',
            title: 'Advisor Note Added',
            description: body.content ?? '',
            actorName: ctx.fullName,
            executionMode: 'DEMO',
            createdAt: new Date().toISOString(),
          };
          db.prepare('INSERT INTO lead_activities (id, workspace_id, lead_id, data_json, created_at) VALUES (?, ?, ?, ?, ?)').run(
            act.id, ctx.workspaceId, leadId, JSON.stringify(act), act.createdAt
          );
          return json(res, 201, act);
        }

        if (method === 'POST' && subAction === 'score') {
          if (!hasPermission(ctx, 'LEADS_WRITE')) {
            return json(res, 403, { code: 'FORBIDDEN', message: 'LEADS_WRITE permission required' });
          }
          const body = await readJson<{ overallScore?: number; reason?: string }>(req);
          const recomputed = scoreLeadDeterministically(lead);
          if (typeof body.overallScore === 'number') {
            recomputed.overallScore = Math.max(0, Math.min(100, body.overallScore));
            recomputed.humanOverridden = true;
            recomputed.overrideReason = body.reason || 'Human advisor override';
            recomputed.priority = recomputed.overallScore >= 82 ? 'HOT' : recomputed.overallScore >= 68 ? 'WARM' : 'NURTURE';
          }
          lead.score = recomputed;
          lead.updatedAt = new Date().toISOString();
          db.prepare('UPDATE leads SET data_json = ?, updated_at = ? WHERE id = ? AND workspace_id = ?')
            .run(JSON.stringify(lead), lead.updatedAt, leadId, ctx.workspaceId);
          return json(res, 200, lead);
        }

        if (method === 'POST' && subAction === 'unsubscribe') {
          if (!hasPermission(ctx, 'LEADS_WRITE')) {
            return json(res, 403, { code: 'FORBIDDEN', message: 'LEADS_WRITE permission required' });
          }
          const body = await readJson<{ reason?: string }>(req);
          lead.consentStatus = 'UNSUBSCRIBED';
          lead.doNotContact = true;
          lead.updatedAt = new Date().toISOString();
          lead.score = scoreLeadDeterministically(lead);
          db.prepare('UPDATE leads SET data_json = ?, do_not_contact = 1, updated_at = ? WHERE id = ? AND workspace_id = ?')
            .run(JSON.stringify(lead), lead.updatedAt, leadId, ctx.workspaceId);
          if (lead.email) {
            db.prepare('INSERT OR IGNORE INTO suppression_records (id, workspace_id, lead_id, channel, identifier_value, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
              .run(crypto.randomUUID(), ctx.workspaceId, lead.id, 'ALL', lead.email.toLowerCase(), body.reason || 'Unsubscribed', lead.updatedAt);
          }
          logAudit(ctx.workspaceId, ctx.email, 'LEAD_UNSUBSCRIBED', 'LEAD', lead.id);
          return json(res, 200, lead);
        }
      }

      // Discovery Search & Import
      if (method === 'POST' && pathName === '/api/v1/discovery/search') {
        if (!hasPermission(ctx, 'DISCOVERY_RUN')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'DISCOVERY_RUN permission required' });
        }
        const criteria = await readJson<DiscoverySearchRequest>(req);
        const existing = db.prepare('SELECT email_lower FROM leads WHERE workspace_id = ? AND email_lower IS NOT NULL').all(ctx.workspaceId) as Array<{ email_lower: string }>;
        const candidates = discoveryProvider.search(criteria, new Set(existing.map((e) => e.email_lower)));
        const now = new Date().toISOString();
        const ins = db.prepare('INSERT OR REPLACE INTO discovery_candidates (id, workspace_id, data_json, created_at) VALUES (?, ?, ?, ?)');
        for (const c of candidates) {
          ins.run(c.id, ctx.workspaceId, JSON.stringify(c), now);
        }
        return json(res, 200, { jobId: crypto.randomUUID(), mode: 'DEMO', candidates });
      }

      const discMatch = pathName.match(/^\/api\/v1\/discovery\/candidates\/([^/]+)\/import$/);
      if (method === 'POST' && discMatch) {
        if (!hasPermission(ctx, 'DISCOVERY_RUN')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'DISCOVERY_RUN permission required' });
        }
        const candidateId = discMatch[1];
        const row = db.prepare('SELECT data_json FROM discovery_candidates WHERE id = ? AND workspace_id = ?').get(candidateId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) return json(res, 404, { code: 'NOT_FOUND', message: 'Discovery candidate not found' });
        const c = JSON.parse(row.data_json);
        const now = new Date().toISOString();
        const leadId = crypto.randomUUID();
        const lead: Lead = {
          id: leadId,
          workspaceId: ctx.workspaceId,
          fullName: c.fullName,
          email: c.email,
          phone: c.phone,
          companyName: null,
          category: c.category,
          stage: 'NEW',
          industryCode: 'real-estate',
          sourceType: 'DEMO_SYNTHETIC',
          sourceAttribution: c.sourceAttribution,
          dataConfidence: c.dataConfidence,
          lastVerifiedAt: c.lastVerifiedAt,
          assignedAgentId: ctx.userId,
          assignedAgentName: ctx.fullName,
          contactPreferences: ['EMAIL'],
          consentStatus: 'PENDING',
          consentSource: 'Discovery Import (Verify Consent Before Outreach)',
          consentTimestamp: null,
          doNotContact: false,
          tags: ['discovery-demo'],
          customFields: {},
          buyerProfile: c.category === 'BUYER' ? { preferredLocation: `${c.area}, ${c.city}`, propertyType: c.propertyType } : null,
          sellerProfile: c.category === 'SELLER' ? { propertyLocation: `${c.area}, ${c.city}`, propertyType: c.propertyType } : null,
          score: {} as Lead['score'],
          aiSummary: c.notes,
          isDemo: true,
          createdAt: now,
          updatedAt: now,
        };
        lead.score = scoreLeadDeterministically(lead);
        db.prepare('INSERT INTO leads (id, workspace_id, data_json, email_lower, stage, category, do_not_contact, is_demo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?, ?)')
          .run(leadId, ctx.workspaceId, JSON.stringify(lead), lead.email ? lead.email.toLowerCase() : null, lead.stage, lead.category, now, now);
        return json(res, 201, lead);
      }

      // Approvals Queue
      if (method === 'GET' && pathName === '/api/v1/approvals') {
        const rows = db.prepare('SELECT data_json FROM approval_requests WHERE workspace_id = ? ORDER BY created_at DESC').all(ctx.workspaceId) as Array<{ data_json: string }>;
        let items = rows.map((r) => JSON.parse(r.data_json) as ApprovalRequest);
        const statusFilter = url.searchParams.get('status');
        if (statusFilter && statusFilter !== 'ALL') {
          items = items.filter((a) => a.status === statusFilter);
        }
        return json(res, 200, { items });
      }

      // Create Approval Draft (Never auto-approves!)
      if (method === 'POST' && pathName === '/api/v1/approvals') {
        if (!hasPermission(ctx, 'EMAILS_WRITE') && !hasPermission(ctx, 'CALLS_WRITE')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'Write permission required to create outbound drafts' });
        }
        const body = await readJson<{
          leadId?: string;
          channel?: ChannelType;
          actionType?: ApprovalRequest['actionType'];
          recipientAddress?: string;
          subject?: string;
          content?: string;
          aiRationale?: string;
        }>(req);
        if (!body.leadId || !body.channel || !body.recipientAddress || !body.content) {
          return json(res, 400, { code: 'VALIDATION_ERROR', message: 'leadId, channel, recipientAddress, and content are required' });
        }
        const leadRow = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(body.leadId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!leadRow) return json(res, 404, { code: 'NOT_FOUND', message: 'Lead not found in workspace' });
        const lead = JSON.parse(leadRow.data_json) as Lead;

        const now = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        const id = crypto.randomUUID();
        const payloadHash = computePayloadHash({
          workspaceId: ctx.workspaceId,
          leadId: lead.id,
          channel: body.channel,
          recipientAddress: body.recipientAddress,
          subject: body.subject ?? null,
          content: body.content,
        });

        const riskWarnings: string[] = [];
        if (lead.doNotContact || lead.consentStatus === 'UNSUBSCRIBED') {
          riskWarnings.push('CRITICAL: Lead is unsubscribed / Do-Not-Contact. Execution will be blocked.');
        } else if (lead.consentStatus !== 'GRANTED') {
          riskWarnings.push(`Consent status is ${lead.consentStatus}; confirm consent before approving.`);
        }

        const item: ApprovalRequest = {
          id,
          workspaceId: ctx.workspaceId,
          leadId: lead.id,
          leadName: lead.fullName,
          actionType: body.actionType ?? 'EMAIL_SEND',
          channel: body.channel,
          recipientAddress: body.recipientAddress,
          contactSource: lead.sourceAttribution,
          consentStatus: lead.consentStatus,
          suppressionBlocked: lead.doNotContact || lead.consentStatus === 'UNSUBSCRIBED',
          subject: body.subject ?? null,
          content: body.content,
          aiRationale: body.aiRationale ?? 'Human-submitted draft awaiting explicit review.',
          riskWarnings,
          payloadHash,
          payloadVersion: 1,
          status: 'PENDING',
          requestedByName: ctx.fullName,
          approvedByName: null,
          decisionComment: null,
          expiresAt,
          createdAt: now,
          updatedAt: now,
          executedAt: null,
          executionMode: 'DEMO',
          providerResult: null,
        };
        db.prepare('INSERT INTO approval_requests (id, workspace_id, lead_id, status, payload_hash, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, ctx.workspaceId, lead.id, 'PENDING', payloadHash, JSON.stringify(item), now, now);
        logAudit(ctx.workspaceId, ctx.email, 'APPROVAL_REQUESTED', 'APPROVAL', id);
        return json(res, 201, item);
      }

      // Edit / Decide / Execute Approval
      const approvalMatch = pathName.match(/^\/api\/v1\/approvals\/([^/]+)(?:\/(decide|execute))?$/);
      if (approvalMatch) {
        const [, appId, action] = approvalMatch;
        const row = db.prepare('SELECT data_json FROM approval_requests WHERE id = ? AND workspace_id = ?').get(appId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) return json(res, 404, { code: 'NOT_FOUND', message: 'Approval request not found in workspace' });
        const app = JSON.parse(row.data_json) as ApprovalRequest;

        // PATCH: Editing recipient, channel, subject, or content invalidates prior approval
        if (method === 'PATCH' && !action) {
          if (!hasPermission(ctx, 'EMAILS_WRITE') && !hasPermission(ctx, 'CALLS_WRITE')) {
            return json(res, 403, { code: 'FORBIDDEN', message: 'Write permission required to edit approval payload' });
          }
          const body = await readJson<{ recipientAddress?: string; channel?: ChannelType; subject?: string; content?: string }>(req);
          const nextRecipient = body.recipientAddress ?? app.recipientAddress;
          const nextChannel = body.channel ?? app.channel;
          const nextSubject = body.subject !== undefined ? body.subject : app.subject;
          const nextContent = body.content ?? app.content;
          const nextHash = computePayloadHash({
            workspaceId: ctx.workspaceId,
            leadId: app.leadId,
            channel: nextChannel,
            recipientAddress: nextRecipient,
            subject: nextSubject,
            content: nextContent,
          });
          const payloadChanged = nextHash !== app.payloadHash;
          app.recipientAddress = nextRecipient;
          app.channel = nextChannel;
          app.subject = nextSubject;
          app.content = nextContent;
          if (payloadChanged) {
            app.payloadHash = nextHash;
            app.payloadVersion += 1;
            if (app.status === 'APPROVED') {
              app.status = 'INVALIDATED';
              app.approvedByName = null;
              app.decisionComment = 'Approval automatically invalidated because payload/recipient/channel changed.';
            }
          }
          app.updatedAt = new Date().toISOString();
          db.prepare('UPDATE approval_requests SET status = ?, payload_hash = ?, data_json = ?, updated_at = ? WHERE id = ? AND workspace_id = ?')
            .run(app.status, app.payloadHash, JSON.stringify(app), app.updatedAt, appId, ctx.workspaceId);
          logAudit(ctx.workspaceId, ctx.email, payloadChanged ? 'APPROVAL_PAYLOAD_EDITED_INVALIDATED' : 'APPROVAL_VIEWED', 'APPROVAL', appId);
          return json(res, 200, app);
        }

        // POST /decide
        if (method === 'POST' && action === 'decide') {
          if (!hasPermission(ctx, 'APPROVALS_DECIDE')) {
            return json(res, 403, { code: 'FORBIDDEN', message: 'Role lacks APPROVALS_DECIDE permission' });
          }
          const body = await readJson<{ decision?: 'APPROVE' | 'REJECT'; comment?: string }>(req);
          if (body.decision !== 'APPROVE' && body.decision !== 'REJECT') {
            return json(res, 400, { code: 'VALIDATION_ERROR', message: 'decision must be APPROVE or REJECT' });
          }
          app.status = body.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
          app.approvedByName = ctx.fullName;
          app.decisionComment = body.comment ?? (body.decision === 'APPROVE' ? 'Explicit human approval granted' : 'Rejected by reviewer');
          app.updatedAt = new Date().toISOString();
          db.prepare('UPDATE approval_requests SET status = ?, data_json = ?, updated_at = ? WHERE id = ? AND workspace_id = ?')
            .run(app.status, JSON.stringify(app), app.updatedAt, appId, ctx.workspaceId);
          logAudit(ctx.workspaceId, ctx.email, `APPROVAL_${app.status}`, 'APPROVAL', appId);
          return json(res, 200, app);
        }

        // POST /execute
        if (method === 'POST' && action === 'execute') {
          if (!hasPermission(ctx, 'OUTBOUND_EXECUTE')) {
            return json(res, 403, { code: 'FORBIDDEN', message: 'Role lacks OUTBOUND_EXECUTE permission' });
          }
          const idemKey = String(req.headers['idempotency-key'] || '');
          if (!idemKey) {
            return json(res, 400, { code: 'MISSING_IDEMPOTENCY_KEY', message: 'Idempotency-Key header is required' });
          }

          // Duplicate execution guard
          const existingExec = db.prepare('SELECT * FROM action_executions WHERE workspace_id = ? AND (idempotency_key = ? OR approval_id = ?)').get(ctx.workspaceId, idemKey, appId);
          if (existingExec) {
            return json(res, 409, { code: 'DUPLICATE_EXECUTION', message: 'Duplicate outbound execution blocked by idempotency guard' });
          }

          if (app.status !== 'APPROVED') {
            return json(res, 409, { code: 'NOT_APPROVED', message: `Execution blocked: approval status is ${app.status}` });
          }
          if (Date.now() > Date.parse(app.expiresAt)) {
            app.status = 'EXPIRED';
            db.prepare('UPDATE approval_requests SET status = ?, data_json = ? WHERE id = ?').run('EXPIRED', JSON.stringify(app), appId);
            return json(res, 409, { code: 'APPROVAL_EXPIRED', message: 'Execution blocked: approval has expired' });
          }

          const currentHash = computePayloadHash({
            workspaceId: ctx.workspaceId,
            leadId: app.leadId,
            channel: app.channel,
            recipientAddress: app.recipientAddress,
            subject: app.subject,
            content: app.content,
          });
          if (currentHash !== app.payloadHash) {
            app.status = 'INVALIDATED';
            db.prepare('UPDATE approval_requests SET status = ?, data_json = ? WHERE id = ?').run('INVALIDATED', JSON.stringify(app), appId);
            return json(res, 409, { code: 'PAYLOAD_HASH_MISMATCH', message: 'Execution blocked: payload hash mismatch' });
          }

          const ws = db.prepare('SELECT emergency_kill_switch FROM workspaces WHERE id = ?').get(ctx.workspaceId) as { emergency_kill_switch: number };
          if (ws?.emergency_kill_switch) {
            return json(res, 423, { code: 'KILL_SWITCH_ACTIVE', message: 'Execution blocked by workspace emergency kill switch' });
          }

          // Recheck consent & suppression immediately before dispatch
          const leadRow = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(app.leadId, ctx.workspaceId) as { data_json: string };
          const lead = JSON.parse(leadRow.data_json) as Lead;
          const suppressed = db.prepare('SELECT id FROM suppression_records WHERE workspace_id = ? AND LOWER(identifier_value) = LOWER(?)').get(ctx.workspaceId, app.recipientAddress);
          if (lead.doNotContact || lead.consentStatus === 'UNSUBSCRIBED' || lead.consentStatus === 'DO_NOT_CONTACT' || suppressed) {
            return json(res, 403, { code: 'SUPPRESSED_RECIPIENT', message: 'Execution blocked: recipient is unsubscribed or suppressed' });
          }

          // Optional test failure trigger when subject includes [SIMULATE_PROVIDER_FAILURE]
          const dispatch = app.subject?.includes('[SIMULATE_PROVIDER_FAILURE]')
            ? { success: false, simulated: true, providerName: 'SimulatedFailingProvider', providerMessageId: `fail-${Date.now()}`, detail: 'FAILED: Simulated provider outage.' }
            : app.channel === 'CALL'
              ? telephonyProvider.placeCall(app.recipientAddress, app.content)
              : emailProvider.send(app.recipientAddress, app.subject, app.content);

          const now = new Date().toISOString();
          db.prepare('INSERT INTO action_executions (id, workspace_id, approval_id, idempotency_key, execution_mode, provider_name, status, provider_message_id, executed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(crypto.randomUUID(), ctx.workspaceId, appId, idemKey, 'DEMO', dispatch.providerName, dispatch.success ? 'COMPLETED' : 'FAILED', dispatch.providerMessageId, now);

          if (dispatch.success && app.channel === 'EMAIL') {
            db.prepare('INSERT INTO demo_outbox (id, workspace_id, lead_id, channel, recipient, subject, body, provider_message_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
              .run(crypto.randomUUID(), ctx.workspaceId, app.leadId, app.channel, app.recipientAddress, app.subject, app.content, dispatch.providerMessageId, now);
          }

          app.status = dispatch.success ? 'COMPLETED' : 'FAILED';
          app.executedAt = now;
          app.updatedAt = now;
          app.executionMode = 'DEMO';
          app.providerResult = dispatch.detail;
          db.prepare('UPDATE approval_requests SET status = ?, data_json = ?, updated_at = ? WHERE id = ? AND workspace_id = ?')
            .run(app.status, JSON.stringify(app), now, appId, ctx.workspaceId);
          logAudit(ctx.workspaceId, ctx.email, `OUTBOUND_${app.status}_DEMO`, 'APPROVAL', appId);
          return json(res, dispatch.success ? 200 : 502, app);
        }
      }

      // AI Email Studio Draft
      if (method === 'POST' && pathName === '/api/v1/agents/email-draft') {
        const body = await readJson<{ leadId?: string; tone?: 'FORMAL' | 'PROFESSIONAL' | 'FRIENDLY'; goal?: string }>(req);
        if (!body.leadId) return json(res, 400, { code: 'VALIDATION_ERROR', message: 'leadId is required' });
        const leadRow = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(body.leadId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!leadRow) return json(res, 404, { code: 'NOT_FOUND', message: 'Lead not found' });
        const lead = JSON.parse(leadRow.data_json) as Lead;

        const draft = await aiProvider.generateEmailDraft({
          lead,
          tone: body.tone ?? 'PROFESSIONAL',
          goal: body.goal || 'schedule an introductory consultation',
        });
        const runId = crypto.randomUUID();
        const now = new Date().toISOString();
        const run: AgentRun = {
          id: runId,
          workspaceId: ctx.workspaceId,
          agentType: 'OUTREACH_WRITER_AGENT',
          provider: draft.provider,
          promptVersion: 'v1.2.0',
          status: 'COMPLETED',
          inputSummary: `Draft ${body.tone ?? 'PROFESSIONAL'} email for ${lead.fullName}`,
          outputJson: { subject: draft.subject, missingDataWarnings: draft.missingDataWarnings },
          tokenBudget: 4000,
          tokensUsed: 210,
          durationMs: 28,
          isSimulated: true,
          createdAt: now,
        };
        db.prepare('INSERT INTO agent_runs (id, workspace_id, data_json, created_at) VALUES (?, ?, ?, ?)').run(runId, ctx.workspaceId, JSON.stringify(run), now);
        return json(res, 200, { ...draft, agentRunId: runId });
      }

      // Run Specialist AI Agent
      if (method === 'POST' && pathName === '/api/v1/agents/run') {
        const body = await readJson<{ agentType?: AgentRun['agentType']; leadId?: string; promptInput?: string }>(req);
        if (!body.agentType) return json(res, 400, { code: 'VALIDATION_ERROR', message: 'agentType required' });
        let lead: Lead | undefined;
        if (body.leadId) {
          const row = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(body.leadId, ctx.workspaceId) as { data_json: string } | undefined;
          if (row) lead = JSON.parse(row.data_json) as Lead;
        }
        const result = aiProvider.runSpecialistAgent({ agentType: body.agentType, lead, promptInput: body.promptInput });
        const now = new Date().toISOString();
        const run: AgentRun = {
          id: crypto.randomUUID(),
          workspaceId: ctx.workspaceId,
          agentType: body.agentType,
          provider: 'LocalMockAIProvider',
          promptVersion: 'v1.2.0',
          status: 'COMPLETED',
          inputSummary: body.promptInput || `${body.agentType} run`,
          outputJson: result.outputJson,
          tokenBudget: 4000,
          tokensUsed: result.tokensUsed,
          durationMs: 31,
          isSimulated: true,
          createdAt: now,
        };
        db.prepare('INSERT INTO agent_runs (id, workspace_id, data_json, created_at) VALUES (?, ?, ?, ?)').run(run.id, ctx.workspaceId, JSON.stringify(run), now);
        return json(res, 200, run);
      }

      if (method === 'GET' && pathName === '/api/v1/agents/runs') {
        const rows = db.prepare('SELECT data_json FROM agent_runs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 50').all(ctx.workspaceId) as Array<{ data_json: string }>;
        return json(res, 200, { items: rows.map((r) => JSON.parse(r.data_json)) });
      }

      // Conversations & Simulated Reply
      if (method === 'GET' && pathName === '/api/v1/conversations') {
        const rows = db.prepare('SELECT data_json FROM conversations WHERE workspace_id = ? ORDER BY last_message_at DESC').all(ctx.workspaceId) as Array<{ data_json: string }>;
        return json(res, 200, { items: rows.map((r) => JSON.parse(r.data_json)) });
      }

      if (method === 'POST' && pathName === '/api/v1/conversations/simulate-reply') {
        const body = await readJson<{ leadId?: string; body?: string; channel?: ChannelType }>(req);
        if (!body.leadId || !body.body) {
          return json(res, 400, { code: 'VALIDATION_ERROR', message: 'leadId and body required' });
        }
        const leadRow = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(body.leadId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!leadRow) return json(res, 404, { code: 'NOT_FOUND', message: 'Lead not found' });
        const lead = JSON.parse(leadRow.data_json) as Lead;
        const intel = classifyReplyIntent(body.body);
        const now = new Date().toISOString();

        if (intel.shouldSuppress) {
          lead.consentStatus = 'UNSUBSCRIBED';
          lead.doNotContact = true;
          db.prepare('UPDATE leads SET data_json = ?, do_not_contact = 1, updated_at = ? WHERE id = ?').run(JSON.stringify(lead), now, lead.id);
          if (lead.email) {
            db.prepare('INSERT OR IGNORE INTO suppression_records (id, workspace_id, lead_id, channel, identifier_value, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
              .run(crypto.randomUUID(), ctx.workspaceId, lead.id, 'ALL', lead.email.toLowerCase(), 'Opt-out detected in simulated reply', now);
          }
        }

        const existingRow = db.prepare('SELECT id, data_json FROM conversations WHERE lead_id = ? AND workspace_id = ?').get(lead.id, ctx.workspaceId) as { id: string; data_json: string } | undefined;
        let thread: ConversationThread;
        if (existingRow) {
          thread = JSON.parse(existingRow.data_json) as ConversationThread;
          thread.messages.push({
            id: crypto.randomUUID(),
            threadId: thread.id,
            direction: 'INBOUND',
            channel: body.channel ?? 'EMAIL',
            sender: lead.email ?? lead.fullName,
            recipient: ctx.email,
            subject: thread.subject,
            body: body.body,
            status: 'DELIVERED',
            isSimulated: true,
            createdAt: now,
          });
          thread.intentClassification = intel.intent;
          thread.suggestedReply = intel.suggestedReply;
          thread.unreadCount += 1;
          thread.lastMessageAt = now;
          db.prepare('UPDATE conversations SET data_json = ?, last_message_at = ? WHERE id = ?').run(JSON.stringify(thread), now, thread.id);
        } else {
          const threadId = crypto.randomUUID();
          thread = {
            id: threadId,
            workspaceId: ctx.workspaceId,
            leadId: lead.id,
            leadName: lead.fullName,
            channel: body.channel ?? 'EMAIL',
            subject: `Conversation with ${lead.fullName} (DEMO)`,
            status: 'NEEDS_REVIEW',
            unreadCount: 1,
            assignedToName: ctx.fullName,
            aiSummary: `Reply received: ${intel.intent}`,
            intentClassification: intel.intent,
            suggestedReply: intel.suggestedReply,
            labels: ['DEMO'],
            isSimulated: true,
            lastMessageAt: now,
            messages: [
              {
                id: crypto.randomUUID(),
                threadId,
                direction: 'INBOUND',
                channel: body.channel ?? 'EMAIL',
                sender: lead.email ?? lead.fullName,
                recipient: ctx.email,
                subject: `Conversation with ${lead.fullName} (DEMO)`,
                body: body.body,
                status: 'DELIVERED',
                isSimulated: true,
                createdAt: now,
              },
            ],
          };
          db.prepare('INSERT INTO conversations (id, workspace_id, lead_id, data_json, last_message_at) VALUES (?, ?, ?, ?, ?)').run(threadId, ctx.workspaceId, lead.id, JSON.stringify(thread), now);
        }
        return json(res, 200, thread);
      }

      // Calling Center
      if (method === 'GET' && pathName === '/api/v1/calls') {
        const rows = db.prepare('SELECT data_json FROM call_records WHERE workspace_id = ? ORDER BY created_at DESC').all(ctx.workspaceId) as Array<{ data_json: string }>;
        return json(res, 200, { items: rows.map((r) => JSON.parse(r.data_json)) });
      }

      if (method === 'POST' && pathName === '/api/v1/calls/prepare') {
        if (!hasPermission(ctx, 'CALLS_WRITE')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'CALLS_WRITE permission required' });
        }
        const body = await readJson<{ leadId?: string; scheduledAt?: string }>(req);
        if (!body.leadId) return json(res, 400, { code: 'VALIDATION_ERROR', message: 'leadId required' });
        const leadRow = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(body.leadId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!leadRow) return json(res, 404, { code: 'NOT_FOUND', message: 'Lead not found' });
        const lead = JSON.parse(leadRow.data_json) as Lead;

        const now = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        const script = `Hello ${lead.fullName}, this is ${ctx.fullName} from LeadPilot Advisory following up on your ${lead.category.toLowerCase()} inquiry. Is now a good time to review options? (DEMO SCRIPT — REQUIRES HUMAN APPROVAL)`;
        const phone = lead.phone || '+1-555-0199';
        const approvalId = crypto.randomUUID();
        const payloadHash = computePayloadHash({
          workspaceId: ctx.workspaceId,
          leadId: lead.id,
          channel: 'CALL',
          recipientAddress: phone,
          subject: `Outbound Call: ${lead.fullName}`,
          content: script,
        });

        const approval: ApprovalRequest = {
          id: approvalId,
          workspaceId: ctx.workspaceId,
          leadId: lead.id,
          leadName: lead.fullName,
          actionType: 'CALL_OUTBOUND',
          channel: 'CALL',
          recipientAddress: phone,
          contactSource: lead.sourceAttribution,
          consentStatus: lead.consentStatus,
          suppressionBlocked: lead.doNotContact || lead.consentStatus === 'UNSUBSCRIBED',
          subject: `Outbound Call: ${lead.fullName}`,
          content: script,
          aiRationale: 'Outbound call script generated with mandatory consent opener. Requires explicit approval.',
          riskWarnings: ['No real phone call will be placed in Local Demo mode.'],
          payloadHash,
          payloadVersion: 1,
          status: 'PENDING',
          requestedByName: ctx.fullName,
          approvedByName: null,
          decisionComment: null,
          expiresAt,
          createdAt: now,
          updatedAt: now,
          executedAt: null,
          executionMode: 'DEMO',
          providerResult: null,
        };
        db.prepare('INSERT INTO approval_requests (id, workspace_id, lead_id, status, payload_hash, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(approvalId, ctx.workspaceId, lead.id, 'PENDING', payloadHash, JSON.stringify(approval), now, now);

        const callId = crypto.randomUUID();
        const call = {
          id: callId,
          workspaceId: ctx.workspaceId,
          leadId: lead.id,
          leadName: lead.fullName,
          direction: 'OUTBOUND' as const,
          phoneNumber: phone,
          provider: 'LocalMockTelephonyProvider' as const,
          status: 'PENDING_APPROVAL' as const,
          durationSeconds: 0,
          script,
          transcript: null,
          aiSummary: 'Call script queued for human approval.',
          nextActionSuggestion: 'Approve call script in Human Approval Center prior to simulated dial.',
          outcome: null,
          consentMetadata: `Consent status: ${lead.consentStatus}`,
          approvalId,
          isSimulated: true,
          scheduledAt: body.scheduledAt ?? null,
          createdAt: now,
        };
        db.prepare('INSERT INTO call_records (id, workspace_id, lead_id, data_json, created_at) VALUES (?, ?, ?, ?, ?)').run(callId, ctx.workspaceId, lead.id, JSON.stringify(call), now);
        return json(res, 201, { call, approval });
      }

      // Pipelines, Deals & Properties
      if (method === 'GET' && pathName === '/api/v1/pipelines') {
        const pipelines = (db.prepare('SELECT data_json FROM pipelines WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json));
        const deals = (db.prepare('SELECT data_json FROM deals WHERE workspace_id = ? ORDER BY updated_at DESC').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json));
        const properties = (db.prepare('SELECT data_json FROM properties WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json));
        return json(res, 200, { pipelines, deals, properties });
      }

      if (method === 'POST' && pathName === '/api/v1/deals') {
        if (!hasPermission(ctx, 'DEALS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'DEALS_WRITE permission required' });
        const body = await readJson<{ title: string; leadId: string; pipelineId: string; stageId: string; value: number; probability?: number }>(req);
        const leadRow = db.prepare('SELECT data_json FROM leads WHERE id = ? AND workspace_id = ?').get(body.leadId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!leadRow) return json(res, 404, { code: 'NOT_FOUND', message: 'Lead not found' });
        const lead = JSON.parse(leadRow.data_json) as Lead;
        const pipeRow = db.prepare('SELECT data_json FROM pipelines WHERE id = ? AND workspace_id = ?').get(body.pipelineId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!pipeRow) return json(res, 404, { code: 'NOT_FOUND', message: 'Pipeline not found' });
        const pipe = JSON.parse(pipeRow.data_json);
        const stage = pipe.stages.find((s: { id: string; name: string }) => s.id === body.stageId) ?? pipe.stages[0];
        const now = new Date().toISOString();
        const deal: Deal = {
          id: crypto.randomUUID(),
          workspaceId: ctx.workspaceId,
          pipelineId: pipe.id,
          pipelineName: pipe.name,
          stageId: stage.id,
          stageName: stage.name,
          title: body.title,
          value: body.value,
          probability: body.probability ?? 40,
          expectedCloseDate: null,
          leadId: lead.id,
          leadName: lead.fullName,
          propertyId: null,
          propertyTitle: null,
          ownerName: ctx.fullName,
          winLossReason: null,
          isDemo: true,
          updatedAt: now,
        };
        db.prepare('INSERT INTO deals (id, workspace_id, data_json, updated_at) VALUES (?, ?, ?, ?)').run(deal.id, ctx.workspaceId, JSON.stringify(deal), now);
        return json(res, 201, deal);
      }

      const dealStageMatch = pathName.match(/^\/api\/v1\/deals\/([^/]+)\/stage$/);
      if (method === 'PATCH' && dealStageMatch) {
        if (!hasPermission(ctx, 'DEALS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'DEALS_WRITE permission required' });
        const dealId = dealStageMatch[1];
        const row = db.prepare('SELECT data_json FROM deals WHERE id = ? AND workspace_id = ?').get(dealId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) return json(res, 404, { code: 'NOT_FOUND', message: 'Deal not found' });
        const deal = JSON.parse(row.data_json) as Deal;
        const body = await readJson<{ stageId: string }>(req);
        const pipeRow = db.prepare('SELECT data_json FROM pipelines WHERE id = ? AND workspace_id = ?').get(deal.pipelineId, ctx.workspaceId) as { data_json: string };
        const pipe = JSON.parse(pipeRow.data_json);
        const stage = pipe.stages.find((s: { id: string; name: string }) => s.id === body.stageId);
        if (!stage) return json(res, 400, { code: 'INVALID_STAGE', message: 'Stage not found in pipeline' });
        deal.stageId = stage.id;
        deal.stageName = stage.name;
        deal.updatedAt = new Date().toISOString();
        db.prepare('UPDATE deals SET data_json = ?, updated_at = ? WHERE id = ? AND workspace_id = ?').run(JSON.stringify(deal), deal.updatedAt, dealId, ctx.workspaceId);
        return json(res, 200, deal);
      }

      // Campaigns
      if (method === 'GET' && pathName === '/api/v1/campaigns') {
        const rows = db.prepare('SELECT data_json FROM campaigns WHERE workspace_id = ? ORDER BY created_at DESC').all(ctx.workspaceId) as Array<{ data_json: string }>;
        return json(res, 200, { items: rows.map((r) => JSON.parse(r.data_json)) });
      }

      if (method === 'POST' && pathName === '/api/v1/campaigns') {
        if (!hasPermission(ctx, 'CAMPAIGNS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'CAMPAIGNS_WRITE permission required' });
        const body = await readJson<{ name: string; goal: string; targetCategory: Campaign['targetCategory']; channel: ChannelType; subjectTemplate: string; bodyTemplate: string }>(req);
        const now = new Date().toISOString();
        const campaign: Campaign = {
          id: crypto.randomUUID(),
          workspaceId: ctx.workspaceId,
          name: body.name,
          goal: body.goal,
          targetCategory: body.targetCategory || 'ALL',
          channel: body.channel || 'EMAIL',
          status: 'AWAITING_APPROVAL',
          timezone: 'America/New_York',
          quietHoursStart: '20:00',
          quietHoursEnd: '08:00',
          dailyLimit: 25,
          testMode: true,
          enrolledCount: 0,
          pendingApprovalCount: 0,
          simulatedSendCount: 0,
          liveSendCount: 0,
          steps: [
            {
              id: crypto.randomUUID(),
              stepOrder: 1,
              delayHours: 0,
              channel: body.channel || 'EMAIL',
              subjectTemplate: body.subjectTemplate,
              bodyTemplate: body.bodyTemplate,
              requiresHumanApproval: true,
            },
          ],
          createdAt: now,
        };
        db.prepare('INSERT INTO campaigns (id, workspace_id, data_json, created_at) VALUES (?, ?, ?, ?)').run(campaign.id, ctx.workspaceId, JSON.stringify(campaign), now);
        return json(res, 201, campaign);
      }

      const campAppMatch = pathName.match(/^\/api\/v1\/campaigns\/([^/]+)\/generate-approvals$/);
      if (method === 'POST' && campAppMatch) {
        if (!hasPermission(ctx, 'CAMPAIGNS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'CAMPAIGNS_WRITE permission required' });
        const campId = campAppMatch[1];
        const row = db.prepare('SELECT data_json FROM campaigns WHERE id = ? AND workspace_id = ?').get(campId, ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) return json(res, 404, { code: 'NOT_FOUND', message: 'Campaign not found' });
        const campaign = JSON.parse(row.data_json) as Campaign;
        const leadRows = db.prepare('SELECT data_json FROM leads WHERE workspace_id = ? AND do_not_contact = 0').all(ctx.workspaceId) as Array<{ data_json: string }>;
        const matchingLeads = leadRows
          .map((r) => JSON.parse(r.data_json) as Lead)
          .filter((l) => !l.doNotContact && l.consentStatus !== 'UNSUBSCRIBED' && l.email && (campaign.targetCategory === 'ALL' || l.category === campaign.targetCategory));

        let createdApprovals = 0;
        const now = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        const step = campaign.steps[0];
        for (const lead of matchingLeads.slice(0, 5)) {
          const subject = step.subjectTemplate.replaceAll('{{fullName}}', lead.fullName);
          const content = step.bodyTemplate.replaceAll('{{fullName}}', lead.fullName);
          const payloadHash = computePayloadHash({
            workspaceId: ctx.workspaceId,
            leadId: lead.id,
            channel: campaign.channel,
            recipientAddress: lead.email!,
            subject,
            content,
          });
          const appId = crypto.randomUUID();
          const approval: ApprovalRequest = {
            id: appId,
            workspaceId: ctx.workspaceId,
            leadId: lead.id,
            leadName: lead.fullName,
            actionType: 'CAMPAIGN_STEP_SEND',
            channel: campaign.channel,
            recipientAddress: lead.email!,
            contactSource: lead.sourceAttribution,
            consentStatus: lead.consentStatus,
            suppressionBlocked: false,
            subject,
            content,
            aiRationale: `Generated from campaign "${campaign.name}". Per-action human approval enforced.`,
            riskWarnings: [],
            payloadHash,
            payloadVersion: 1,
            status: 'PENDING',
            requestedByName: ctx.fullName,
            approvedByName: null,
            decisionComment: null,
            expiresAt,
            createdAt: now,
            updatedAt: now,
            executedAt: null,
            executionMode: 'DEMO',
            providerResult: null,
          };
          db.prepare('INSERT INTO approval_requests (id, workspace_id, lead_id, status, payload_hash, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .run(appId, ctx.workspaceId, lead.id, 'PENDING', payloadHash, JSON.stringify(approval), now, now);
          createdApprovals++;
        }
        campaign.enrolledCount = matchingLeads.length;
        campaign.pendingApprovalCount += createdApprovals;
        db.prepare('UPDATE campaigns SET data_json = ? WHERE id = ?').run(JSON.stringify(campaign), campId);
        return json(res, 200, { createdApprovals, campaign });
      }

      // Workflows
      if (method === 'GET' && pathName === '/api/v1/workflows') {
        const rows = db.prepare('SELECT data_json FROM workflows WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>;
        return json(res, 200, { items: rows.map((r) => JSON.parse(r.data_json)) });
      }

      const wfMatch = pathName.match(/^\/api\/v1\/workflows\/([^/]+)\/status$/);
      if (method === 'PATCH' && wfMatch) {
        if (!hasPermission(ctx, 'CAMPAIGNS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'Permission required' });
        const row = db.prepare('SELECT data_json FROM workflows WHERE id = ? AND workspace_id = ?').get(wfMatch[1], ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) return json(res, 404, { code: 'NOT_FOUND', message: 'Workflow not found' });
        const wf = JSON.parse(row.data_json);
        const body = await readJson<{ status: string }>(req);
        wf.status = body.status;
        db.prepare('UPDATE workflows SET data_json = ? WHERE id = ?').run(JSON.stringify(wf), wfMatch[1]);
        return json(res, 200, wf);
      }

      // Tasks & Meetings
      if (method === 'GET' && pathName === '/api/v1/tasks-meetings') {
        const tasks = (db.prepare('SELECT data_json FROM tasks WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json));
        const meetings = (db.prepare('SELECT data_json FROM meetings WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json));
        return json(res, 200, { tasks, meetings });
      }

      if (method === 'POST' && pathName === '/api/v1/tasks') {
        if (!hasPermission(ctx, 'TASKS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'TASKS_WRITE required' });
        const body = await readJson<{ title: string; description?: string; priority: TaskItem['priority']; dueAt: string; leadId?: string }>(req);
        const task: TaskItem = {
          id: crypto.randomUUID(),
          workspaceId: ctx.workspaceId,
          leadId: body.leadId ?? null,
          leadName: null,
          title: body.title,
          description: body.description ?? '',
          priority: body.priority || 'MEDIUM',
          status: 'OPEN',
          dueAt: body.dueAt || new Date(Date.now() + 86400000).toISOString(),
          assignedToName: ctx.fullName,
          recurringRule: null,
        };
        db.prepare('INSERT INTO tasks (id, workspace_id, data_json) VALUES (?, ?, ?)').run(task.id, ctx.workspaceId, JSON.stringify(task));
        return json(res, 201, task);
      }

      const taskPatchMatch = pathName.match(/^\/api\/v1\/tasks\/([^/]+)$/);
      if (method === 'PATCH' && taskPatchMatch) {
        if (!hasPermission(ctx, 'TASKS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'TASKS_WRITE required' });
        const row = db.prepare('SELECT data_json FROM tasks WHERE id = ? AND workspace_id = ?').get(taskPatchMatch[1], ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) return json(res, 404, { code: 'NOT_FOUND', message: 'Task not found' });
        const task = JSON.parse(row.data_json) as TaskItem;
        const body = await readJson<{ status: TaskItem['status'] }>(req);
        task.status = body.status;
        db.prepare('UPDATE tasks SET data_json = ? WHERE id = ?').run(JSON.stringify(task), task.id);
        return json(res, 200, task);
      }

      if (method === 'POST' && pathName === '/api/v1/meetings') {
        if (!hasPermission(ctx, 'TASKS_WRITE')) return json(res, 403, { code: 'FORBIDDEN', message: 'TASKS_WRITE required' });
        const body = await readJson<{ title: string; leadId?: string; startAt: string; endAt: string; locationOrLink?: string; notes?: string }>(req);
        const meeting: MeetingEvent = {
          id: crypto.randomUUID(),
          workspaceId: ctx.workspaceId,
          leadId: body.leadId ?? null,
          leadName: null,
          title: body.title,
          startAt: body.startAt,
          endAt: body.endAt,
          timezone: 'America/New_York',
          attendees: [ctx.email],
          locationOrLink: body.locationOrLink || 'LocalMockCalendarProvider (Demo)',
          status: 'SCHEDULED',
          notes: body.notes ?? '',
          provider: 'LocalMockCalendarProvider',
          isSimulated: true,
        };
        db.prepare('INSERT INTO meetings (id, workspace_id, data_json) VALUES (?, ?, ?)').run(meeting.id, ctx.workspaceId, JSON.stringify(meeting));
        return json(res, 201, meeting);
      }

      // Analytics (Strict separation of DEMO vs LIVE metrics!)
      if (method === 'GET' && pathName === '/api/v1/analytics') {
        const leads = (db.prepare('SELECT data_json FROM leads WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json) as Lead);
        const approvals = (db.prepare('SELECT data_json FROM approval_requests WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json) as ApprovalRequest);
        const deals = (db.prepare('SELECT data_json FROM deals WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json) as Deal);
        const calls = (db.prepare('SELECT data_json FROM call_records WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>).map((r) => JSON.parse(r.data_json));
        const meetings = db.prepare('SELECT COUNT(*) as c FROM meetings WHERE workspace_id = ?').get(ctx.workspaceId) as { c: number };
        const agentRuns = db.prepare('SELECT COUNT(*) as c FROM agent_runs WHERE workspace_id = ?').get(ctx.workspaceId) as { c: number };
        const demoEmails = db.prepare('SELECT COUNT(*) as c FROM demo_outbox WHERE workspace_id = ?').get(ctx.workspaceId) as { c: number };

        const bySourceMap = new Map<string, number>();
        const byStageMap = new Map<string, number>();
        for (const l of leads) {
          bySourceMap.set(l.sourceType, (bySourceMap.get(l.sourceType) ?? 0) + 1);
          byStageMap.set(l.stage, (byStageMap.get(l.stage) ?? 0) + 1);
        }

        const avgScore = leads.length ? Math.round(leads.reduce((s, l) => s + l.score.overallScore, 0) / leads.length) : 0;
        const avgComp = leads.length ? Math.round(leads.reduce((s, l) => s + l.score.dataCompleteness, 0) / leads.length) : 0;

        return json(res, 200, {
          executionModeBreakdown: {
            demoLeads: leads.filter((l) => l.isDemo).length,
            liveLeads: leads.filter((l) => !l.isDemo).length,
            demoSimulatedEmails: demoEmails.c,
            liveSentEmails: 0,
            demoSimulatedCalls: calls.filter((c) => c.isSimulated).length,
            liveCompletedCalls: 0,
          },
          leads: {
            total: leads.length,
            qualified: leads.filter((l) => ['QUALIFIED', 'MEETING_BOOKED', 'PROPOSAL', 'NEGOTIATION', 'WON'].includes(l.stage)).length,
            buyers: leads.filter((l) => l.category === 'BUYER' || l.category === 'COMMERCIAL_BUYER').length,
            sellers: leads.filter((l) => l.category === 'SELLER' || l.category === 'COMMERCIAL_SELLER').length,
            investorsAndOthers: leads.filter((l) => !['BUYER', 'SELLER', 'COMMERCIAL_BUYER', 'COMMERCIAL_SELLER'].includes(l.category)).length,
            avgScore,
            avgCompleteness: avgComp,
            suppressedCount: leads.filter((l) => l.doNotContact || l.consentStatus === 'UNSUBSCRIBED').length,
          },
          approvals: {
            pending: approvals.filter((a) => a.status === 'PENDING').length,
            approved: approvals.filter((a) => a.status === 'APPROVED').length,
            rejected: approvals.filter((a) => a.status === 'REJECTED').length,
            invalidated: approvals.filter((a) => a.status === 'INVALIDATED').length,
            completed: approvals.filter((a) => a.status === 'COMPLETED').length,
            failed: approvals.filter((a) => a.status === 'FAILED').length,
          },
          sales: {
            totalPipelineValue: deals.reduce((s, d) => s + d.value, 0),
            weightedForecastValue: Math.round(deals.reduce((s, d) => s + (d.value * d.probability) / 100, 0)),
            openDeals: deals.filter((d) => !d.stageName.includes('Won') && !d.stageName.includes('Sold')).length,
            wonDeals: deals.filter((d) => d.stageName.includes('Won') || d.stageName.includes('Sold')).length,
            meetingsScheduled: meetings.c,
          },
          ai: {
            totalAgentRuns: agentRuns.c,
            activeProvider: process.env.OLLAMA_ENABLED === 'true' ? 'OllamaAIProvider' : 'LocalMockAIProvider',
          },
          bySource: Array.from(bySourceMap.entries()).map(([source, count]) => ({ source, count })),
          byStage: Array.from(byStageMap.entries()).map(([stage, count]) => ({ stage, count })),
        });
      }

      // Industry Config
      if (method === 'GET' && pathName === '/api/v1/industries/current') {
        const row = db.prepare('SELECT config_json FROM industry_configs WHERE workspace_id = ?').get(ctx.workspaceId) as { config_json: string } | undefined;
        return json(res, 200, row ? JSON.parse(row.config_json) : {});
      }

      if (method === 'PUT' && pathName === '/api/v1/industries/current') {
        if (!hasPermission(ctx, 'TEAM_ADMIN')) return json(res, 403, { code: 'FORBIDDEN', message: 'Admin permission required' });
        const row = db.prepare('SELECT config_json FROM industry_configs WHERE workspace_id = ?').get(ctx.workspaceId) as { config_json: string };
        const current = JSON.parse(row.config_json);
        const body = await readJson<Record<string, unknown>>(req);
        const updated = { ...current, ...body };
        db.prepare('UPDATE industry_configs SET config_json = ? WHERE workspace_id = ?').run(JSON.stringify(updated), ctx.workspaceId);
        return json(res, 200, updated);
      }

      // Team
      if (method === 'GET' && pathName === '/api/v1/team') {
        const members = db.prepare(`
          SELECT wm.id, wm.user_id as userId, u.full_name as fullName, u.email, wm.role, wm.status, wm.joined_at as joinedAt
          FROM workspace_members wm JOIN users u ON u.id = wm.user_id
          WHERE wm.workspace_id = ?
        `).all(ctx.workspaceId);
        const invitations = db.prepare('SELECT id, email, role, status, created_at as createdAt FROM invitations WHERE workspace_id = ?').all(ctx.workspaceId);
        return json(res, 200, { members, invitations });
      }

      if (method === 'POST' && pathName === '/api/v1/team/invite') {
        if (!hasPermission(ctx, 'TEAM_ADMIN')) return json(res, 403, { code: 'FORBIDDEN', message: 'TEAM_ADMIN permission required' });
        const body = await readJson<{ email: string; role: UserRole }>(req);
        const inv = {
          id: crypto.randomUUID(),
          email: body.email,
          role: body.role || 'SALES_AGENT',
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        };
        db.prepare('INSERT INTO invitations (id, workspace_id, email, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(inv.id, ctx.workspaceId, inv.email, inv.role, inv.status, inv.createdAt);
        logAudit(ctx.workspaceId, ctx.email, 'TEAM_MEMBER_INVITED', 'INVITATION', inv.id);
        return json(res, 201, inv);
      }

      // Integrations
      if (method === 'GET' && pathName === '/api/v1/integrations') {
        const rows = db.prepare('SELECT data_json FROM integrations WHERE workspace_id = ?').all(ctx.workspaceId) as Array<{ data_json: string }>;
        return json(res, 200, { items: rows.map((r) => JSON.parse(r.data_json)) });
      }

      // Billing (Zero-paid-service model)
      if (method === 'GET' && pathName === '/api/v1/billing') {
        const ws = db.prepare('SELECT plan_code FROM workspaces WHERE id = ?').get(ctx.workspaceId) as { plan_code: WorkspaceSummary['planCode'] };
        const leadsCount = (db.prepare('SELECT COUNT(*) as c FROM leads WHERE workspace_id = ?').get(ctx.workspaceId) as { c: number }).c;
        const seatsCount = (db.prepare('SELECT COUNT(*) as c FROM workspace_members WHERE workspace_id = ?').get(ctx.workspaceId) as { c: number }).c;
        const campsCount = (db.prepare('SELECT COUNT(*) as c FROM campaigns WHERE workspace_id = ?').get(ctx.workspaceId) as { c: number }).c;
        const aiCount = (db.prepare('SELECT COUNT(*) as c FROM agent_runs WHERE workspace_id = ?').get(ctx.workspaceId) as { c: number }).c;

        const plans = [
          { code: 'FREE_DEMO' as const, name: 'Free / Local Demo', monthlyDisplayPrice: '$0 (Local Demo)', seatsLimit: 5, leadsLimit: 250, campaignsLimit: 5, aiRunsLimit: 500, highlights: ['LocalMock adapters', 'Full Human Approval Gate', 'Northstar demo dataset'] },
          { code: 'STARTER' as const, name: 'Starter', monthlyDisplayPrice: '$49 / mo (Demo Config)', seatsLimit: 10, leadsLimit: 2500, campaignsLimit: 20, aiRunsLimit: 2500, highlights: ['Multi-industry fields', 'Buyer & Seller pipelines', 'CSV import/export'] },
          { code: 'PROFESSIONAL' as const, name: 'Professional', monthlyDisplayPrice: '$149 / mo (Demo Config)', seatsLimit: 25, leadsLimit: 15000, campaignsLimit: 100, aiRunsLimit: 15000, highlights: ['All 10 AI specialist agents', 'Visual workflow automation', 'Team role hierarchy'] },
          { code: 'BUSINESS' as const, name: 'Business', monthlyDisplayPrice: '$349 / mo (Demo Config)', seatsLimit: 75, leadsLimit: 75000, campaignsLimit: 500, aiRunsLimit: 60000, highlights: ['Multi-workspace orgs', 'Compliance export jobs', 'Priority SLA config'] },
          { code: 'ENTERPRISE' as const, name: 'Enterprise', monthlyDisplayPrice: 'Custom (Config)', seatsLimit: 500, leadsLimit: 500000, campaignsLimit: 5000, aiRunsLimit: 500000, highlights: ['Dedicated deployment', 'Custom SSO & audit retention', 'Custom adapter hooks'] },
        ];
        const activePlan = plans.find((p) => p.code === ws.plan_code) ?? plans[0];

        return json(res, 200, {
          planCode: activePlan.code,
          planName: activePlan.name,
          subscriptionState: 'DEMO_ACTIVE',
          billingAdapter: 'LocalNoChargeBillingAdapter',
          note: 'No paid payment gateway connected. Plan switching updates local workspace entitlements without billing or simulating real charges.',
          quotas: {
            seatsUsed: seatsCount,
            seatsLimit: activePlan.seatsLimit,
            leadsUsed: leadsCount,
            leadsLimit: activePlan.leadsLimit,
            campaignsUsed: campsCount,
            campaignsLimit: activePlan.campaignsLimit,
            aiRunsUsed: aiCount,
            aiRunsLimit: activePlan.aiRunsLimit,
          },
          availablePlans: plans,
        });
      }

      if (method === 'POST' && pathName === '/api/v1/billing/demo-plan') {
        if (!hasPermission(ctx, 'BILLING_MANAGE')) return json(res, 403, { code: 'FORBIDDEN', message: 'BILLING_MANAGE permission required' });
        const body = await readJson<{ planCode: WorkspaceSummary['planCode'] }>(req);
        db.prepare('UPDATE workspaces SET plan_code = ? WHERE id = ?').run(body.planCode, ctx.workspaceId);
        logAudit(ctx.workspaceId, ctx.email, 'DEMO_PLAN_CONFIG_CHANGED', 'BILLING', body.planCode);
        const fakeReq = { ...req, method: 'GET' } as http.IncomingMessage;
        void fakeReq;
        return json(res, 200, { updated: true, planCode: body.planCode });
      }

      // Notifications
      if (method === 'GET' && pathName === '/api/v1/notifications') {
        const rows = db.prepare('SELECT data_json FROM notifications WHERE workspace_id = ? ORDER BY created_at DESC').all(ctx.workspaceId) as Array<{ data_json: string }>;
        return json(res, 200, { items: rows.map((r) => JSON.parse(r.data_json)) });
      }

      const notifReadMatch = pathName.match(/^\/api\/v1\/notifications\/([^/]+)\/read$/);
      if (method === 'POST' && notifReadMatch) {
        const row = db.prepare('SELECT data_json FROM notifications WHERE id = ? AND workspace_id = ?').get(notifReadMatch[1], ctx.workspaceId) as { data_json: string } | undefined;
        if (!row) return json(res, 404, { code: 'NOT_FOUND', message: 'Notification not found' });
        const item = JSON.parse(row.data_json);
        item.read = true;
        db.prepare('UPDATE notifications SET data_json = ? WHERE id = ?').run(JSON.stringify(item), item.id);
        return json(res, 200, item);
      }

      // Admin Console
      if (method === 'GET' && pathName === '/api/v1/admin/overview') {
        if (!hasPermission(ctx, 'PLATFORM_ADMIN') && !hasPermission(ctx, 'TEAM_ADMIN')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'Admin permission required' });
        }
        const tenants = db.prepare(`
          SELECT w.id, o.name as organizationName, w.name as workspaceName, w.industry_code as industryCode,
                 w.status, w.emergency_kill_switch as emergencyKillSwitch,
                 (SELECT COUNT(*) FROM leads l WHERE l.workspace_id = w.id) as leadCount
          FROM workspaces w JOIN organizations o ON o.id = w.organization_id
          ${ctx.isSuperAdmin ? '' : 'WHERE w.id = ?'}
        `).all(...(ctx.isSuperAdmin ? [] : [ctx.workspaceId]));
        const auditLogs = db.prepare('SELECT * FROM audit_logs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 40').all(ctx.workspaceId);
        return json(res, 200, {
          tenants: (tenants as Array<Record<string, unknown>>).map((t) => ({
            ...t,
            emergencyKillSwitch: Boolean(t.emergencyKillSwitch),
          })),
          auditLogs,
          systemHealth: {
            status: 'UP',
            aiProvider: process.env.OLLAMA_ENABLED === 'true' ? 'OllamaAIProvider' : 'LocalMockAIProvider',
            externalOutboundEnabled: false,
          },
        });
      }

      if (method === 'POST' && pathName === '/api/v1/admin/kill-switch') {
        if (!hasPermission(ctx, 'TEAM_ADMIN') && !hasPermission(ctx, 'PLATFORM_ADMIN')) {
          return json(res, 403, { code: 'FORBIDDEN', message: 'Admin permission required' });
        }
        const body = await readJson<{ workspaceId: string; enabled: boolean }>(req);
        const targetWsId = ctx.isSuperAdmin && body.workspaceId ? body.workspaceId : ctx.workspaceId;
        db.prepare('UPDATE workspaces SET emergency_kill_switch = ? WHERE id = ?').run(body.enabled ? 1 : 0, targetWsId);
        logAudit(targetWsId, ctx.email, body.enabled ? 'KILL_SWITCH_ENABLED' : 'KILL_SWITCH_DISABLED', 'WORKSPACE', targetWsId);
        return json(res, 200, { workspaceId: targetWsId, emergencyKillSwitch: Boolean(body.enabled) });
      }

      return json(res, 404, { code: 'NOT_FOUND', message: `No route for ${method} ${pathName}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal server error';
      return json(res, 500, { code: 'INTERNAL_ERROR', message: msg });
    }
  });
}

function setSecurityHeaders(res: http.ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Idempotency-Key');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readJson<T>(req: http.IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return (raw ? JSON.parse(raw) : {}) as T;
}
