import type {
  AgentRun,
  ChannelType,
  DiscoveryCandidate,
  DiscoverySearchRequest,
  Lead,
  LeadScoreBreakdown,
} from '@leadpilot/shared-types';
import { sanitizeUntrustedText } from './crypto.ts';

export interface OutboundDispatchResult {
  success: boolean;
  simulated: boolean;
  providerName: string;
  providerMessageId: string;
  detail: string;
}

export class LocalMockEmailProvider {
  send(to: string, subject: string | null, body: string): OutboundDispatchResult {
    const id = `sim-email-${Date.now()}-${Math.abs(hashString(to + (subject ?? '') + body))}`;
    return {
      success: true,
      simulated: true,
      providerName: 'LocalMockEmailProvider',
      providerMessageId: id,
      detail: 'SIMULATED: Stored in local demo outbox. No external email was sent.',
    };
  }
}

export class LocalMockTelephonyProvider {
  placeCall(phoneNumber: string, script: string): OutboundDispatchResult {
    const id = `sim-call-${Date.now()}-${Math.abs(hashString(phoneNumber + script))}`;
    return {
      success: true,
      simulated: true,
      providerName: 'LocalMockTelephonyProvider',
      providerMessageId: id,
      detail: 'SIMULATED: Recorded in local demo call log. No real telephone call was placed.',
    };
  }
}

export class FailingTestProvider {
  dispatch(): OutboundDispatchResult {
    return {
      success: false,
      simulated: true,
      providerName: 'SimulatedFailingProvider',
      providerMessageId: `fail-${Date.now()}`,
      detail: 'FAILED: Simulated provider delivery failure (503 upstream unavailable).',
    };
  }
}

export function scoreLeadDeterministically(lead: Lead): LeadScoreBreakdown {
  const fieldsPresent = [
    lead.fullName,
    lead.email,
    lead.phone,
    lead.category,
    lead.buyerProfile?.preferredLocation ?? lead.sellerProfile?.propertyLocation,
    lead.buyerProfile?.propertyType ?? lead.sellerProfile?.propertyType,
  ].filter(Boolean).length;

  const dataCompleteness = Math.min(100, Math.round((fieldsPresent / 6) * 100));
  const budgetFit =
    lead.buyerProfile?.maxBudget || lead.sellerProfile?.expectedSalePrice ? 84 : 52;
  const locationFit =
    lead.buyerProfile?.preferredLocation || lead.sellerProfile?.propertyLocation ? 88 : 50;
  const propertyPreferenceFit =
    lead.buyerProfile?.propertyType || lead.sellerProfile?.propertyType ? 85 : 55;
  const readinessScore =
    lead.buyerProfile?.financingStatus === 'PRE_APPROVED' ||
    lead.buyerProfile?.financingStatus === 'CASH_READY' ||
    lead.sellerProfile?.documentationStatus === 'READY'
      ? 92
      : 64;
  const intentScore =
    lead.stage === 'MEETING_BOOKED' || lead.stage === 'QUALIFIED' || lead.stage === 'PROPOSAL'
      ? 88
      : 68;
  const engagementScore = lead.consentStatus === 'GRANTED' ? 78 : 45;

  const overallScore = Math.round(
    dataCompleteness * 0.2 +
      budgetFit * 0.2 +
      locationFit * 0.15 +
      propertyPreferenceFit * 0.15 +
      readinessScore * 0.15 +
      intentScore * 0.15
  );

  const priority: LeadScoreBreakdown['priority'] =
    overallScore >= 82 ? 'HOT' : overallScore >= 68 ? 'WARM' : overallScore >= 50 ? 'NURTURE' : 'LOW';

  const explanation: string[] = [
    `Data completeness ${dataCompleteness}% (${fieldsPresent}/6 core CRM fields populated).`,
    budgetFit >= 80
      ? 'Budget / price target aligns with active workspace inventory.'
      : 'Budget or expected price not yet captured — verify during qualification.',
    readinessScore >= 85
      ? 'High readiness signal (pre-approved financing / ready seller documentation).'
      : 'Moderate readiness — confirm financing or listing timeline.',
    lead.doNotContact || lead.consentStatus === 'UNSUBSCRIBED'
      ? 'Compliance alert: Lead is suppressed / opted out of outreach.'
      : `Consent status: ${lead.consentStatus} (${lead.consentSource}).`,
  ];

  const suggestedNextAction =
    lead.doNotContact || lead.consentStatus === 'UNSUBSCRIBED'
      ? 'Do not contact — retain suppression record only.'
      : priority === 'HOT'
        ? 'Draft personalized property brief or schedule consultation for human approval.'
        : 'Enrich missing profile details and prepare introductory outreach draft.';

  return {
    overallScore,
    priority,
    dataCompleteness,
    budgetFit,
    locationFit,
    propertyPreferenceFit,
    readinessScore,
    intentScore,
    engagementScore,
    dataConfidence: lead.dataConfidence,
    explanation,
    suggestedNextAction,
    humanOverridden: false,
    scoredAt: new Date().toISOString(),
  };
}

