package com.leadpilot.controller;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.DtoMapper;
import com.leadpilot.service.LeadScoringService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1/leads")
public class LeadController {
    private final LeadRepository leadRepository;
    private final LeadScoreRepository leadScoreRepository;
    private final LeadActivityRepository activityRepository;
    private final ApprovalRequestRepository approvalRepository;
    private final DealRepository dealRepository;
    private final PipelineRepository pipelineRepository;
    private final PipelineStageRepository stageRepository;
    private final SuppressionRecordRepository suppressionRepository;
    private final UserRepository userRepository;
    private final LeadScoringService scoringService;
    private final DtoMapper dtoMapper;
    private final AuditService auditService;

    public LeadController(
        LeadRepository leadRepository,
        LeadScoreRepository leadScoreRepository,
        LeadActivityRepository activityRepository,
        ApprovalRequestRepository approvalRepository,
        DealRepository dealRepository,
        PipelineRepository pipelineRepository,
        PipelineStageRepository stageRepository,
        SuppressionRecordRepository suppressionRepository,
        UserRepository userRepository,
        LeadScoringService scoringService,
        DtoMapper dtoMapper,
        AuditService auditService
    ) {
        this.leadRepository = leadRepository;
        this.leadScoreRepository = leadScoreRepository;
        this.activityRepository = activityRepository;
        this.approvalRepository = approvalRepository;
        this.dealRepository = dealRepository;
        this.pipelineRepository = pipelineRepository;
        this.stageRepository = stageRepository;
        this.suppressionRepository = suppressionRepository;
        this.userRepository = userRepository;
        this.scoringService = scoringService;
        this.dtoMapper = dtoMapper;
        this.auditService = auditService;
    }

    public record CreateLeadRequest(
        @NotBlank String fullName,
        String email,
        String phone,
        String companyName,
        @NotBlank String category,
        String stage,
        String industryCode,
        String sourceType,
        String sourceAttribution,
        Integer dataConfidence,
        List<String> contactPreferences,
        String consentStatus,
        String consentSource,
        Boolean doNotContact,
        List<String> tags,
        Map<String, Object> customFields,
        Map<String, Object> buyerProfile,
        Map<String, Object> sellerProfile,
        String aiSummary
    ) {}

    public record CsvImportRequest(List<Map<String, String>> rows) {}
    public record AddNoteRequest(@NotBlank String content) {}
    public record ScoreRequest(Integer overallScore, String reason) {}
    public record UnsubscribeRequest(String reason) {}
    public record MergeLeadsRequest(@NotBlank String primaryLeadId, @NotBlank String duplicateLeadId) {}

