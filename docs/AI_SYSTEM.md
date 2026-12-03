# AI Agent Orchestration System

LeadPilot implements 10 modular specialist agents behind a unified `AIProvider` interface (`LocalMockAIProvider` by default, optional `OllamaAIProvider` when local Ollama is enabled).

## Specialist Agents
1. `RESEARCH_AGENT`
2. `LEAD_DISCOVERY_AGENT`
3. `LEAD_ENRICHMENT_AGENT`
4. `LEAD_QUALIFICATION_AGENT`
5. `OUTREACH_WRITER_AGENT`
6. `EMAIL_REPLY_INTELLIGENCE_AGENT`
7. `SALES_ASSISTANT_AGENT`
8. `CALLING_INTELLIGENCE_AGENT`
9. `WORKFLOW_ASSISTANT_AGENT`
10. `ANALYTICS_ASSISTANT_AGENT`

## Guardrails
- **Prompt Injection Defense:** External lead/reply strings pass through `sanitizeUntrustedText` before prompt interpolation and are treated strictly as untrusted data.
- **No Unapproved Execution:** Agents can only produce structured drafts, scores, and recommendations—never execute external sends or bypass RBAC.
- **Explainable Scoring:** Every lead score returns explicit per-factor metrics (`dataCompleteness`, `budgetFit`, `locationFit`, `readinessScore`) and human-readable reasons.
- **Zero Fabricated Facts:** Missing email/location/consent triggers explicit warnings instead of inventing contact info or property valuations.
