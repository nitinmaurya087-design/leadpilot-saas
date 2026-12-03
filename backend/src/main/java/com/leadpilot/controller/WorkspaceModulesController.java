package com.leadpilot.controller;

import com.leadpilot.adapter.OutboundChannelAdapters;
import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class WorkspaceModulesController {
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final InvitationRepository invitationRepository;
    private final VerticalConfigRepository verticalConfigRepository;
    private final IntegrationConnectionRepository integrationRepository;
    private final LeadRepository leadRepository;
    private final CampaignRepository campaignRepository;
    private final AgentRunRepository agentRunRepository;
    private final NotificationRepository notificationRepository;
    private final OutboundChannelAdapters.ProviderRegistry providerRegistry;
    private final AuditService auditService;

    public WorkspaceModulesController(
        WorkspaceRepository workspaceRepository,
        WorkspaceMemberRepository memberRepository,
        UserRepository userRepository,
        InvitationRepository invitationRepository,
        VerticalConfigRepository verticalConfigRepository,
        IntegrationConnectionRepository integrationRepository,
        LeadRepository leadRepository,
        CampaignRepository campaignRepository,
        AgentRunRepository agentRunRepository,
        NotificationRepository notificationRepository,
        OutboundChannelAdapters.ProviderRegistry providerRegistry,
        AuditService auditService
    ) {
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.invitationRepository = invitationRepository;
        this.verticalConfigRepository = verticalConfigRepository;
        this.integrationRepository = integrationRepository;
        this.leadRepository = leadRepository;
        this.campaignRepository = campaignRepository;
        this.agentRunRepository = agentRunRepository;
        this.notificationRepository = notificationRepository;
        this.providerRegistry = providerRegistry;
        this.auditService = auditService;
    }

    public record InviteRequest(@Email @NotBlank String email, String role) {}
    public record SwitchPlanRequest(@NotBlank String planCode) {}

    @GetMapping("/industries/current")
    public Map<String, Object> getCurrentIndustry() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        return verticalConfigRepository.findFirstByWorkspaceId(workspaceId)
            .map(VerticalConfigEntity::getConfigJson)
            .orElse(Map.of(
                "industryCode", "real-estate",
                "industryName", "Real Estate",
                "humanApprovalMandatory", true
            ));
    }

    @PutMapping("/industries/current")
    @Transactional
    public Map<String, Object> updateIndustry(@RequestBody Map<String, Object> payload) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("TEAM_ADMIN")) {
            throw new SecurityException("Admin permission required");
        }
        VerticalConfigEntity vc = verticalConfigRepository.findFirstByWorkspaceId(ctx.workspaceId())
            .orElseGet(() -> {
                VerticalConfigEntity v = new VerticalConfigEntity();
                v.setWorkspaceId(ctx.workspaceId());
                v.setIndustryCode("real-estate");
                return v;
            });
        Map<String, Object> merged = new LinkedHashMap<>(vc.getConfigJson());
        merged.putAll(payload);
        vc.setConfigJson(merged);
        vc.setUpdatedAt(Instant.now());
        verticalConfigRepository.save(vc);
        auditService.record(ctx, "INDUSTRY_CONFIG_UPDATED", "VERTICAL_CONFIG", vc.getId().toString());
        return merged;
    }

    @GetMapping("/team")
    public Map<String, Object> team() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> members = memberRepository.findByWorkspaceIdAndStatus(workspaceId, "ACTIVE")
            .stream().map(m -> {
                UserEntity u = userRepository.findById(m.getUserId()).orElse(null);
                Map<String, Object> mm = new LinkedHashMap<>();
                mm.put("id", m.getId().toString());
                mm.put("userId", m.getUserId().toString());
                mm.put("fullName", u != null ? u.getFullName() : "Member");
                mm.put("email", u != null ? u.getEmail() : "");
                mm.put("role", m.getRoleCode());
                mm.put("status", m.getStatus());
                mm.put("joinedAt", m.getJoinedAt().toString());
                return mm;
            }).toList();

        List<Map<String, Object>> invitations = invitationRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream().map(i -> {
                Map<String, Object> im = new LinkedHashMap<>();
                im.put("id", i.getId().toString());
                im.put("email", i.getEmail());
                im.put("role", i.getRoleCode());
                im.put("status", i.getStatus());
                im.put("createdAt", i.getCreatedAt().toString());
                return im;
            }).toList();

        return Map.of("members", members, "invitations", invitations);
    }

    @PostMapping("/team/invite")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> invite(@Valid @RequestBody InviteRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("TEAM_ADMIN")) {
            throw new SecurityException("TEAM_ADMIN permission required");
        }
        InvitationEntity inv = new InvitationEntity();
        inv.setWorkspaceId(ctx.workspaceId());
        inv.setEmail(req.email().trim().toLowerCase());
        inv.setRoleCode(req.role() != null && !req.role().isBlank() ? req.role() : "SALES_AGENT");
        inv.setInvitedByUserId(ctx.userId());
        inv.setStatus("PENDING");
        inv = invitationRepository.save(inv);
        auditService.record(ctx, "TEAM_MEMBER_INVITED", "INVITATION", inv.getId().toString());
        return Map.of(
            "id", inv.getId().toString(),
            "email", inv.getEmail(),
            "role", inv.getRoleCode(),
            "status", inv.getStatus(),
            "createdAt", inv.getCreatedAt().toString()
        );
    }

    @GetMapping("/integrations")
    public Map<String, Object> integrations() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        return Map.of("items", providerRegistry.workspaceProviderStates(workspaceId));
    }

    @GetMapping("/billing")
    public Map<String, Object> billing() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        WorkspaceEntity ws = workspaceRepository.findById(workspaceId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workspace not found"));
        int leadsCount = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(workspaceId).size();
        int seatsCount = memberRepository.findByWorkspaceIdAndStatus(workspaceId, "ACTIVE").size();
        int campsCount = campaignRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId).size();
        int aiCount = agentRunRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId).size();

        List<Map<String, Object>> plans = List.of(
            plan("FREE_DEMO", "Starter Workspace", "$0 (Self-Hosted)", 5, 250, 5, 500, List.of("Local Ollama AI + PostgreSQL", "Full Human Approval Gate", "BYO SMTP / WhatsApp / Twilio")),
            plan("STARTER", "Starter", "$49 / mo (Plan Tier)", 10, 2500, 20, 2500, List.of("Multi-industry fields", "Buyer & Seller pipelines", "CSV import/export")),
            plan("PROFESSIONAL", "Professional", "$149 / mo (Plan Tier)", 25, 15000, 100, 15000, List.of("All 10 AI specialist agents", "Visual workflow automation", "Team role hierarchy")),
            plan("BUSINESS", "Business", "$349 / mo (Plan Tier)", 75, 75000, 500, 60000, List.of("Multi-workspace orgs", "Compliance export jobs", "Priority SLA config")),
            plan("ENTERPRISE", "Enterprise", "Custom (Plan Tier)", 500, 500000, 5000, 500000, List.of("Dedicated deployment", "Custom SSO & audit retention", "Custom transport hooks"))
        );

        Map<String, Object> activePlan = plans.stream()
            .filter(p -> ws.getPlanCode().equals(p.get("code")))
            .findFirst()
            .orElse(plans.getFirst());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("planCode", activePlan.get("code"));
        out.put("planName", activePlan.get("name"));
        out.put("subscriptionState", "SELF_HOSTED");
        out.put("billingAdapter", "PostgreSQL Plan Entitlements");
        out.put("note", "No paid payment gateway connected. Plan switching updates local workspace entitlements without billing.");
        out.put("quotas", Map.of(
            "seatsUsed", seatsCount,
            "seatsLimit", activePlan.get("seatsLimit"),
            "leadsUsed", leadsCount,
            "leadsLimit", activePlan.get("leadsLimit"),
            "campaignsUsed", campsCount,
            "campaignsLimit", activePlan.get("campaignsLimit"),
            "aiRunsUsed", aiCount,
            "aiRunsLimit", activePlan.get("aiRunsLimit")
        ));
        out.put("availablePlans", plans);
        return out;
    }

    @PostMapping("/billing/demo-plan")
    @Transactional
    public Map<String, Object> switchPlan(@Valid @RequestBody SwitchPlanRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("BILLING_MANAGE")) {
            throw new SecurityException("BILLING_MANAGE permission required");
        }
        WorkspaceEntity ws = workspaceRepository.findById(ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workspace not found"));
        ws.setPlanCode(req.planCode());
        workspaceRepository.save(ws);
        auditService.record(ctx, "DEMO_PLAN_CONFIG_CHANGED", "BILLING", req.planCode());
        return billing();
    }

    @GetMapping("/notifications")
    public Map<String, Object> notifications() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> items = notificationRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream().map(this::toNotificationMap).toList();
        return Map.of("items", items);
    }

    @PostMapping("/notifications/{id}/read")
    @Transactional
    public Map<String, Object> markNotificationRead(@PathVariable UUID id) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        NotificationEntity n = notificationRepository.findByIdAndWorkspaceId(id, workspaceId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        n.setRead(true);
        n = notificationRepository.save(n);
        return toNotificationMap(n);
    }

    private Map<String, Object> plan(String code, String name, String price, int seats, int leads, int camps, int ai, List<String> highlights) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("code", code);
        p.put("name", name);
        p.put("monthlyDisplayPrice", price);
        p.put("seatsLimit", seats);
        p.put("leadsLimit", leads);
        p.put("campaignsLimit", camps);
        p.put("aiRunsLimit", ai);
        p.put("highlights", highlights);
        return p;
    }

    private Map<String, Object> toNotificationMap(NotificationEntity n) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", n.getId().toString());
        out.put("workspaceId", n.getWorkspaceId().toString());
        out.put("type", n.getType());
        out.put("title", n.getTitle());
        out.put("body", n.getBody());
        out.put("deepLink", n.getDeepLink());
        out.put("read", n.isRead());
        out.put("isSimulated", n.isSimulated());
        out.put("createdAt", n.getCreatedAt().toString());
        return out;
    }
}