export class LocalMockAIProvider {
  async generateEmailDraft(params: {
    lead: Lead;
    tone: 'FORMAL' | 'PROFESSIONAL' | 'FRIENDLY';
    goal: string;
  }): Promise<{
    subject: string;
    body: string;
    rationale: string;
    missingDataWarnings: string[];
    provider: 'LocalMockAIProvider' | 'OllamaAIProvider';
    isSimulated: boolean;
  }> {
    const { lead, tone, goal } = params;
    const missingDataWarnings: string[] = [];
    if (!lead.email) missingDataWarnings.push('Lead email address is missing.');
    if (lead.category === 'BUYER' && !lead.buyerProfile?.preferredLocation) {
      missingDataWarnings.push('Buyer preferred location is missing; draft uses general workspace positioning.');
    }
    if (lead.category === 'SELLER' && !lead.sellerProfile?.propertyLocation) {
      missingDataWarnings.push('Seller property location is missing; verify address before approval.');
    }
    if (lead.consentStatus !== 'GRANTED') {
      missingDataWarnings.push(`Consent status is ${lead.consentStatus}. Confirm lawful basis before approving.`);
    }

    const location =
      lead.buyerProfile?.preferredLocation ||
      lead.sellerProfile?.propertyLocation ||
      'your target market';
    const propertyType =
      lead.buyerProfile?.propertyType || lead.sellerProfile?.propertyType || 'property';

    const greeting =
      tone === 'FORMAL'
        ? `Dear ${lead.fullName},`
        : tone === 'FRIENDLY'
          ? `Hi ${lead.fullName},`
          : `Hello ${lead.fullName},`;

    const subject =
      lead.category === 'SELLER'
        ? `Advisory valuation & buyer demand for your ${propertyType} in ${location}`
        : `Curated ${propertyType} options in ${location} — ${goal}`;

    const budgetLine = lead.buyerProfile?.maxBudget
      ? ` within your target range up to $${lead.buyerProfile.maxBudget.toLocaleString()}`
      : '';

    const body = [
      greeting,
      '',
      `I reviewed your ${lead.category.toLowerCase().replace('_', ' ')} profile regarding ${sanitizeUntrustedText(goal)}.`,
      lead.category === 'SELLER'
        ? `We have verified buyer demand in ${location} for ${propertyType} listings and prepared a transparent comparable brief for your review.`
        : `I shortlisted matching ${propertyType} opportunities in ${location}${budgetLine} that fit your timeline.`,
      '',
      'Would Tuesday or Thursday work for a brief 15-minute consultation?',
      '',
      'Best regards,',
      'LeadPilot Advisory Team',
    ].join('\n');

    return {
      subject,
      body,
      rationale: `Personalized from verified CRM fields (${lead.category}, ${location}, consent=${lead.consentStatus}). Requires human approval before dispatch.`,
      missingDataWarnings,
      provider: 'LocalMockAIProvider',
      isSimulated: true,
    };
  }

  runSpecialistAgent(params: {
    agentType: AgentRun['agentType'];
    lead?: Lead;
    promptInput?: string;
  }): { outputJson: Record<string, unknown>; tokensUsed: number } {
    const safeInput = sanitizeUntrustedText(params.promptInput ?? '');
    const leadLabel = params.lead ? `${params.lead.fullName} (${params.lead.category})` : 'Workspace Cohort';

    const outputs: Record<AgentRun['agentType'], Record<string, unknown>> = {
      RESEARCH_AGENT: {
        summary: `Synthesized public market context for ${leadLabel}.`,
        findings: ['Inventory absorption steady in target neighborhood', 'No external scraping performed; local context only'],
        confidence: 78,
      },
      LEAD_DISCOVERY_AGENT: {
        summary: `Prepared structured audience query criteria for ${leadLabel}.`,
        recommendedFilters: ['Verified consent', 'Explicit budget tier', 'Active timeline <= 90 days'],
      },
      LEAD_ENRICHMENT_AGENT: {
        summary: `Validated completeness for ${leadLabel}.`,
        missingFields: params.lead?.email ? [] : ['email'],
        enrichmentSource: 'Local CRM Validation (No external paid lookup)',
      },
      LEAD_QUALIFICATION_AGENT: {
        summary: `Evaluated BANT / readiness signals for ${leadLabel}.`,
        recommendedStage: params.lead?.score.priority === 'HOT' ? 'QUALIFIED' : 'NURTURING',
        scoreBreakdown: params.lead?.score ?? null,
      },
      OUTREACH_WRITER_AGENT: {
        summary: `Generated approval-gated draft for ${leadLabel}.`,
        approvalRequired: true,
        policyNote: 'AI cannot dispatch messages without explicit human approval.',
      },
      EMAIL_REPLY_INTELLIGENCE_AGENT: {
        summary: `Classified inbound intent for ${leadLabel}: Scheduling / Information Request.`,
        sentiment: 'POSITIVE',
        suggestedNextStep: 'Propose 2 calendar slots and queue reply for human review.',
      },
      SALES_ASSISTANT_AGENT: {
        summary: `Prepared deal progression checklist for ${leadLabel}.`,
        checklist: ['Confirm financing or authority', 'Book property tour or valuation call', 'Log follow-up task'],
      },
      CALLING_INTELLIGENCE_AGENT: {
        summary: `Prepared compliant call script and consent opener for ${leadLabel}.`,
        consentOpener: 'Hi, this is LeadPilot Advisory following up on your inquiry. Is now a convenient time for a brief call?',
      },
      WORKFLOW_ASSISTANT_AGENT: {
        summary: `Validated workflow DAG for loop-freedom and human approval gates.`,
        inputAnalyzed: safeInput || 'Default acquisition flow',
        valid: true,
      },
      ANALYTICS_ASSISTANT_AGENT: {
        summary: `Analyzed DEMO vs LIVE conversion separation and approval turnaround.`,
        recommendation: 'Prioritize HOT leads awaiting approval in the Human Approval Center.',
      },
    };

    return {
      outputJson: outputs[params.agentType],
      tokensUsed: 185 + safeInput.length,
    };
  }
}