    @GetMapping
    public Map<String, Object> listLeads(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String stage,
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "50") int pageSize
    ) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<LeadEntity> leads = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(workspaceId);

        Map<UUID, LeadScoreEntity> scoresByLead = new HashMap<>();
        for (LeadScoreEntity sc : leadScoreRepository.findByWorkspaceId(workspaceId)) {
            scoresByLead.put(sc.getLeadId(), sc);
        }

        List<LeadEntity> filtered = leads.stream().filter(l -> {
            if (search != null && !search.isBlank()) {
                String q = search.toLowerCase();
                boolean matchesName = l.getFullName().toLowerCase().contains(q);
                boolean matchesEmail = l.getEmail() != null && l.getEmail().toLowerCase().contains(q);
                boolean matchesSummary = l.getAiSummary() != null && l.getAiSummary().toLowerCase().contains(q);
                if (!matchesName && !matchesEmail && !matchesSummary) return false;
            }
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category) && !category.equalsIgnoreCase(l.getCategory())) {
                return false;
            }
            if (stage != null && !stage.isBlank() && !"ALL".equalsIgnoreCase(stage) && !stage.equalsIgnoreCase(l.getStage())) {
                return false;
            }
            return true;
        }).toList();

        int safePage = Math.max(1, page);
        int safeSize = Math.max(1, Math.min(200, pageSize));
        int fromIdx = Math.min((safePage - 1) * safeSize, filtered.size());
        int toIdx = Math.min(fromIdx + safeSize, filtered.size());

        List<Map<String, Object>> items = filtered.subList(fromIdx, toIdx).stream()
            .map(l -> dtoMapper.toLeadMap(l, scoresByLead.get(l.getId())))
            .toList();

        return Map.of(
            "items", items,
            "total", filtered.size(),
            "page", safePage,
            "pageSize", safeSize
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getLead(@PathVariable UUID id) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(id, workspaceId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found in active workspace"));

        LeadScoreEntity score = leadScoreRepository.findByLeadId(lead.getId()).orElse(null);
        List<Map<String, Object>> activities = activityRepository
            .findByWorkspaceIdAndLeadIdOrderByCreatedAtDesc(workspaceId, lead.getId())
            .stream()
            .map(dtoMapper::toActivityMap)
            .toList();

        List<Map<String, Object>> approvals = approvalRepository
            .findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream()
            .filter(a -> a.getLeadId().equals(lead.getId()))
            .map(a -> dtoMapper.toApprovalMap(a, lead, resolveUserName(a.getRequestedByUserId()), resolveUserName(a.getApprovedByUserId())))
            .toList();

        List<Map<String, Object>> deals = dealRepository
            .findByWorkspaceIdAndLeadIdOrderByUpdatedAtDesc(workspaceId, lead.getId())
            .stream()
            .map(d -> dtoMapper.toDealMap(d, resolvePipelineName(d.getPipelineId()), resolveStageName(d.getStageId()), lead.getFullName(), null, resolveUserName(d.getOwnerUserId())))
            .toList();

        return ResponseEntity.ok(Map.of(
            "lead", dtoMapper.toLeadMap(lead, score),
            "activities", activities,
            "approvals", approvals,
            "deals", deals
        ));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createLead(@Valid @RequestBody CreateLeadRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }

        LeadEntity entity = new LeadEntity();
        entity.setWorkspaceId(ctx.workspaceId());
        entity.setFullName(req.fullName().trim());
        entity.setEmail(req.email());
        entity.setPhone(req.phone());
        entity.setCompanyName(req.companyName());
        entity.setCategory(req.category());
        entity.setStage(req.stage() != null && !req.stage().isBlank() ? req.stage() : "NEW");
        entity.setIndustryCode(req.industryCode() != null && !req.industryCode().isBlank() ? req.industryCode() : "real-estate");
        entity.setSourceType(req.sourceType() != null && !req.sourceType().isBlank() ? req.sourceType() : "MANUAL");
        entity.setSourceAttribution(req.sourceAttribution() != null && !req.sourceAttribution().isBlank() ? req.sourceAttribution() : "Manual Entry");
        entity.setDataConfidence(req.dataConfidence() != null ? req.dataConfidence() : 75);
        entity.setLastVerifiedAt(Instant.now());
        entity.setAssignedAgentId(ctx.userId());
        entity.setAssignedAgentName(resolveUserName(ctx.userId()));
        entity.setContactPreferences(req.contactPreferences());
        entity.setConsentStatus(req.consentStatus() != null && !req.consentStatus().isBlank() ? req.consentStatus() : "PENDING");
        entity.setConsentSource(req.consentSource() != null && !req.consentSource().isBlank() ? req.consentSource() : "Manual CRM Entry");
        if ("GRANTED".equals(entity.getConsentStatus())) {
            entity.setConsentTimestamp(Instant.now());
        }
        entity.setDoNotContact(Boolean.TRUE.equals(req.doNotContact()));
        entity.setTags(req.tags());
        entity.setCustomFields(req.customFields());
        entity.setBuyerProfile(req.buyerProfile());
        entity.setSellerProfile(req.sellerProfile());
        entity.setAiSummary(req.aiSummary());
        entity.setDemo(true);
        entity = leadRepository.save(entity);

        LeadScoreEntity score = scoringService.scoreAndSave(entity, null, null);
        auditService.record(ctx, "LEAD_CREATED", "LEAD", entity.getId().toString());
        return dtoMapper.toLeadMap(entity, score);
    }

    @PatchMapping("/{id}")
    @Transactional
    public Map<String, Object> updateLead(@PathVariable UUID id, @RequestBody Map<String, Object> patch) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found in active workspace"));

        if (patch.get("fullName") instanceof String s && !s.isBlank()) lead.setFullName(s);
        if (patch.containsKey("email")) lead.setEmail(patch.get("email") != null ? String.valueOf(patch.get("email")) : null);
        if (patch.containsKey("phone")) lead.setPhone(patch.get("phone") != null ? String.valueOf(patch.get("phone")) : null);
        if (patch.containsKey("companyName")) lead.setCompanyName(patch.get("companyName") != null ? String.valueOf(patch.get("companyName")) : null);
        if (patch.get("category") instanceof String s && !s.isBlank()) lead.setCategory(s);
        if (patch.get("stage") instanceof String s && !s.isBlank()) lead.setStage(s);
        if (patch.get("consentStatus") instanceof String s && !s.isBlank()) lead.setConsentStatus(s);
        if (patch.get("aiSummary") instanceof String s) lead.setAiSummary(s);
        if (patch.get("doNotContact") instanceof Boolean b) lead.setDoNotContact(b);
        if (patch.get("assignedAgentId") instanceof String agentIdStr) {
            if (agentIdStr.isBlank()) {
                lead.setAssignedAgentId(null);
            } else {
                UUID agentId = UUID.fromString(agentIdStr);
                lead.setAssignedAgentId(agentId);
                if (!(patch.get("assignedAgentName") instanceof String)) {
                    String resolvedAgent = userRepository.findById(agentId).map(UserEntity::getFullName).orElse(null);
                    if (resolvedAgent != null) {
                        lead.setAssignedAgentName(resolvedAgent);
                    }
                }
            }
        }
        if (patch.get("assignedAgentName") instanceof String s) {
            lead.setAssignedAgentName(s.isBlank() ? null : s.trim());
        }
        if (patch.get("tags") instanceof List<?> rawTags) {
            List<String> normalized = new ArrayList<>();
            for (Object item : rawTags) {
                if (item != null) {
                    String tag = String.valueOf(item).trim();
                    if (!tag.isEmpty() && !normalized.contains(tag)) {
                        normalized.add(tag);
                    }
                }
            }
            lead.setTags(normalized);
        }
        if (patch.get("customFields") instanceof Map<?, ?> rawCustom) {
            Map<String, Object> nextCustom = new LinkedHashMap<>(lead.getCustomFields() != null ? lead.getCustomFields() : Map.of());
            for (Map.Entry<?, ?> entry : rawCustom.entrySet()) {
                if (entry.getKey() != null) {
                    String key = String.valueOf(entry.getKey()).trim();
                    if (!key.isEmpty()) {
                        if (entry.getValue() == null || String.valueOf(entry.getValue()).isBlank()) {
                            nextCustom.remove(key);
                        } else {
                            nextCustom.put(key, entry.getValue());
                        }
                    }
                }
            }
            lead.setCustomFields(nextCustom);
        }
        if (patch.get("buyerProfile") instanceof Map<?, ?> bp) {
            @SuppressWarnings("unchecked")
            Map<String, Object> casted = (Map<String, Object>) bp;
            lead.setBuyerProfile(casted);
        }
        if (patch.get("sellerProfile") instanceof Map<?, ?> sp) {
            @SuppressWarnings("unchecked")
            Map<String, Object> casted = (Map<String, Object>) sp;
            lead.setSellerProfile(casted);
        }
        lead.setUpdatedAt(Instant.now());
        lead = leadRepository.save(lead);
        LeadScoreEntity score = scoringService.scoreAndSave(lead, null, null);
        auditService.record(ctx, "LEAD_UPDATED", "LEAD", lead.getId().toString());
        return dtoMapper.toLeadMap(lead, score);
    }

    @PostMapping("/{id}/notes")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> addNote(@PathVariable UUID id, @Valid @RequestBody AddNoteRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }
        leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found in active workspace"));

        LeadActivityEntity act = new LeadActivityEntity();
        act.setWorkspaceId(ctx.workspaceId());
        act.setLeadId(id);
        act.setActivityType("NOTE");
        act.setTitle("Advisor Note Added");
        act.setDescription(req.content().trim());
        act.setActorName(resolveUserName(ctx.userId()));
        act.setExecutionMode("DEMO");
        act = activityRepository.save(act);

        auditService.record(ctx, "LEAD_NOTE_ADDED", "LEAD", id.toString());
        return dtoMapper.toActivityMap(act);
    }

    @PostMapping("/{id}/score")
    @Transactional
    public Map<String, Object> rescore(@PathVariable UUID id, @RequestBody(required = false) ScoreRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found in active workspace"));

        LeadScoreEntity score = scoringService.scoreAndSave(
            lead,
            req != null ? req.overallScore() : null,
            req != null ? req.reason() : null
        );
        lead.setUpdatedAt(Instant.now());
        lead = leadRepository.save(lead);
        return dtoMapper.toLeadMap(lead, score);
    }

    @PostMapping("/{id}/unsubscribe")
    @Transactional
    public Map<String, Object> unsubscribe(@PathVariable UUID id, @RequestBody(required = false) UnsubscribeRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found in active workspace"));

        lead.setConsentStatus("UNSUBSCRIBED");
        lead.setDoNotContact(true);
        lead.setUpdatedAt(Instant.now());
        lead = leadRepository.save(lead);

        if (lead.getEmail() != null && !lead.getEmail().isBlank()) {
            String normalizedEmail = lead.getEmail().trim().toLowerCase();
            if (!suppressionRepository.existsByWorkspaceIdAndIdentifierValueIgnoreCase(ctx.workspaceId(), normalizedEmail)) {
                SuppressionRecordEntity rec = new SuppressionRecordEntity();
                rec.setWorkspaceId(ctx.workspaceId());
                rec.setLeadId(lead.getId());
                rec.setChannel("ALL");
                rec.setIdentifierValue(normalizedEmail);
                rec.setReason(req != null && req.reason() != null ? req.reason() : "Unsubscribed");
                suppressionRepository.save(rec);
            }
        }
        LeadScoreEntity score = scoringService.scoreAndSave(lead, null, null);
        auditService.record(ctx, "LEAD_UNSUBSCRIBED", "LEAD", lead.getId().toString());
        return dtoMapper.toLeadMap(lead, score);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> deleteLead(@PathVariable UUID id) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found in active workspace"));
        lead.setDeletedAt(Instant.now());
        lead.setUpdatedAt(Instant.now());
        leadRepository.save(lead);
        auditService.record(ctx, "LEAD_DELETED", "LEAD", id.toString());
        return Map.of("deleted", true, "id", id.toString());
    }

    @GetMapping("/duplicates")
    public Map<String, Object> findDuplicates() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<LeadEntity> leads = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(workspaceId);
        Map<String, List<LeadEntity>> byEmail = new HashMap<>();
        for (LeadEntity l : leads) {
            if (l.getEmail() != null && !l.getEmail().isBlank()) {
                byEmail.computeIfAbsent(l.getEmail().trim().toLowerCase(), k -> new ArrayList<>()).add(l);
            }
        }
        List<Map<String, Object>> clusters = new ArrayList<>();
        for (var entry : byEmail.entrySet()) {
            if (entry.getValue().size() > 1) {
                clusters.add(Map.of(
                    "matchKey", entry.getKey(),
                    "leadIds", entry.getValue().stream().map(x -> x.getId().toString()).toList(),
                    "fullNames", entry.getValue().stream().map(LeadEntity::getFullName).toList()
                ));
            }
        }
        return Map.of("clusters", clusters);
    }

    @PostMapping("/merge")
    @Transactional
    public Map<String, Object> mergeDuplicates(@Valid @RequestBody MergeLeadsRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("LEADS_WRITE")) {
            throw new SecurityException("LEADS_WRITE permission required");
        }
        UUID primaryId = UUID.fromString(req.primaryLeadId());
        UUID dupId = UUID.fromString(req.duplicateLeadId());
        if (primaryId.equals(dupId)) {
            throw new IllegalArgumentException("Primary and duplicate lead IDs must differ");
        }
        LeadEntity primary = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(primaryId, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Primary lead not found"));
        LeadEntity dup = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(dupId, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Duplicate lead not found"));

        if (primary.getEmail() == null && dup.getEmail() != null) primary.setEmail(dup.getEmail());
        if (primary.getPhone() == null && dup.getPhone() != null) primary.setPhone(dup.getPhone());
        Set<String> mergedTags = new LinkedHashSet<>(primary.getTags());
        mergedTags.addAll(dup.getTags());
        primary.setTags(new ArrayList<>(mergedTags));
        primary.setUpdatedAt(Instant.now());
        primary = leadRepository.save(primary);

        dup.setDeletedAt(Instant.now());
        dup.setUpdatedAt(Instant.now());
        leadRepository.save(dup);

        LeadScoreEntity score = scoringService.scoreAndSave(primary, null, null);
        auditService.record(ctx, "LEADS_MERGED", "LEAD", primary.getId().toString());
        return dtoMapper.toLeadMap(primary, score);
    }

    @PostMapping("/import-csv")
    @Transactional
    public Map<String, Object> importCsv(@RequestBody CsvImportRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("DISCOVERY_RUN")) {
            throw new SecurityException("DISCOVERY_RUN permission required");
        }

        List<Map<String, String>> rows = req.rows() != null ? req.rows() : List.of();
        Set<String> existingEmails = new HashSet<>();
        for (LeadEntity existing : leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(ctx.workspaceId())) {
            if (existing.getEmail() != null) existingEmails.add(existing.getEmail().trim().toLowerCase());
        }

        List<Map<String, Object>> imported = new ArrayList<>();
        List<Map<String, Object>> errors = new ArrayList<>();
        int duplicateCount = 0;

        for (int i = 0; i < rows.size(); i++) {
            Map<String, String> row = rows.get(i);
            String fullName = firstNonBlank(row.get("fullName"), row.get("name"), row.get("full_name"));
            String email = firstNonBlank(row.get("email"), row.get("work_email"));
            if (fullName == null) {
                errors.add(Map.of("row", i + 1, "message", "Missing fullName"));
                continue;
            }
            if (email != null && !email.contains("@")) {
                errors.add(Map.of("row", i + 1, "message", "Invalid email format: " + email));
                continue;
            }
            if (email != null && existingEmails.contains(email.toLowerCase())) {
                duplicateCount++;
                continue;
            }

            LeadEntity lead = new LeadEntity();
            lead.setWorkspaceId(ctx.workspaceId());
            lead.setFullName(fullName);
            lead.setEmail(email);
            lead.setPhone(firstNonBlank(row.get("phone"), row.get("phoneNumber")));
            lead.setCompanyName(firstNonBlank(row.get("company"), row.get("companyName")));
            String cat = row.getOrDefault("category", "BUYER").trim().toUpperCase();
            lead.setCategory(cat);
            lead.setIndustryCode("real-estate");
            lead.setSourceType("CSV_IMPORT");
            lead.setSourceAttribution("CSV Import");
            String csvConsent = firstNonBlank(row.get("consentStatus"), "PENDING").toUpperCase();
            lead.setConsentStatus(List.of("GRANTED", "PENDING", "UNKNOWN").contains(csvConsent) ? csvConsent : "PENDING");
            lead.setConsentSource("CSV Import");
            lead.setAssignedAgentId(ctx.userId());
            lead.setAssignedAgentName(resolveUserName(ctx.userId()));
            lead.setDemo(false);
            String loc = firstNonBlank(row.get("location"), row.get("city"));
            String ptype = firstNonBlank(row.get("propertyType"), row.get("property_type"));
            if (loc != null || ptype != null) {
                Map<String, Object> profile = new LinkedHashMap<>();
                if (loc != null) profile.put("SELLER".equals(cat) ? "propertyLocation" : "preferredLocation", loc);
                if (ptype != null) profile.put("propertyType", ptype);
                if ("SELLER".equals(cat)) lead.setSellerProfile(profile);
                else lead.setBuyerProfile(profile);
            }
            lead = leadRepository.save(lead);
            LeadScoreEntity score = scoringService.scoreAndSave(lead, null, null);
            if (email != null) existingEmails.add(email.toLowerCase());
            imported.add(dtoMapper.toLeadMap(lead, score));
        }

        return Map.of(
            "importedCount", imported.size(),
            "duplicateCount", duplicateCount,
            "errors", errors,
            "leads", imported
        );
    }

    private String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (c != null && !c.isBlank()) return c.trim();
        }
        return null;
    }

    private String resolveUserName(UUID userId) {
        if (userId == null) return "Workspace Member";
        return userRepository.findById(userId).map(UserEntity::getFullName).orElse("Workspace Member");
    }

    private String resolvePipelineName(UUID pipelineId) {
        return pipelineRepository.findById(pipelineId).map(PipelineEntity::getName).orElse("Pipeline");
    }

    private String resolveStageName(UUID stageId) {
        return stageRepository.findById(stageId).map(PipelineStageEntity::getName).orElse("Stage");
    }
}
