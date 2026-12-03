package com.leadpilot.controller;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.OllamaAiService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {
    private final LeadRepository leadRepository;
    private final LeadScoreRepository scoreRepository;
    private final ApprovalRequestRepository approvalRepository;
    private final DealRepository dealRepository;
    private final PipelineStageRepository stageRepository;
    private final CallRecordRepository callRepository;
    private final MeetingRepository meetingRepository;
    private final AgentRunRepository agentRunRepository;
    private final OllamaAiService ollamaAiService;

    public AnalyticsController(
        LeadRepository leadRepository,
        LeadScoreRepository scoreRepository,
        ApprovalRequestRepository approvalRepository,
        DealRepository dealRepository,
        PipelineStageRepository stageRepository,
        CallRecordRepository callRepository,
        MeetingRepository meetingRepository,
        AgentRunRepository agentRunRepository,
        OllamaAiService ollamaAiService
    ) {
        this.leadRepository = leadRepository;
        this.scoreRepository = scoreRepository;
        this.approvalRepository = approvalRepository;
        this.dealRepository = dealRepository;
        this.stageRepository = stageRepository;
        this.callRepository = callRepository;
        this.meetingRepository = meetingRepository;
        this.agentRunRepository = agentRunRepository;
        this.ollamaAiService = ollamaAiService;
    }

    @GetMapping
    public Map<String, Object> overview() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<LeadEntity> leads = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(workspaceId);
        List<LeadScoreEntity> scores = scoreRepository.findByWorkspaceId(workspaceId);
        List<ApprovalRequestEntity> approvals = approvalRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        List<DealEntity> deals = dealRepository.findByWorkspaceIdOrderByUpdatedAtDesc(workspaceId);
        List<CallRecordEntity> calls = callRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        int meetingsCount = meetingRepository.findByWorkspaceIdOrderByStartAtAsc(workspaceId).size();
        int agentRunsCount = agentRunRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId).size();

        long demoLeads = leads.stream().filter(LeadEntity::isDemo).count();
        long liveLeads = leads.size() - demoLeads;
        long demoCompletedEmails = approvals.stream()
            .filter(a -> "COMPLETED".equals(a.getStatus()) && "EMAIL".equals(a.getChannel()) && "DEMO".equals(a.getExecutionMode()))
            .count();

        Map<String, Long> bySource = new LinkedHashMap<>();
        Map<String, Long> byStage = new LinkedHashMap<>();
        for (LeadEntity l : leads) {
            bySource.merge(l.getSourceType(), 1L, Long::sum);
            byStage.merge(l.getStage(), 1L, Long::sum);
        }

        int avgScore = scores.isEmpty() ? 0
            : (int) Math.round(scores.stream().mapToInt(LeadScoreEntity::getOverallScore).average().orElse(0));
        int avgComp = scores.isEmpty() ? 0
            : (int) Math.round(scores.stream().mapToInt(LeadScoreEntity::getDataCompleteness).average().orElse(0));

        double totalPipeline = 0;
        double weightedForecast = 0;
        int openDeals = 0;
        int wonDeals = 0;
        for (DealEntity d : deals) {
            double val = d.getDealValue() != null ? d.getDealValue().doubleValue() : BigDecimal.ZERO.doubleValue();
            totalPipeline += val;
            weightedForecast += (val * d.getProbability()) / 100.0;
            String stName = stageRepository.findById(d.getStageId()).map(PipelineStageEntity::getName).orElse("");
            if (stName.contains("Won") || stName.contains("Sold")) wonDeals++;
            else openDeals++;
        }

        long buyers = leads.stream().filter(l -> "BUYER".equals(l.getCategory()) || "COMMERCIAL_BUYER".equals(l.getCategory())).count();
        long sellers = leads.stream().filter(l -> "SELLER".equals(l.getCategory()) || "COMMERCIAL_SELLER".equals(l.getCategory())).count();

        long liveCompletedEmails = approvals.stream()
            .filter(a -> "COMPLETED".equals(a.getStatus()) && "EMAIL".equals(a.getChannel()) && "LIVE".equals(a.getExecutionMode()))
            .count();
        long liveCompletedCalls = calls.stream().filter(c -> !c.isSimulated()).count();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("executionModeBreakdown", Map.of(
            "demoLeads", demoLeads,
            "liveLeads", liveLeads,
            "demoSimulatedEmails", demoCompletedEmails,
            "liveSentEmails", liveCompletedEmails,
            "demoSimulatedCalls", calls.stream().filter(CallRecordEntity::isSimulated).count(),
            "liveCompletedCalls", liveCompletedCalls
        ));
        out.put("leads", Map.of(
            "total", leads.size(),
            "qualified", leads.stream().filter(l -> List.of("QUALIFIED", "MEETING_BOOKED", "PROPOSAL", "NEGOTIATION", "WON").contains(l.getStage())).count(),
            "buyers", buyers,
            "sellers", sellers,
            "investorsAndOthers", leads.size() - buyers - sellers,
            "avgScore", avgScore,
            "avgCompleteness", avgComp,
            "suppressedCount", leads.stream().filter(l -> l.isDoNotContact() || "UNSUBSCRIBED".equals(l.getConsentStatus())).count()
        ));
        out.put("approvals", Map.of(
            "pending", approvals.stream().filter(a -> "PENDING".equals(a.getStatus())).count(),
            "approved", approvals.stream().filter(a -> "APPROVED".equals(a.getStatus())).count(),
            "rejected", approvals.stream().filter(a -> "REJECTED".equals(a.getStatus())).count(),
            "invalidated", approvals.stream().filter(a -> "INVALIDATED".equals(a.getStatus())).count(),
            "completed", approvals.stream().filter(a -> "COMPLETED".equals(a.getStatus())).count(),
            "failed", approvals.stream().filter(a -> "FAILED".equals(a.getStatus())).count()
        ));
        out.put("sales", Map.of(
            "totalPipelineValue", Math.round(totalPipeline),
            "weightedForecastValue", Math.round(weightedForecast),
            "openDeals", openDeals,
            "wonDeals", wonDeals,
            "meetingsScheduled", meetingsCount
        ));
        OllamaAiService.OllamaStatus aiStatus = ollamaAiService.inspectAvailability();
        out.put("ai", Map.of(
            "totalAgentRuns", agentRunsCount,
            "activeProvider", aiStatus.reachable() ? ("Ollama (" + aiStatus.configuredModel() + ")") : "Ollama Unavailable",
            "reachable", aiStatus.reachable()
        ));
        out.put("bySource", bySource.entrySet().stream().map(e -> Map.of("source", e.getKey(), "count", e.getValue())).toList());
        out.put("byStage", byStage.entrySet().stream().map(e -> Map.of("stage", e.getKey(), "count", e.getValue())).toList());
        return out;
    }
}
