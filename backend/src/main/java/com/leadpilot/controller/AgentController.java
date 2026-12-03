package com.leadpilot.controller;

import com.leadpilot.domain.AgentRunEntity;
import com.leadpilot.domain.LeadEntity;
import com.leadpilot.domain.WorkspaceEntity;
import com.leadpilot.repository.AgentRunRepository;
import com.leadpilot.repository.LeadRepository;
import com.leadpilot.repository.WorkspaceRepository;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.OllamaAiService;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1/agents")
public class AgentController {
    private final LeadRepository leadRepository;
    private final WorkspaceRepository workspaceRepository;
    private final AgentRunRepository agentRunRepository;
    private final OllamaAiService ollamaAiService;
    private final AuditService auditService;

    public AgentController(
        LeadRepository leadRepository,
        WorkspaceRepository workspaceRepository,
        AgentRunRepository agentRunRepository,
        OllamaAiService ollamaAiService,
        AuditService auditService
    ) {
        this.leadRepository = leadRepository;
        this.workspaceRepository = workspaceRepository;
        this.agentRunRepository = agentRunRepository;
        this.ollamaAiService = ollamaAiService;
        this.auditService = auditService;
    }

    public record EmailDraftRequest(UUID leadId, String channel, String tone, String goal) {}
    public record RewriteDraftRequest(String channel, String mode, String subject, String content, String goal) {}
    public record AgentRunRequest(String agentType, UUID leadId, String promptInput) {}

    @GetMapping("/status")
    public OllamaAiService.OllamaStatus status() {
        TenantContext.requireWorkspaceId();
        return ollamaAiService.inspectAvailability();
    }

    @PostMapping("/rewrite-draft")
    public Map<String, Object> rewriteDraft(@RequestBody RewriteDraftRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        OllamaAiService.AiGenerationResult aiRes = ollamaAiService.rewriteDraft(
            req.channel(),
            req.mode(),
            req.subject(),
            req.content(),
            req.goal()
        );
        Map<String, Object> payload = aiRes.payload();
        AgentRunEntity run = new AgentRunEntity();
        run.setWorkspaceId(ctx.workspaceId());
        run.setAgentType("OUTREACH_EDITOR_AGENT");
        run.setProvider(String.valueOf(payload.get("provider")));
        run.setPromptVersion("ollama-qwen-v2");
        run.setStatus("COMPLETED");
        run.setInputSummary("AI draft rewrite (" + (req.mode() != null ? req.mode() : "IMPROVE") + ")");
        run.setOutputJson(Map.of(
            "subject", String.valueOf(payload.get("subject")),
            "model", aiRes.model(),
            "approvalRequired", true
        ));
        run.setTokensUsed(aiRes.tokensUsed());
        run.setDurationMs((int) Math.min(Integer.MAX_VALUE, aiRes.durationMs()));
        run.setSimulated(false);
        run = agentRunRepository.save(run);
        auditService.record(ctx, "AI_DRAFT_REWRITTEN", "AGENT_RUN", run.getId().toString());

        Map<String, Object> response = new LinkedHashMap<>(payload);
        response.put("tokensUsed", aiRes.tokensUsed());
        response.put("agentRunId", run.getId().toString());
        return response;
    }

    @PostMapping("/email-draft")
    public Map<String, Object> draftEmail(@RequestBody EmailDraftRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(req.leadId(), ctx.workspaceId())
            .orElseThrow(() -> new IllegalArgumentException("Lead not found in workspace"));

        OllamaAiService.AiGenerationResult aiRes = ollamaAiService.generateOutreachDraft(
            lead,
            req.channel(),
            req.tone(),
            req.goal()
        );
        Map<String, Object> draft = aiRes.payload();

        AgentRunEntity run = new AgentRunEntity();
        run.setWorkspaceId(ctx.workspaceId());
        run.setAgentType("OUTREACH_WRITER_AGENT");
        run.setProvider(String.valueOf(draft.get("provider")));
        run.setPromptVersion("ollama-qwen-v2");
        run.setStatus("COMPLETED");
        run.setInputSummary("Real AI " + (req.channel() != null ? req.channel() : "EMAIL") + " draft for " + lead.getFullName());
        run.setOutputJson(Map.of(
            "subject", String.valueOf(draft.get("subject")),
            "model", aiRes.model(),
            "approvalRequired", true
        ));
        run.setTokensUsed(aiRes.tokensUsed());
        run.setDurationMs((int) Math.min(Integer.MAX_VALUE, aiRes.durationMs()));
        run.setSimulated(false);
        run = agentRunRepository.save(run);
        auditService.record(ctx, "AI_DRAFT_GENERATED", "AGENT_RUN", run.getId().toString());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("subject", draft.get("subject"));
        response.put("body", draft.get("body"));
        response.put("rationale", draft.get("rationale"));
        response.put("missingDataWarnings", draft.get("missingDataWarnings"));
        response.put("provider", draft.get("provider"));
        response.put("model", aiRes.model());
        response.put("tokensUsed", aiRes.tokensUsed());
        response.put("isSimulated", false);
        response.put("agentRunId", run.getId().toString());
        return response;
    }