export class LocalMockLeadDiscoveryProvider {
  search(criteria: DiscoverySearchRequest, existingEmails: Set<string>): DiscoveryCandidate[] {
    const city = criteria.city || 'Austin';
    const area = criteria.area || 'Downtown';
    const propertyType = criteria.propertyType || 'Single Family';
    const cat = criteria.category || 'BUYER';

    const templates: Array<{ name: string; email: string; phone: string; budget: string; confidence: number }> = [
      {
        name: 'Elena Vance (Demo)',
        email: `elena.vance.${city.toLowerCase().replace(/\s+/g, '')}@example.com`,
        phone: '+1-555-0142',
        budget: '$650,000 - $820,000',
        confidence: 89,
      },
      {
        name: 'Marcus Sterling (Demo)',
        email: `marcus.sterling.${city.toLowerCase().replace(/\s+/g, '')}@example.com`,
        phone: '+1-555-0178',
        budget: '$900,000 - $1,150,000',
        confidence: 82,
      },
      {
        name: 'Priya Nair (Demo)',
        email: `priya.nair.${city.toLowerCase().replace(/\s+/g, '')}@example.com`,
        phone: '+1-555-0194',
        budget: '$480,000 - $620,000',
        confidence: 76,
      },
    ];

    return templates.map((t, idx) => ({
      id: `disc-${city.toLowerCase().replace(/\s+/g, '-')}-${cat.toLowerCase()}-${idx + 1}`,
      fullName: t.name,
      email: t.email,
      phone: t.phone,
      city,
      area,
      category: cat,
      propertyType,
      budgetDisplay: t.budget,
      sourceAttribution: 'DEMO_SYNTHETIC: LocalMockLeadDiscoveryProvider',
      sourceType: 'DEMO_SYNTHETIC',
      dataConfidence: t.confidence,
      lastVerifiedAt: new Date().toISOString(),
      duplicateOfLeadId: existingEmails.has(t.email.toLowerCase()) ? 'EXISTING_MATCH' : null,
      notes: `Synthetic ${criteria.industryCode} ${cat} candidate for ${area}, ${city}.`,
    }));
  }
}

export function classifyReplyIntent(body: string): {
  intent: string;
  suggestedReply: string;
  shouldSuppress: boolean;
} {
  const lower = body.toLowerCase();
  if (lower.includes('unsubscribe') || lower.includes('stop') || lower.includes('opt out') || lower.includes('do not contact')) {
    return {
      intent: 'UNSUBSCRIBE_OPT_OUT',
      suggestedReply: 'Confirm immediate opt-out and add contact to workspace suppression list.',
      shouldSuppress: true,
    };
  }
  if (lower.includes('schedule') || lower.includes('tuesday') || lower.includes('call') || lower.includes('tour') || lower.includes('meet')) {
    return {
      intent: 'MEETING_INTEREST',
      suggestedReply: 'Thank you for replying! I can reserve Tuesday at 10:30 AM or Thursday at 2:00 PM. Which works better for you?',
      shouldSuppress: false,
    };
  }
  return {
    intent: 'INFORMATION_INQUIRY',
    suggestedReply: 'Thanks for the details. I have attached the neighborhood comparables and financing checklist for your review.',
    shouldSuppress: false,
  };
}

export function getChannelCapabilityNote(channel: ChannelType): string {
  switch (channel) {
    case 'EMAIL':
      return 'LocalMockEmailProvider (SIMULATED outbox; external Gmail/Graph/SMTP disabled)';
    case 'CALL':
      return 'LocalMockTelephonyProvider (SIMULATED call log; Twilio/Exotel disabled)';
    case 'SMS':
      return 'LocalMockSmsAdapter (SIMULATED; external SMS disabled)';
    case 'WHATSAPP':
      return 'LocalMockWhatsAppAdapter (SIMULATED; WhatsApp Business API disabled)';
  }
}

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (Math.imul(31, h) + input.charCodeAt(i)) | 0;
  }
  return h;
}
