package com.leadpilot.controller;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.ApprovalEngineService;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.DtoMapper;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class PipelineCampaignController {
    private final PipelineRepository pipelineRepository;
    private final PipelineStageRepository stageRepository;
    private final DealRepository dealRepository;
    private final PropertyRepository propertyRepository;
    private final CampaignRepository campaignRepository;
    private final CampaignStepRepository stepRepository;
    private final LeadRepository leadRepository;
    private final UserRepository userRepository;
    private final ApprovalEngineService approvalEngineService;
    private final DtoMapper dtoMapper;
    private final AuditService auditService;

    public PipelineCampaignController(
        PipelineRepository pipelineRepository,
        PipelineStageRepository stageRepository,
        DealRepository dealRepository,
        PropertyRepository propertyRepository,
        CampaignRepository campaignRepository,
        CampaignStepRepository stepRepository,
        LeadRepository leadRepository,
        UserRepository userRepository,
        ApprovalEngineService approvalEngineService,
        DtoMapper dtoMapper,
        AuditService auditService
    ) {
        this.pipelineRepository = pipelineRepository;
        this.stageRepository = stageRepository;
        this.dealRepository = dealRepository;
        this.propertyRepository = propertyRepository;
        this.campaignRepository = campaignRepository;
        this.stepRepository = stepRepository;
        this.leadRepository = leadRepository;
        this.userRepository = userRepository;
        this.approvalEngineService = approvalEngineService;
        this.dtoMapper = dtoMapper;
        this.auditService = auditService;
    }

    public record CreateDealRequest(@NotBlank String title, @NotNull UUID leadId, @NotNull UUID pipelineId, @NotNull UUID stageId, double value, Integer probability) {}
    public record MoveDealStageRequest(@NotNull UUID stageId) {}
    public record CreateCampaignRequest(@NotBlank String name, @NotBlank String goal, String targetCategory, String channel, String subjectTemplate, @NotBlank String bodyTemplate) {}

    @GetMapping("/pipelines")
    public Map<String, Object> listPipelines() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<PipelineEntity> pipeEntities = pipelineRepository.findByWorkspaceId(workspaceId);

        Map<UUID, String> pipeNames = new HashMap<>();
        Map<UUID, String> stageNames = new HashMap<>();
        List<Map<String, Object>> pipelines = new ArrayList<>();
        for (PipelineEntity p : pipeEntities) {
            pipeNames.put(p.getId(), p.getName());
            List<Map<String, Object>> stages = stageRepository.findByPipelineIdOrderByPositionAsc(p.getId())
                .stream().map(s -> {
                    stageNames.put(s.getId(), s.getName());
                    Map<String, Object> sm = new LinkedHashMap<>();
                    sm.put("id", s.getId().toString());
                    sm.put("name", s.getName());
                    sm.put("order", s.getPosition());
                    sm.put("color", s.getColor());
                    return sm;
                }).toList();

            Map<String, Object> pm = new LinkedHashMap<>();
            pm.put("id", p.getId().toString());
            pm.put("workspaceId", p.getWorkspaceId().toString());
            pm.put("name", p.getName());
            pm.put("verticalType", p.getVerticalType());
            pm.put("stages", stages);
            pipelines.add(pm);
        }

        List<Map<String, Object>> deals = dealRepository.findByWorkspaceIdOrderByUpdatedAtDesc(workspaceId)
            .stream().map(d -> hydrateDeal(d, pipeNames, stageNames)).toList();

        List<Map<String, Object>> properties = propertyRepository.findByWorkspaceId(workspaceId)
            .stream().map(prop -> {
                Map<String, Object> pm = new LinkedHashMap<>();
                pm.put("id", prop.getId().toString());
                pm.put("workspaceId", prop.getWorkspaceId().toString());
                pm.put("title", prop.getTitle());
                pm.put("propertyType", prop.getPropertyType());
                pm.put("location", prop.getLocation());
                pm.put("neighborhood", prop.getNeighborhood());
                pm.put("price", prop.getPrice());
                pm.put("areaSqFt", prop.getAreaSqFt());
                pm.put("bedrooms", prop.getBedrooms());
                pm.put("bathrooms", prop.getBathrooms());
                pm.put("status", prop.getStatus());
                pm.put("listingSide", prop.getListingSide());
                pm.put("ownerLeadId", prop.getOwnerLeadId() != null ? prop.getOwnerLeadId().toString() : null);
                pm.put("isDemo", prop.isDemo());
                return pm;
            }).toList();

        return Map.of("pipelines", pipelines, "deals", deals, "properties", properties);
    }

    @PostMapping("/deals")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createDeal(@Valid @RequestBody CreateDealRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("DEALS_WRITE")) {
            throw new SecurityException("DEALS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(req.leadId(), ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found"));
        PipelineEntity pipe = pipelineRepository.findByIdAndWorkspaceId(req.pipelineId(), ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pipeline not found"));
        List<PipelineStageEntity> stages = stageRepository.findByPipelineIdOrderByPositionAsc(pipe.getId());
        PipelineStageEntity stage = stages.stream()
            .filter(s -> s.getId().equals(req.stageId()))
            .findFirst()
            .orElse(stages.getFirst());

        DealEntity deal = new DealEntity();
        deal.setWorkspaceId(ctx.workspaceId());
        deal.setPipelineId(pipe.getId());
        deal.setStageId(stage.getId());
        deal.setLeadId(lead.getId());
        deal.setOwnerUserId(ctx.userId());
        deal.setTitle(req.title().trim());
        deal.setDealValue(BigDecimal.valueOf(req.value()));
        deal.setProbability(req.probability() != null ? req.probability() : 40);
        deal.setDemo(true);
        deal = dealRepository.save(deal);

        auditService.record(ctx, "DEAL_CREATED", "DEAL", deal.getId().toString());
        return dtoMapper.toDealMap(deal, pipe.getName(), stage.getName(), lead.getFullName(), null, resolveUserName(ctx.userId()));
    }

    @PatchMapping("/deals/{id}/stage")
    @Transactional
    public Map<String, Object> moveDealStage(@PathVariable UUID id, @Valid @RequestBody MoveDealStageRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("DEALS_WRITE")) {
            throw new SecurityException("DEALS_WRITE permission required");
        }
        DealEntity deal = dealRepository.findByIdAndWorkspaceId(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Deal not found"));
        List<PipelineStageEntity> stages = stageRepository.findByPipelineIdOrderByPositionAsc(deal.getPipelineId());
        PipelineStageEntity stage = stages.stream()
            .filter(s -> s.getId().equals(req.stageId()))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stage not found in pipeline"));

        deal.setStageId(stage.getId());
        deal.setUpdatedAt(Instant.now());
        deal = dealRepository.save(deal);
        auditService.record(ctx, "DEAL_STAGE_CHANGED", "DEAL", deal.getId().toString());
        return hydrateDeal(deal, Map.of(), Map.of(stage.getId(), stage.getName()));
    }

    @GetMapping("/campaigns")
    public Map<String, Object> listCampaigns() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> items = campaignRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream().map(this::toCampaignMap).toList();
        return Map.of("items", items);
    }

    @PostMapping("/campaigns")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createCampaign(@Valid @RequestBody CreateCampaignRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("CAMPAIGNS_WRITE")) {
            throw new SecurityException("CAMPAIGNS_WRITE permission required");
        }
        CampaignEntity camp = new CampaignEntity();
        camp.setWorkspaceId(ctx.workspaceId());
        camp.setName(req.name().trim());
        camp.setGoal(req.goal().trim());
        camp.setTargetCategory(req.targetCategory() != null && !req.targetCategory().isBlank() ? req.targetCategory() : "ALL");
        camp.setChannel(req.channel() != null && !req.channel().isBlank() ? req.channel() : "EMAIL");
        camp.setStatus("AWAITING_APPROVAL");
        camp.setTestMode(true);
        camp = campaignRepository.save(camp);

        CampaignStepEntity step = new CampaignStepEntity();
        step.setCampaignId(camp.getId());
        step.setStepOrder(1);
        step.setDelayHours(0);
        step.setChannel(camp.getChannel());
        step.setSubjectTemplate(req.subjectTemplate() != null ? req.subjectTemplate() : camp.getName());
        step.setBodyTemplate(req.bodyTemplate());
        step.setRequiresHumanApproval(true);
        stepRepository.save(step);

        auditService.record(ctx, "CAMPAIGN_CREATED", "CAMPAIGN", camp.getId().toString());
        return toCampaignMap(camp);
    }

    @PostMapping("/campaigns/{id}/generate-approvals")
    @Transactional
    public Map<String, Object> generateCampaignApprovals(@PathVariable UUID id) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("CAMPAIGNS_WRITE")) {
            throw new SecurityException("CAMPAIGNS_WRITE permission required");
        }
        CampaignEntity camp = campaignRepository.findByIdAndWorkspaceId(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        List<CampaignStepEntity> steps = stepRepository.findByCampaignIdOrderByStepOrderAsc(camp.getId());
        CampaignStepEntity step = steps.isEmpty() ? null : steps.getFirst();

        String targetCat = camp.getTargetCategory();
        List<LeadEntity> eligible = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(ctx.workspaceId())
            .stream()
            .filter(l -> !l.isDoNotContact() && !"UNSUBSCRIBED".equals(l.getConsentStatus()) && l.getEmail() != null && !l.getEmail().isBlank())
            .filter(l -> "ALL".equalsIgnoreCase(targetCat) || targetCat.equalsIgnoreCase(l.getCategory()))
            .limit(3)
            .toList();

        int createdCount = 0;
        for (LeadEntity lead : eligible) {
            String subj = step != null && step.getSubjectTemplate() != null
                ? step.getSubjectTemplate().replace("{{firstName}}", lead.getFullName().split(" ")[0])
                : camp.getName();
            String body = step != null
                ? step.getBodyTemplate().replace("{{fullName}}", lead.getFullName())
                : "Campaign outreach for " + lead.getFullName();

            approvalEngineService.createDraft(
                lead.getId(),
                "CAMPAIGN_STEP_SEND",
                camp.getChannel(),
                lead.getEmail(),
                subj,
                body,
                "Generated from Campaign \"" + camp.getName() + "\" — requires explicit human approval."
            );
            createdCount++;
        }

        camp.setEnrolledCount(camp.getEnrolledCount() + createdCount);
        camp.setPendingApprovalCount(camp.getPendingApprovalCount() + createdCount);
        camp.setStatus("AWAITING_APPROVAL");
        camp = campaignRepository.save(camp);

        auditService.record(ctx, "CAMPAIGN_APPROVALS_GENERATED", "CAMPAIGN", camp.getId().toString());
        return Map.of("createdApprovals", createdCount, "campaign", toCampaignMap(camp));
    }

    @PatchMapping("/campaigns/{id}/status")
    @Transactional
    public Map<String, Object> updateCampaignStatus(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("CAMPAIGNS_WRITE")) {
            throw new SecurityException("CAMPAIGNS_WRITE permission required");
        }
        CampaignEntity camp = campaignRepository.findByIdAndWorkspaceId(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
        String nextStatus = body.getOrDefault("status", "PAUSED").toUpperCase();
        if (!List.of("DRAFT", "AWAITING_APPROVAL", "ACTIVE", "PAUSED", "CANCELLED", "ARCHIVED", "COMPLETED").contains(nextStatus)) {
            throw new IllegalArgumentException("Unsupported campaign status: " + nextStatus);
        }
        camp.setStatus(nextStatus);
        camp = campaignRepository.save(camp);
        auditService.record(ctx, "CAMPAIGN_STATUS_" + nextStatus, "CAMPAIGN", camp.getId().toString());
        return toCampaignMap(camp);
    }

    @GetMapping("/properties")
    public Map<String, Object> listProperties() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> items = propertyRepository.findByWorkspaceId(workspaceId)
            .stream().map(this::toPropertyMap).toList();
        return Map.of("items", items);
    }

    @PostMapping("/properties")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createProperty(@RequestBody Map<String, Object> body) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("DEALS_WRITE")) {
            throw new SecurityException("DEALS_WRITE permission required");
        }
        String propTitle = String.valueOf(body.getOrDefault("title", "")).trim();
        if (propTitle.isEmpty()) throw new IllegalArgumentException("Property title is required");

        PropertyEntity pr = new PropertyEntity();
        pr.setWorkspaceId(ctx.workspaceId());
        pr.setTitle(propTitle);
        pr.setPropertyType(String.valueOf(body.getOrDefault("propertyType", "Single Family")));
        pr.setLocation(String.valueOf(body.getOrDefault("location", "Austin, TX")));
        pr.setNeighborhood(String.valueOf(body.getOrDefault("neighborhood", "Central")));
        double rawPrice = body.get("price") instanceof Number n ? n.doubleValue() : 0;
        pr.setPrice(BigDecimal.valueOf(rawPrice));
        pr.setAreaSqFt(body.get("areaSqFt") instanceof Number n ? n.intValue() : 2000);
        if (body.get("bedrooms") instanceof Number n) pr.setBedrooms(n.intValue());
        if (body.get("bathrooms") instanceof Number n) pr.setBathrooms(n.intValue());
        pr.setListingSide(String.valueOf(body.getOrDefault("listingSide", "SELLER_REPRESENTATION")));
        pr.setDemo(true);
        pr = propertyRepository.save(pr);
        auditService.record(ctx, "PROPERTY_CREATED", "PROPERTY", pr.getId().toString());
        return toPropertyMap(pr);
    }

    @GetMapping("/matches")
    public Map<String, Object> matchBuyersToProperties() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<LeadEntity> leads = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(workspaceId);
        List<PropertyEntity> props = propertyRepository.findByWorkspaceId(workspaceId);

        List<LeadEntity> buyers = leads.stream()
            .filter(l -> "BUYER".equals(l.getCategory()) || "INVESTOR".equals(l.getCategory()) || "COMMERCIAL_BUYER".equals(l.getCategory()))
            .filter(l -> !l.isDoNotContact())
            .toList();

        List<Map<String, Object>> matches = new ArrayList<>();
        for (LeadEntity b : buyers) {
            Map<String, Object> bp = b.getBuyerProfile();
            double maxBudget = (bp != null && bp.get("maxBudget") instanceof Number n) ? n.doubleValue() : 0;
            String prefLoc = (bp != null && bp.get("preferredLocation") != null) ? String.valueOf(bp.get("preferredLocation")).toLowerCase() : "";

            for (PropertyEntity p : props) {
                int fitScore = 55;
                List<String> reasons = new ArrayList<>();
                if (maxBudget > 0 && p.getPrice().doubleValue() <= maxBudget) {
                    fitScore += 25;
                    reasons.add("Within buyer budget ($" + p.getPrice().toBigInteger() + " <= $" + Math.round(maxBudget) + ")");
                }
                if (!prefLoc.isEmpty() && (p.getLocation().toLowerCase().contains(prefLoc.split(",")[0].trim())
                    || prefLoc.contains(p.getNeighborhood().toLowerCase()))) {
                    fitScore += 15;
                    reasons.add("Matches preferred location (" + p.getNeighborhood() + ")");
                }
                if (fitScore >= 70) {
                    matches.add(Map.of(
                        "leadId", b.getId().toString(),
                        "leadName", b.getFullName(),
                        "propertyId", p.getId().toString(),
                        "propertyTitle", p.getTitle(),
                        "propertyPrice", p.getPrice(),
                        "fitScore", Math.min(99, fitScore),
                        "reasons", reasons
                    ));
                }
            }
        }
        return Map.of("matches", matches);
    }

    private Map<String, Object> toPropertyMap(PropertyEntity prop) {
        Map<String, Object> pm = new LinkedHashMap<>();
        pm.put("id", prop.getId().toString());
        pm.put("workspaceId", prop.getWorkspaceId().toString());
        pm.put("title", prop.getTitle());
        pm.put("propertyType", prop.getPropertyType());
        pm.put("location", prop.getLocation());
        pm.put("neighborhood", prop.getNeighborhood());
        pm.put("price", prop.getPrice());
        pm.put("areaSqFt", prop.getAreaSqFt());
        pm.put("bedrooms", prop.getBedrooms());
        pm.put("bathrooms", prop.getBathrooms());
        pm.put("status", prop.getStatus());
        pm.put("listingSide", prop.getListingSide());
        pm.put("ownerLeadId", prop.getOwnerLeadId() != null ? prop.getOwnerLeadId().toString() : null);
        pm.put("isDemo", prop.isDemo());
        return pm;
    }

    private Map<String, Object> hydrateDeal(DealEntity d, Map<UUID, String> pipeNames, Map<UUID, String> stageNames) {
        String pipeName = pipeNames.getOrDefault(d.getPipelineId(),
            pipelineRepository.findById(d.getPipelineId()).map(PipelineEntity::getName).orElse("Pipeline"));
        String stageName = stageNames.getOrDefault(d.getStageId(),
            stageRepository.findById(d.getStageId()).map(PipelineStageEntity::getName).orElse("Stage"));
        String leadName = leadRepository.findById(d.getLeadId()).map(LeadEntity::getFullName).orElse("Lead");
        String propTitle = d.getPropertyId() != null
            ? propertyRepository.findById(d.getPropertyId()).map(PropertyEntity::getTitle).orElse(null)
            : null;
        return dtoMapper.toDealMap(d, pipeName, stageName, leadName, propTitle, resolveUserName(d.getOwnerUserId()));
    }

    private Map<String, Object> toCampaignMap(CampaignEntity c) {
        List<Map<String, Object>> steps = stepRepository.findByCampaignIdOrderByStepOrderAsc(c.getId())
            .stream().map(s -> {
                Map<String, Object> sm = new LinkedHashMap<>();
                sm.put("id", s.getId().toString());
                sm.put("stepOrder", s.getStepOrder());
                sm.put("delayHours", s.getDelayHours());
                sm.put("channel", s.getChannel());
                sm.put("subjectTemplate", s.getSubjectTemplate() != null ? s.getSubjectTemplate() : "");
                sm.put("bodyTemplate", s.getBodyTemplate());
                sm.put("requiresHumanApproval", s.isRequiresHumanApproval());
                return sm;
            }).toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", c.getId().toString());
        out.put("workspaceId", c.getWorkspaceId().toString());
        out.put("name", c.getName());
        out.put("goal", c.getGoal());
        out.put("targetCategory", c.getTargetCategory());
        out.put("channel", c.getChannel());
        out.put("status", c.getStatus());
        out.put("timezone", c.getTimezone());
        out.put("quietHoursStart", c.getQuietHoursStart());
        out.put("quietHoursEnd", c.getQuietHoursEnd());
        out.put("dailyLimit", c.getDailyLimit());
        out.put("testMode", c.isTestMode());
        out.put("enrolledCount", c.getEnrolledCount());
        out.put("pendingApprovalCount", c.getPendingApprovalCount());
        out.put("simulatedSendCount", c.getSimulatedSendCount());
        out.put("liveSendCount", c.getLiveSendCount());
        out.put("steps", steps);
        out.put("createdAt", c.getCreatedAt().toString());
        return out;
    }

    private String resolveUserName(UUID userId) {
        if (userId == null) return "LeadPilot Advisor";
        return userRepository.findById(userId).map(UserEntity::getFullName).orElse("LeadPilot Advisor");
    }
}