    @PostMapping("/lead-insights/{leadId}")
    public Map<String, Object> generateLeadInsights(@PathVariable UUID leadId) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(leadId, ctx.workspaceId())
            .orElseThrow(() -> new IllegalArgumentException("Lead not found in workspace"));

        OllamaAiService.AiGenerationResult aiRes = ollamaAiService.generateLeadInsights(lead);
        Object summaryObj = aiRes.payload().get("summary");
        if (summaryObj != null && !String.valueOf(summaryObj).isBlank()) {
            lead.setAiSummary(String.valueOf(summaryObj).trim());
            lead.setUpdatedAt(Instant.now());
            leadRepository.save(lead);
        }

        AgentRunEntity run = new AgentRunEntity();
        run.setWorkspaceId(ctx.workspaceId());
        run.setAgentType("LEAD_QUALIFICATION_AGENT");
        run.setProvider("Ollama:" + aiRes.model());
        run.setPromptVersion("ollama-qwen-v2");
        run.setStatus("COMPLETED");
        run.setInputSummary("AI Qualification Insights for " + lead.getFullName());
        run.setOutputJson(aiRes.payload());
        run.setTokenBudget(4096);
        run.setTokensUsed(aiRes.tokensUsed());
        run.setDurationMs((int) Math.min(Integer.MAX_VALUE, aiRes.durationMs()));
        run.setSimulated(false);
        run = agentRunRepository.save(run);
        auditService.record(ctx, "AI_LEAD_INSIGHTS", "LEAD", lead.getId().toString());

        Map<String, Object> out = new LinkedHashMap<>(aiRes.payload());
        out.put("provider", "Ollama:" + aiRes.model());
        out.put("tokensUsed", aiRes.tokensUsed());
        out.put("durationMs", aiRes.durationMs());
        out.put("agentRunId", run.getId().toString());
        out.put("isSimulated", false);
        return out;
    }

    @PostMapping("/run")
    public Map<String, Object> runAgent(@RequestBody AgentRunRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        LeadEntity lead = req.leadId() != null
            ? leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(req.leadId(), ctx.workspaceId()).orElse(null)
            : null;
        WorkspaceEntity ws = workspaceRepository.findById(ctx.workspaceId()).orElse(null);
        String wsContext = ws != null ? (ws.getName() + " (" + ws.getIndustryName() + ")") : "";

        OllamaAiService.AiGenerationResult aiRes = ollamaAiService.runSpecialist(req.agentType(), lead, req.promptInput(), wsContext);

        AgentRunEntity run = new AgentRunEntity();
        run.setWorkspaceId(ctx.workspaceId());
        run.setAgentType(req.agentType() != null && !req.agentType().isBlank() ? req.agentType() : "RESEARCH_AGENT");
        run.setProvider("Ollama:" + aiRes.model());
        run.setPromptVersion("ollama-qwen-v2");
        run.setStatus("COMPLETED");
        run.setInputSummary(req.promptInput() != null && !req.promptInput().isBlank() ? req.promptInput() : run.getAgentType());
        run.setOutputJson(aiRes.payload());
        run.setTokenBudget(4096);
        run.setTokensUsed(aiRes.tokensUsed());
        run.setDurationMs((int) Math.min(Integer.MAX_VALUE, aiRes.durationMs()));
        run.setSimulated(false);
        run = agentRunRepository.save(run);
        auditService.record(ctx, "AI_AGENT_EXECUTED", "AGENT_RUN", run.getId().toString());

        return toMap(run);
    }

    @GetMapping("/runs")
    public Map<String, Object> listRuns() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> items = agentRunRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream()
            .map(this::toMap)
            .toList();
        return Map.of("items", items);
    }

    private Map<String, Object> toMap(AgentRunEntity run) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", run.getId().toString());
        out.put("workspaceId", run.getWorkspaceId().toString());
        out.put("agentType", run.getAgentType());
        out.put("provider", run.getProvider());
        out.put("promptVersion", run.getPromptVersion());
        out.put("status", run.getStatus());
        out.put("inputSummary", run.getInputSummary());
        out.put("outputJson", run.getOutputJson());
        out.put("tokenBudget", run.getTokenBudget());
        out.put("tokensUsed", run.getTokensUsed());
        out.put("durationMs", run.getDurationMs());
        out.put("isSimulated", run.isSimulated());
        out.put("createdAt", run.getCreatedAt().toString());
        return out;
    }
}
