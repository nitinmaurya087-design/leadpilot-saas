package com.leadpilot.service;

import com.leadpilot.adapter.ProviderAdapters;
import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class ApprovalEngineService {
    private final ApprovalRequestRepository approvalRepository;
    private final ApprovalPayloadVersionRepository payloadVersionRepository;
    private final ApprovalDecisionRepository decisionRepository;
    private final ActionExecutionRecordRepository executionRepository;
    private final LeadRepository leadRepository;
    private final SuppressionRecordRepository suppressionRepository;
    private final WorkspaceRepository workspaceRepository;
    private final LeadActivityRepository leadActivityRepository;
    private final AuditService auditService;
    private final RealChannelTransports realChannelTransports;
    private final boolean allowExternalOutbound;

    public ApprovalEngineService(
        ApprovalRequestRepository approvalRepository,
        ApprovalPayloadVersionRepository payloadVersionRepository,
        ApprovalDecisionRepository decisionRepository,
        ActionExecutionRecordRepository executionRepository,
        LeadRepository leadRepository,
        SuppressionRecordRepository suppressionRepository,
        WorkspaceRepository workspaceRepository,
        LeadActivityRepository leadActivityRepository,
        AuditService auditService,
        RealChannelTransports realChannelTransports,
        @Value("${leadpilot.allow-external-outbound:false}") boolean allowExternalOutbound
    ) {
        this.approvalRepository = approvalRepository;
        this.payloadVersionRepository = payloadVersionRepository;
        this.decisionRepository = decisionRepository;
        this.executionRepository = executionRepository;
        this.leadRepository = leadRepository;
        this.suppressionRepository = suppressionRepository;
        this.workspaceRepository = workspaceRepository;
        this.leadActivityRepository = leadActivityRepository;
        this.auditService = auditService;
        this.realChannelTransports = realChannelTransports;
        this.allowExternalOutbound = allowExternalOutbound;
    }

    public String computePayloadHash(UUID workspaceId, UUID leadId, String channel, String recipient, String subject, String content) {
        String canonical = String.join("|",
            workspaceId.toString(),
            leadId.toString(),
            channel == null ? "" : channel,
            recipient == null ? "" : recipient.trim().toLowerCase(),
            subject == null ? "" : subject,
            content == null ? "" : content
        );
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    @Transactional
    public ApprovalRequestEntity createDraft(UUID leadId, String actionType, String channel, String recipient, String subject, String content, String rationale) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(leadId, ctx.workspaceId())
            .orElseThrow(() -> new IllegalArgumentException("Lead not found in active workspace"));

        List<String> warnings = new ArrayList<>();
        if (lead.isDoNotContact() || "UNSUBSCRIBED".equals(lead.getConsentStatus())) {
            warnings.add("CRITICAL: Lead is unsubscribed / Do-Not-Contact. Execution will be blocked.");
        } else if (!"GRANTED".equals(lead.getConsentStatus())) {
            warnings.add("Consent status is " + lead.getConsentStatus() + "; confirm consent before approving.");
        }

        ApprovalRequestEntity req = new ApprovalRequestEntity();
        req.setWorkspaceId(ctx.workspaceId());
        req.setLeadId(lead.getId());
        req.setActionType(actionType);
        req.setChannel(channel);
        req.setRecipientAddress(recipient);
        req.setSubject(subject);
        req.setContent(content);
        req.setAiRationale(rationale == null ? "" : rationale);
        req.setRiskWarnings(warnings);
        req.setPayloadHash(computePayloadHash(ctx.workspaceId(), lead.getId(), channel, recipient, subject, content));
        req.setStatus("PENDING");
        req.setRequestedByUserId(ctx.userId());
        req.setExpiresAt(Instant.now().plus(48, ChronoUnit.HOURS));
        req.setExecutionMode(allowExternalOutbound ? "LIVE" : "DEMO");

        ApprovalRequestEntity saved = approvalRepository.save(req);
        recordPayloadVersion(saved);
        auditService.record(ctx, "APPROVAL_REQUESTED", "APPROVAL_REQUEST", saved.getId().toString());
        return saved;
    }

    @Transactional
    public ApprovalRequestEntity editPayload(UUID approvalId, String newRecipient, String newChannel, String newSubject, String newContent) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        ApprovalRequestEntity req = approvalRepository.findByIdAndWorkspaceId(approvalId, ctx.workspaceId())
            .orElseThrow(() -> new SecurityException("Approval not found in workspace"));

        String recipient = newRecipient != null ? newRecipient : req.getRecipientAddress();
        String channel = newChannel != null ? newChannel : req.getChannel();
        String subject = newSubject != null ? newSubject : req.getSubject();
        String newHash = computePayloadHash(ctx.workspaceId(), req.getLeadId(), channel, recipient, subject, newContent);

        req.setRecipientAddress(recipient);
        req.setChannel(channel);
        req.setSubject(subject);
        req.setContent(newContent);
        if (!newHash.equals(req.getPayloadHash())) {
            req.setPayloadHash(newHash);
            req.setPayloadVersion(req.getPayloadVersion() + 1);
            if ("APPROVED".equals(req.getStatus())) {
                req.setStatus("INVALIDATED");
                req.setApprovedByUserId(null);
            }
            recordPayloadVersion(req);
        }
        req.setUpdatedAt(Instant.now());
        auditService.record(ctx, "APPROVAL_EDITED", "APPROVAL_REQUEST", req.getId().toString());
        return approvalRepository.save(req);
    }

    @Transactional
    public ApprovalRequestEntity decide(UUID approvalId, String decision, String comment) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("APPROVALS_DECIDE")) {
            throw new SecurityException("Insufficient permission: APPROVALS_DECIDE required");
        }
        ApprovalRequestEntity req = approvalRepository.findByIdAndWorkspaceId(approvalId, ctx.workspaceId())
            .orElseThrow(() -> new SecurityException("Approval not found in workspace"));

        if ("APPROVE".equalsIgnoreCase(decision)) {
            req.setStatus("APPROVED");
            req.setApprovedByUserId(ctx.userId());
        } else {
            req.setStatus("REJECTED");
        }
        req.setDecisionComment(comment);
        req.setUpdatedAt(Instant.now());

        ApprovalDecisionEntity dec = new ApprovalDecisionEntity();
        dec.setApprovalRequestId(req.getId());
        dec.setActorUserId(ctx.userId());
        dec.setDecision(req.getStatus());
        dec.setPayloadHash(req.getPayloadHash());
        dec.setComment(comment);
        decisionRepository.save(dec);

        auditService.record(ctx, "APPROVAL_" + req.getStatus(), "APPROVAL_REQUEST", req.getId().toString());
        return approvalRepository.save(req);
    }

    @Transactional
    public ApprovalRequestEntity execute(UUID approvalId, String idempotencyKey) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("OUTBOUND_EXECUTE")) {
            throw new SecurityException("Insufficient permission: OUTBOUND_EXECUTE required");
        }
        ApprovalRequestEntity req = approvalRepository.findByIdAndWorkspaceId(approvalId, ctx.workspaceId())
            .orElseThrow(() -> new SecurityException("Approval not found in workspace"));

        Optional<ActionExecutionRecordEntity> existingIdem =
            executionRepository.findByWorkspaceIdAndIdempotencyKey(ctx.workspaceId(), idempotencyKey);
        if (existingIdem.isPresent() || executionRepository.findByApprovalRequestId(req.getId()).isPresent()) {
            throw new IllegalStateException("Duplicate execution blocked by idempotency guard");
        }

        if (!"APPROVED".equals(req.getStatus())) {
            throw new IllegalStateException("Outbound execution blocked: approval status is " + req.getStatus());
        }
        if (Instant.now().isAfter(req.getExpiresAt())) {
            req.setStatus("EXPIRED");
            approvalRepository.save(req);
            throw new IllegalStateException("Outbound execution blocked: approval expired");
        }

        String currentHash = computePayloadHash(
            ctx.workspaceId(), req.getLeadId(), req.getChannel(), req.getRecipientAddress(), req.getSubject(), req.getContent()
        );
        if (!currentHash.equals(req.getPayloadHash())) {
            req.setStatus("INVALIDATED");
            approvalRepository.save(req);
            throw new SecurityException("Outbound execution blocked: payload hash mismatch");
        }

        WorkspaceEntity workspace = workspaceRepository.findById(ctx.workspaceId())
            .orElseThrow(() -> new SecurityException("Workspace missing"));
        if (workspace.isEmergencyKillSwitch()) {
            throw new IllegalStateException("Outbound execution blocked by workspace emergency kill switch");
        }

        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(req.getLeadId(), ctx.workspaceId())
            .orElseThrow(() -> new IllegalStateException("Lead missing"));
        if (lead.isDoNotContact()
            || "UNSUBSCRIBED".equals(lead.getConsentStatus())
            || "DO_NOT_CONTACT".equals(lead.getConsentStatus())
            || suppressionRepository.existsByWorkspaceIdAndIdentifierValueIgnoreCase(ctx.workspaceId(), req.getRecipientAddress())) {
            throw new IllegalStateException("Outbound execution blocked: lead is suppressed or unsubscribed");
        }

        boolean configured = switch (req.getChannel()) {
            case "WHATSAPP" -> realChannelTransports.isWhatsAppConfigured(ctx.workspaceId());
            case "CALL", "SMS" -> realChannelTransports.isTelephonyConfigured(ctx.workspaceId());
            default -> realChannelTransports.isEmailConfigured(ctx.workspaceId());
        };
        if (!configured) {
            List<String> reqCreds = realChannelTransports.missingCredentialsForChannel(req.getChannel());
            throw new ResponseStatusException(
                HttpStatus.PRECONDITION_REQUIRED,
                "External " + req.getChannel() + " provider is not configured. Required credentials: " + String.join(", ", reqCreds) + ". Delivery was NOT simulated."
            );
        }

        ProviderAdapters.DispatchResult dispatch = realChannelTransports.dispatch(
            ctx.workspaceId(),
            req.getChannel(),
            req.getRecipientAddress(),
            req.getSubject(),
            req.getContent()
        );

        ActionExecutionRecordEntity exec = new ActionExecutionRecordEntity();
        exec.setWorkspaceId(ctx.workspaceId());
        exec.setApprovalRequestId(req.getId());
        exec.setIdempotencyKey(idempotencyKey);
        exec.setPayloadHash(currentHash);
        exec.setExecutionMode("LIVE");
        exec.setProviderName(dispatch.providerName());
        exec.setStatus(dispatch.success() ? "COMPLETED" : "FAILED");
        exec.setProviderMessageId(dispatch.providerMessageId());
        executionRepository.save(exec);

        req.setStatus(dispatch.success() ? "COMPLETED" : "FAILED");
        req.setExecutedAt(Instant.now());
        req.setExecutionMode("LIVE");
        req.setProviderResult(dispatch.detail());
        req.setUpdatedAt(Instant.now());

        LeadActivityEntity activity = new LeadActivityEntity();
        activity.setWorkspaceId(ctx.workspaceId());
        activity.setLeadId(lead.getId());
        activity.setActivityType("EXECUTION");
        activity.setTitle(req.getChannel() + (dispatch.success() ? " Sent (LIVE)" : " Delivery Failed"));
        activity.setDescription(dispatch.detail());
        activity.setActorName(ctx.email());
        activity.setExecutionMode("LIVE");
        leadActivityRepository.save(activity);

        auditService.record(ctx, dispatch.success() ? "OUTBOUND_EXECUTED_LIVE" : "OUTBOUND_FAILED", "APPROVAL_REQUEST", req.getId().toString());
        return approvalRepository.save(req);
    }

    private void recordPayloadVersion(ApprovalRequestEntity req) {
        ApprovalPayloadVersionEntity v = new ApprovalPayloadVersionEntity();
        v.setApprovalRequestId(req.getId());
        v.setPayloadVersion(req.getPayloadVersion());
        v.setPayloadHash(req.getPayloadHash());
        v.setRecipientAddress(req.getRecipientAddress());
        v.setChannel(req.getChannel());
        v.setSubject(req.getSubject());
        v.setContent(req.getContent());
        payloadVersionRepository.save(v);
    }
}
