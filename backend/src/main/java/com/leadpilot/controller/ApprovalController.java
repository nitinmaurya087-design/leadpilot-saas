package com.leadpilot.controller;

import com.leadpilot.domain.ApprovalDecisionEntity;
import com.leadpilot.domain.ApprovalPayloadVersionEntity;
import com.leadpilot.domain.ApprovalRequestEntity;
import com.leadpilot.domain.LeadEntity;
import com.leadpilot.domain.UserEntity;
import com.leadpilot.repository.ApprovalDecisionRepository;
import com.leadpilot.repository.ApprovalPayloadVersionRepository;
import com.leadpilot.repository.ApprovalRequestRepository;
import com.leadpilot.repository.LeadRepository;
import com.leadpilot.repository.UserRepository;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.ApprovalEngineService;
import com.leadpilot.service.DtoMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/approvals")
public class ApprovalController {
    private final ApprovalRequestRepository approvalRepository;
    private final ApprovalPayloadVersionRepository payloadVersionRepository;
    private final ApprovalDecisionRepository decisionRepository;
    private final ApprovalEngineService approvalEngineService;
    private final LeadRepository leadRepository;
    private final UserRepository userRepository;
    private final DtoMapper dtoMapper;

    public ApprovalController(
        ApprovalRequestRepository approvalRepository,
        ApprovalPayloadVersionRepository payloadVersionRepository,
        ApprovalDecisionRepository decisionRepository,
        ApprovalEngineService approvalEngineService,
        LeadRepository leadRepository,
        UserRepository userRepository,
        DtoMapper dtoMapper
    ) {
        this.approvalRepository = approvalRepository;
        this.payloadVersionRepository = payloadVersionRepository;
        this.decisionRepository = decisionRepository;
        this.approvalEngineService = approvalEngineService;
        this.leadRepository = leadRepository;
        this.userRepository = userRepository;
        this.dtoMapper = dtoMapper;
    }

    public record CreateDraftRequest(
        @NotNull UUID leadId,
        @NotBlank String actionType,
        @NotBlank String channel,
        @NotBlank String recipientAddress,
        String subject,
        @NotBlank String content,
        String aiRationale
    ) {}

    public record EditPayloadRequest(
        String recipientAddress,
        String channel,
        String subject,
        @NotBlank String content
    ) {}

    public record DecideRequest(@NotBlank String decision, String comment) {}

    @GetMapping
    public Map<String, Object> listApprovals(@RequestParam(required = false) String status) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<ApprovalRequestEntity> items = approvalRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            items = items.stream().filter(a -> status.equalsIgnoreCase(a.getStatus())).toList();
        }
        List<Map<String, Object>> hydrated = items.stream().map(this::toHydratedMap).toList();
        return Map.of("items", hydrated);
    }

    @GetMapping("/{id}/history")
    public Map<String, Object> history(@PathVariable UUID id) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        approvalRepository.findByIdAndWorkspaceId(id, workspaceId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Approval not found"));

        List<Map<String, Object>> versions = payloadVersionRepository
            .findByApprovalRequestIdOrderByPayloadVersionAsc(id)
            .stream().map(v -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("payloadVersion", v.getPayloadVersion());
                m.put("payloadHash", v.getPayloadHash());
                m.put("recipientAddress", v.getRecipientAddress());
                m.put("channel", v.getChannel());
                m.put("subject", v.getSubject());
                m.put("content", v.getContent());
                m.put("createdAt", v.getCreatedAt().toString());
                return m;
            }).toList();

        List<Map<String, Object>> decisions = decisionRepository
            .findByApprovalRequestIdOrderByDecidedAtAsc(id)
            .stream().map(d -> {
                String actor = userRepository.findById(d.getActorUserId()).map(UserEntity::getFullName).orElse("Workspace Member");
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("decision", d.getDecision());
                m.put("actorName", actor);
                m.put("payloadHash", d.getPayloadHash());
                m.put("comment", d.getComment());
                m.put("decidedAt", d.getDecidedAt().toString());
                return m;
            }).toList();

        return Map.of("versions", versions, "decisions", decisions);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createDraft(@Valid @RequestBody CreateDraftRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("EMAILS_WRITE") && !ctx.hasPermission("CALLS_WRITE")) {
            throw new SecurityException("Write permission required to create outbound drafts");
        }
        ApprovalRequestEntity saved = approvalEngineService.createDraft(
            req.leadId(), req.actionType(), req.channel(), req.recipientAddress(),
            req.subject(), req.content(), req.aiRationale()
        );
        return toHydratedMap(saved);
    }

    @PatchMapping("/{id}")
    public Map<String, Object> editPayload(@PathVariable UUID id, @Valid @RequestBody EditPayloadRequest req) {
        ApprovalRequestEntity updated = approvalEngineService.editPayload(id, req.recipientAddress(), req.channel(), req.subject(), req.content());
        return toHydratedMap(updated);
    }

    @PostMapping("/{id}/decide")
    public Map<String, Object> decide(@PathVariable UUID id, @Valid @RequestBody DecideRequest req) {
        ApprovalRequestEntity updated = approvalEngineService.decide(id, req.decision(), req.comment());
        return toHydratedMap(updated);
    }

    @PostMapping("/{id}/execute")
    public Map<String, Object> execute(
        @PathVariable UUID id,
        @RequestHeader(value = "Idempotency-Key") String idempotencyKey
    ) {
        ApprovalRequestEntity updated = approvalEngineService.execute(id, idempotencyKey);
        return toHydratedMap(updated);
    }

    private Map<String, Object> toHydratedMap(ApprovalRequestEntity a) {
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(a.getLeadId(), a.getWorkspaceId()).orElse(null);
        String reqName = a.getRequestedByUserId() != null
            ? userRepository.findById(a.getRequestedByUserId()).map(UserEntity::getFullName).orElse("Workspace Member")
            : "Workspace Member";
        String appName = a.getApprovedByUserId() != null
            ? userRepository.findById(a.getApprovedByUserId()).map(UserEntity::getFullName).orElse(null)
            : null;
        return dtoMapper.toApprovalMap(a, lead, reqName, appName);
    }
}
