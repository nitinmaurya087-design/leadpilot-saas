package com.leadpilot.controller;

import com.leadpilot.domain.AuditLogEntity;
import com.leadpilot.domain.OrganizationEntity;
import com.leadpilot.domain.WorkspaceEntity;
import com.leadpilot.repository.AuditLogRepository;
import com.leadpilot.repository.LeadRepository;
import com.leadpilot.repository.OrganizationRepository;
import com.leadpilot.repository.WorkspaceRepository;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.OllamaAiService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final WorkspaceRepository workspaceRepository;
    private final OrganizationRepository organizationRepository;
    private final AuditLogRepository auditLogRepository;
    private final LeadRepository leadRepository;
    private final AuditService auditService;
    private final OllamaAiService ollamaAiService;
    private final boolean allowExternalOutbound;

    public AdminController(
        WorkspaceRepository workspaceRepository,
        OrganizationRepository organizationRepository,
        AuditLogRepository auditLogRepository,
        LeadRepository leadRepository,
        AuditService auditService,
        OllamaAiService ollamaAiService,
        @Value("${leadpilot.allow-external-outbound:false}") boolean allowExternalOutbound
    ) {
        this.workspaceRepository = workspaceRepository;
        this.organizationRepository = organizationRepository;
        this.auditLogRepository = auditLogRepository;
        this.leadRepository = leadRepository;
        this.auditService = auditService;
        this.ollamaAiService = ollamaAiService;
        this.allowExternalOutbound = allowExternalOutbound;
    }

    public record KillSwitchRequest(UUID workspaceId, boolean enabled) {}

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("TEAM_ADMIN") && !ctx.hasPermission("PLATFORM_ADMIN")) {
            throw new SecurityException("Admin permission required");
        }
        List<WorkspaceEntity> workspaces = ctx.superAdmin()
            ? workspaceRepository.findAll()
            : workspaceRepository.findById(ctx.workspaceId()).stream().toList();

        List<Map<String, Object>> tenants = workspaces.stream().map(w -> {
            String orgName = organizationRepository.findById(w.getOrganizationId())
                .map(OrganizationEntity::getName).orElse("LeadPilot Organization");
            Map<String, Object> t = new LinkedHashMap<>();
            t.put("id", w.getId().toString());
            t.put("organizationName", orgName);
            t.put("workspaceName", w.getName());
            t.put("industryCode", w.getIndustryCode());
            t.put("status", w.getStatus());
            t.put("leadCount", leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(w.getId()).size());
            t.put("emergencyKillSwitch", w.isEmergencyKillSwitch());
            return t;
        }).toList();

        List<Map<String, Object>> logs = auditLogRepository.findTop100ByWorkspaceIdOrderByCreatedAtDesc(ctx.workspaceId())
            .stream().map(this::toAuditMap).toList();

        OllamaAiService.OllamaStatus aiStatus = ollamaAiService.inspectAvailability();
        return Map.of(
            "tenants", tenants,
            "auditLogs", logs,
            "systemHealth", Map.of(
                "status", "UP",
                "aiProvider", aiStatus.reachable() ? ("Ollama (" + aiStatus.configuredModel() + ")") : "UNAVAILABLE",
                "ollamaReachable", aiStatus.reachable(),
                "externalOutboundEnabled", allowExternalOutbound
            )
        );
    }

    @PostMapping("/kill-switch")
    public Map<String, Object> toggleKillSwitch(@RequestBody KillSwitchRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("TEAM_ADMIN") && !ctx.hasPermission("PLATFORM_ADMIN")) {
            throw new SecurityException("Admin permission required");
        }
        UUID targetWs = ctx.superAdmin() && req.workspaceId() != null ? req.workspaceId() : ctx.workspaceId();
        WorkspaceEntity ws = workspaceRepository.findById(targetWs)
            .orElseThrow(() -> new IllegalArgumentException("Workspace not found"));
        ws.setEmergencyKillSwitch(req.enabled());
        workspaceRepository.save(ws);
        auditService.record(ctx, req.enabled() ? "KILL_SWITCH_ENABLED" : "KILL_SWITCH_DISABLED", "WORKSPACE", ws.getId().toString());
        return Map.of("workspaceId", ws.getId().toString(), "emergencyKillSwitch", ws.isEmergencyKillSwitch());
    }

    private Map<String, Object> toAuditMap(AuditLogEntity a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId().toString());
        m.put("actorEmail", a.getActorEmail());
        m.put("action", a.getAction());
        m.put("resourceType", a.getResourceType());
        m.put("resourceId", a.getResourceId());
        m.put("workspaceId", a.getWorkspaceId() != null ? a.getWorkspaceId().toString() : "");
        m.put("createdAt", a.getCreatedAt().toString());
        return m;
    }
}
