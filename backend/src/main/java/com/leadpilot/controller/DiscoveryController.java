package com.leadpilot.controller;

import com.leadpilot.domain.DiscoveryJobEntity;
import com.leadpilot.domain.DiscoveryResultEntity;
import com.leadpilot.domain.LeadEntity;
import com.leadpilot.domain.LeadScoreEntity;
import com.leadpilot.repository.DiscoveryJobRepository;
import com.leadpilot.repository.DiscoveryResultRepository;
import com.leadpilot.repository.LeadRepository;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.DtoMapper;
import com.leadpilot.service.LeadScoringService;
import com.leadpilot.service.RealDiscoveryService;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1/discovery")
public class DiscoveryController {
    private final DiscoveryJobRepository jobRepository;
    private final DiscoveryResultRepository resultRepository;
    private final LeadRepository leadRepository;
    private final RealDiscoveryService realDiscoveryService;
    private final LeadScoringService scoringService;
    private final DtoMapper dtoMapper;
    private final AuditService auditService;

    public DiscoveryController(
        DiscoveryJobRepository jobRepository,
        DiscoveryResultRepository resultRepository,
        LeadRepository leadRepository,
        RealDiscoveryService realDiscoveryService,
        LeadScoringService scoringService,
        DtoMapper dtoMapper,
        AuditService auditService
    ) {
        this.jobRepository = jobRepository;
        this.resultRepository = resultRepository;
        this.leadRepository = leadRepository;
        this.realDiscoveryService = realDiscoveryService;
        this.scoringService = scoringService;
        this.dtoMapper = dtoMapper;
        this.auditService = auditService;
    }

    @PostMapping("/search")
    @Transactional
    public Map<String, Object> search(@RequestBody Map<String, Object> criteria) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("DISCOVERY_RUN")) {
            throw new SecurityException("DISCOVERY_RUN permission required");
        }

        Set<String> existingEmails = new HashSet<>();
        for (LeadEntity l : leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(ctx.workspaceId())) {
            if (l.getEmail() != null) existingEmails.add(l.getEmail().trim().toLowerCase());
        }

        RealDiscoveryService.DiscoverySearchOutput out = realDiscoveryService.search(
            ctx.workspaceId(),
            str(criteria.get("industryCode")),
            str(criteria.get("city")),
            str(criteria.get("area")),
            str(criteria.get("category")),
            str(criteria.get("propertyType")),
            existingEmails
        );

        DiscoveryJobEntity job = new DiscoveryJobEntity();
        job.setWorkspaceId(ctx.workspaceId());
        job.setRequestedByUserId(ctx.userId());
        job.setCriteriaJson(criteria);
        job.setMode(out.mode());
        job.setResultCount(out.candidates().size());
        job = jobRepository.save(job);

        for (Map<String, Object> c : out.candidates()) {
            String code = String.valueOf(c.get("id"));
            DiscoveryResultEntity res = resultRepository
                .findByWorkspaceIdAndCandidateCode(ctx.workspaceId(), code)
                .orElseGet(DiscoveryResultEntity::new);
            res.setWorkspaceId(ctx.workspaceId());
            res.setJobId(job.getId());
            res.setCandidateCode(code);
            res.setCandidateJson(c);
            resultRepository.save(res);
        }

        auditService.record(ctx, "DISCOVERY_SEARCH", "DISCOVERY_JOB", job.getId().toString());
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("jobId", job.getId().toString());
        resp.put("configured", out.configured());
        resp.put("provider", out.provider());
        resp.put("mode", out.mode());
        resp.put("message", out.message());
        resp.put("requiredCredentials", out.requiredCredentials());
        resp.put("candidates", out.candidates());
        return resp;
    }

    @PostMapping("/candidates/{candidateId}/import")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> importCandidate(@PathVariable String candidateId) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("DISCOVERY_RUN")) {
            throw new SecurityException("DISCOVERY_RUN permission required");
        }

        DiscoveryResultEntity res = resultRepository
            .findByWorkspaceIdAndCandidateCode(ctx.workspaceId(), candidateId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discovery candidate not found"));

        Map<String, Object> c = res.getCandidateJson();
        String category = String.valueOf(c.getOrDefault("category", "BUYER"));
        String city = String.valueOf(c.getOrDefault("city", ""));
        String area = String.valueOf(c.getOrDefault("area", ""));
        String propType = String.valueOf(c.getOrDefault("propertyType", "Property"));

        LeadEntity lead = new LeadEntity();
        lead.setWorkspaceId(ctx.workspaceId());
        lead.setFullName(String.valueOf(c.get("fullName")));
        lead.setEmail(c.get("email") != null ? String.valueOf(c.get("email")) : null);
        lead.setPhone(c.get("phone") != null ? String.valueOf(c.get("phone")) : null);
        lead.setCategory(category);
        lead.setStage("NEW");
        lead.setIndustryCode("real-estate");
        lead.setSourceType(String.valueOf(c.getOrDefault("sourceType", "PARTNER_API")));
        lead.setSourceAttribution(String.valueOf(c.getOrDefault("sourceAttribution", "External Discovery Provider")));
        lead.setDataConfidence(c.get("dataConfidence") instanceof Number n ? n.intValue() : 85);
        lead.setLastVerifiedAt(Instant.now());
        lead.setAssignedAgentId(ctx.userId());
        lead.setAssignedAgentName(ctx.email());
        lead.setConsentStatus("PENDING");
        lead.setConsentSource("Discovery Import (Verify Consent Before Outreach)");
        lead.setTags(List.of("discovery-import"));
        lead.setAiSummary(c.get("notes") != null ? String.valueOf(c.get("notes")) : null);
        lead.setDemo(false);

        String loc = String.join(", ", Arrays.stream(new String[]{area, city}).filter(s -> s != null && !s.isBlank()).toList());
        if ("SELLER".equals(category)) {
            lead.setSellerProfile(Map.of("propertyLocation", loc, "propertyType", propType));
        } else {
            lead.setBuyerProfile(Map.of("preferredLocation", loc, "propertyType", propType));
        }
        lead = leadRepository.save(lead);

        res.setImportedLeadId(lead.getId());
        resultRepository.save(res);

        LeadScoreEntity score = scoringService.scoreAndSave(lead, null, null);
        auditService.record(ctx, "DISCOVERY_IMPORTED", "LEAD", lead.getId().toString());
        return dtoMapper.toLeadMap(lead, score);
    }

    private String str(Object o) {
        return o == null ? null : String.valueOf(o);
    }
}
