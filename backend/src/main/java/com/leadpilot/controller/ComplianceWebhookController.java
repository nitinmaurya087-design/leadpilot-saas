package com.leadpilot.controller;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.DtoMapper;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class ComplianceWebhookController {
    private final LeadRepository leadRepository;
    private final LeadScoreRepository scoreRepository;
    private final ExportJobRepository exportJobRepository;
    private final DataDeletionRequestRepository deletionRepository;
    private final SuppressionRecordRepository suppressionRepository;
    private final ProviderWebhookEventRepository webhookRepository;
    private final AuditLogRepository auditLogRepository;
    private final DtoMapper dtoMapper;
    private final AuditService auditService;
    private final String webhookSecret;

    public ComplianceWebhookController(
        LeadRepository leadRepository,
        LeadScoreRepository scoreRepository,
        ExportJobRepository exportJobRepository,
        DataDeletionRequestRepository deletionRepository,
        SuppressionRecordRepository suppressionRepository,
        ProviderWebhookEventRepository webhookRepository,
        AuditLogRepository auditLogRepository,
        DtoMapper dtoMapper,
        AuditService auditService,
        @Value("${leadpilot.jwt-secret}") String webhookSecret
    ) {
        this.leadRepository = leadRepository;
        this.scoreRepository = scoreRepository;
        this.exportJobRepository = exportJobRepository;
        this.deletionRepository = deletionRepository;
        this.suppressionRepository = suppressionRepository;
        this.webhookRepository = webhookRepository;
        this.auditLogRepository = auditLogRepository;
        this.dtoMapper = dtoMapper;
        this.auditService = auditService;
        this.webhookSecret = webhookSecret;
    }

    @GetMapping("/compliance/export")
    @Transactional
    public Map<String, Object> exportWorkspaceData() {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("EXPORTS_RUN")) {
            throw new SecurityException("EXPORTS_RUN permission required");
        }
        ExportJobEntity job = new ExportJobEntity();
        job.setWorkspaceId(ctx.workspaceId());
        job.setRequestedByUserId(ctx.userId());
        job.setExportType("FULL_TENANT_PRIVACY_BUNDLE");
        job.setStatus("COMPLETED");
        job = exportJobRepository.save(job);

        List<LeadEntity> leads = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(ctx.workspaceId());
        Map<UUID, LeadScoreEntity> scores = new HashMap<>();
        scoreRepository.findByWorkspaceId(ctx.workspaceId()).forEach(s -> scores.put(s.getLeadId(), s));

        List<Map<String, Object>> leadDtos = leads.stream().map(l -> dtoMapper.toLeadMap(l, scores.get(l.getId()))).toList();
        auditService.record(ctx, "COMPLIANCE_EXPORT_RUN", "EXPORT_JOB", job.getId().toString());
        return Map.of(
            "exportJobId", job.getId().toString(),
            "workspaceId", ctx.workspaceId().toString(),
            "generatedAt", Instant.now().toString(),
            "leadCount", leadDtos.size(),
            "leads", leadDtos,
            "auditEventCount", auditLogRepository.findTop100ByWorkspaceIdOrderByCreatedAtDesc(ctx.workspaceId()).size()
        );
    }

    @PostMapping("/compliance/delete-lead/{id}")
    @Transactional
    public Map<String, Object> requestLeadDeletion(@PathVariable UUID id, @RequestBody(required = false) Map<String, String> body) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found"));

        String reason = body != null && body.get("reason") != null ? body.get("reason") : "User privacy / erasure request";
        if (lead.getEmail() != null && !lead.getEmail().isBlank()
            && !suppressionRepository.existsByWorkspaceIdAndIdentifierValueIgnoreCase(ctx.workspaceId(), lead.getEmail())) {
            SuppressionRecordEntity sup = new SuppressionRecordEntity();
            sup.setWorkspaceId(ctx.workspaceId());
            sup.setLeadId(lead.getId());
            sup.setChannel("ALL");
            sup.setIdentifierValue(lead.getEmail().trim().toLowerCase());
            sup.setReason("Erasure/Deletion Request: " + reason);
            suppressionRepository.save(sup);
        }

        lead.setDoNotContact(true);
        lead.setConsentStatus("DO_NOT_CONTACT");
        lead.setDeletedAt(Instant.now());
        lead.setUpdatedAt(Instant.now());
        leadRepository.save(lead);

        DataDeletionRequestEntity del = new DataDeletionRequestEntity();
        del.setWorkspaceId(ctx.workspaceId());
        del.setLeadId(lead.getId());
        del.setReason(reason);
        del.setStatus("COMPLETED");
        del = deletionRepository.save(del);

        auditService.record(ctx, "LEAD_PRIVACY_DELETED", "DATA_DELETION_REQUEST", del.getId().toString());
        return Map.of("requestId", del.getId().toString(), "leadId", id.toString(), "status", "COMPLETED");
    }

    @PostMapping("/webhooks/{provider}")
    @Transactional
    public Map<String, Object> receiveWebhook(
        @PathVariable String provider,
        @RequestHeader(value = "X-LeadPilot-Signature", required = false) String signature,
        @RequestBody Map<String, Object> payload
    ) {
        boolean valid = verifyHmac(provider, payload.toString(), signature);
        ProviderWebhookEventEntity ev = new ProviderWebhookEventEntity();
        ev.setProviderCode(provider);
        ev.setSignatureValid(valid);
        ev.setPayloadJson(payload);
        webhookRepository.save(ev);

        if (!valid) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or missing webhook signature");
        }
        return Map.of("accepted", true, "provider", provider, "eventId", ev.getId().toString());
    }

    private boolean verifyHmac(String provider, String body, String signature) {
        if (signature == null || signature.isBlank()) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expected = HexFormat.of().formatHex(mac.doFinal((provider + ":" + body).getBytes(StandardCharsets.UTF_8)));
            return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }
}
