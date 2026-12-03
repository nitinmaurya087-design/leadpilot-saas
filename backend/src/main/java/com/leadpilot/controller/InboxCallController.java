package com.leadpilot.controller;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.ApprovalEngineService;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.DtoMapper;
import com.leadpilot.service.OllamaAiService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class InboxCallController {
    private final ConversationRepository conversationRepository;
    private final ConversationMessageRepository messageRepository;
    private final CallRecordRepository callRepository;
    private final CallTranscriptRepository transcriptRepository;
    private final LeadRepository leadRepository;
    private final SuppressionRecordRepository suppressionRepository;
    private final UserRepository userRepository;
    private final ApprovalEngineService approvalEngineService;
    private final DtoMapper dtoMapper;
    private final AuditService auditService;
    private final OllamaAiService ollamaAiService;

    public InboxCallController(
        ConversationRepository conversationRepository,
        ConversationMessageRepository messageRepository,
        CallRecordRepository callRepository,
        CallTranscriptRepository transcriptRepository,
        LeadRepository leadRepository,
        SuppressionRecordRepository suppressionRepository,
        UserRepository userRepository,
        ApprovalEngineService approvalEngineService,
        DtoMapper dtoMapper,
        AuditService auditService,
        OllamaAiService ollamaAiService
    ) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.callRepository = callRepository;
        this.transcriptRepository = transcriptRepository;
        this.leadRepository = leadRepository;
        this.suppressionRepository = suppressionRepository;
        this.userRepository = userRepository;
        this.approvalEngineService = approvalEngineService;
        this.dtoMapper = dtoMapper;
        this.auditService = auditService;
        this.ollamaAiService = ollamaAiService;
    }

    public record SimulateReplyRequest(@NotNull UUID leadId, @NotBlank String body, String channel) {}
    public record PrepareCallRequest(@NotNull UUID leadId, String scheduledAt) {}

    @GetMapping("/conversations")
    public Map<String, Object> listConversations() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<ConversationEntity> convs = conversationRepository.findByWorkspaceIdOrderByLastMessageAtDesc(workspaceId);
        List<Map<String, Object>> items = convs.stream().map(this::toThreadMap).toList();
        return Map.of("items", items);
    }

    @PostMapping("/conversations/simulate-reply")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> simulateInboundReply(@Valid @RequestBody SimulateReplyRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("EMAILS_WRITE")) {
            throw new SecurityException("EMAILS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(req.leadId(), ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found in workspace"));

        String channel = (req.channel() != null && !req.channel().isBlank()) ? req.channel() : "EMAIL";
        OllamaAiService.AiGenerationResult aiRes = ollamaAiService.classifyInboundReply(lead, req.body());
        Map<String, Object> aiPayload = aiRes.payload();
        String intent = String.valueOf(aiPayload.getOrDefault("intent", "INFORMATION_INQUIRY"));
        String suggestedReply = String.valueOf(aiPayload.getOrDefault("suggestedReply", ""));
        String aiSummary = String.valueOf(aiPayload.getOrDefault("summary", "Classified as " + intent));
        boolean shouldSuppress = Boolean.TRUE.equals(aiPayload.get("shouldSuppress"))
            || "UNSUBSCRIBE_OPT_OUT".equalsIgnoreCase(intent)
            || req.body().toLowerCase().contains("unsubscribe");

        ConversationEntity thread = conversationRepository
            .findFirstByWorkspaceIdAndLeadId(ctx.workspaceId(), lead.getId())
            .orElseGet(() -> {
                ConversationEntity c = new ConversationEntity();
                c.setWorkspaceId(ctx.workspaceId());
                c.setLeadId(lead.getId());
                c.setChannel(channel);
                c.setSubject("Inquiry Thread — " + lead.getFullName());
                c.setAssignedUserId(ctx.userId());
                c.setSimulated(true);
                return conversationRepository.save(c);
            });

        ConversationMessageEntity msg = new ConversationMessageEntity();
        msg.setWorkspaceId(ctx.workspaceId());
        msg.setThreadId(thread.getId());
        msg.setDirection("INBOUND");
        msg.setChannel(channel);
        msg.setSender(lead.getEmail() != null ? lead.getEmail() : lead.getFullName());
        msg.setRecipient("advisor@leadpilot-demo.example");
        msg.setSubject("Re: " + thread.getSubject());
        msg.setBody(req.body().trim());
        msg.setStatus("SIMULATED");
        msg.setSimulated(true);
        messageRepository.save(msg);

        thread.setUnreadCount(thread.getUnreadCount() + 1);
        thread.setIntentClassification(intent);
        thread.setSuggestedReply(suggestedReply);
        thread.setAiSummary(aiSummary + " (Ollama " + aiRes.model() + ")");
        thread.setLastMessageAt(Instant.now());
        if (shouldSuppress) {
            lead.setConsentStatus("UNSUBSCRIBED");
            lead.setDoNotContact(true);
            lead.setUpdatedAt(Instant.now());
            leadRepository.save(lead);
            if (lead.getEmail() != null && !suppressionRepository.existsByWorkspaceIdAndIdentifierValueIgnoreCase(ctx.workspaceId(), lead.getEmail())) {
                SuppressionRecordEntity sup = new SuppressionRecordEntity();
                sup.setWorkspaceId(ctx.workspaceId());
                sup.setLeadId(lead.getId());
                sup.setChannel("ALL");
                sup.setIdentifierValue(lead.getEmail().toLowerCase());
                sup.setReason("Auto-detected unsubscribe keyword in inbound reply");
                suppressionRepository.save(sup);
            }
            thread.setStatus("SUPPRESSED");
        }
        thread = conversationRepository.save(thread);
        auditService.record(ctx, "INBOUND_REPLY_SIMULATED", "CONVERSATION", thread.getId().toString());
        return toThreadMap(thread);
    }

    @GetMapping("/calls")
    public Map<String, Object> listCalls() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> items = callRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream().map(this::toCallMap).toList();
        return Map.of("items", items);
    }

    @PostMapping("/calls/prepare")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> prepareCall(@Valid @RequestBody PrepareCallRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("CALLS_WRITE")) {
            throw new SecurityException("CALLS_WRITE permission required");
        }
        LeadEntity lead = leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(req.leadId(), ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lead not found"));

        if (lead.getPhone() == null || lead.getPhone().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lead phone number is required before preparing an outbound call.");
        }
        String phone = lead.getPhone().trim();
        OllamaAiService.AiGenerationResult aiScript = ollamaAiService.runSpecialist(
            "CALLING_INTELLIGENCE_AGENT",
            lead,
            "Write a compliant 3-sentence real estate advisory call script opener.",
            null
        );
        String script = String.valueOf(aiScript.payload().getOrDefault("summary", "Hello " + lead.getFullName() + ", following up on your real estate inquiry."));

        ApprovalRequestEntity approval = approvalEngineService.createDraft(
            lead.getId(),
            "CALL_OUTBOUND",
            "CALL",
            phone,
            null,
            script,
            "Prepared outbound call script via Ollama (" + aiScript.model() + ") requiring human approval before dialing."
        );

        CallRecordEntity call = new CallRecordEntity();
        call.setWorkspaceId(ctx.workspaceId());
        call.setLeadId(lead.getId());
        call.setDirection("OUTBOUND");
        call.setPhoneNumber(phone);
        call.setProvider("TwilioTelephonyTransport");
        call.setStatus("PENDING_APPROVAL");
        call.setScript(script);
        call.setConsentMetadata("Consent=" + lead.getConsentStatus() + " (" + lead.getConsentSource() + ")");
        call.setApprovalId(approval.getId());
        call.setSimulated(false);
        if (req.scheduledAt() != null && !req.scheduledAt().isBlank()) {
            try {
                call.setScheduledAt(Instant.parse(req.scheduledAt()));
            } catch (Exception ignored) {}
        }
        call = callRepository.save(call);

        String reqName = userRepository.findById(ctx.userId()).map(UserEntity::getFullName).orElse("Workspace Member");
        return Map.of(
            "call", toCallMap(call),
            "approval", dtoMapper.toApprovalMap(approval, lead, reqName, null)
        );
    }

    private Map<String, Object> toThreadMap(ConversationEntity c) {
        LeadEntity lead = leadRepository.findById(c.getLeadId()).orElse(null);
        String assignedName = c.getAssignedUserId() != null
            ? userRepository.findById(c.getAssignedUserId()).map(UserEntity::getFullName).orElse(null)
            : null;
        List<Map<String, Object>> msgs = messageRepository.findByThreadIdOrderByCreatedAtAsc(c.getId())
            .stream().map(m -> {
                Map<String, Object> mm = new LinkedHashMap<>();
                mm.put("id", m.getId().toString());
                mm.put("threadId", m.getThreadId().toString());
                mm.put("direction", m.getDirection());
                mm.put("channel", m.getChannel());
                mm.put("sender", m.getSender());
                mm.put("recipient", m.getRecipient());
                mm.put("subject", m.getSubject());
                mm.put("body", m.getBody());
                mm.put("status", m.getStatus());
                mm.put("isSimulated", m.isSimulated());
                mm.put("createdAt", m.getCreatedAt().toString());
                return mm;
            }).toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", c.getId().toString());
        out.put("workspaceId", c.getWorkspaceId().toString());
        out.put("leadId", c.getLeadId().toString());
        out.put("leadName", lead != null ? lead.getFullName() : "Unknown Lead");
        out.put("channel", c.getChannel());
        out.put("subject", c.getSubject());
        out.put("status", c.getStatus());
        out.put("unreadCount", c.getUnreadCount());
        out.put("assignedAgentName", assignedName);
        out.put("aiSummary", c.getAiSummary() != null ? c.getAiSummary() : "");
        out.put("intentClassification", c.getIntentClassification());
        out.put("suggestedReply", c.getSuggestedReply());
        out.put("labels", c.getLabels());
        out.put("messages", msgs);
        out.put("isSimulated", c.isSimulated());
        out.put("lastMessageAt", c.getLastMessageAt().toString());
        return out;
    }

    private Map<String, Object> toCallMap(CallRecordEntity c) {
        LeadEntity lead = leadRepository.findById(c.getLeadId()).orElse(null);
        String transcript = transcriptRepository.findFirstByCallRecordId(c.getId())
            .map(CallTranscriptEntity::getTranscriptText)
            .orElse(null);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", c.getId().toString());
        out.put("workspaceId", c.getWorkspaceId().toString());
        out.put("leadId", c.getLeadId().toString());
        out.put("leadName", lead != null ? lead.getFullName() : "Unknown Lead");
        out.put("direction", c.getDirection());
        out.put("phoneNumber", c.getPhoneNumber());
        out.put("provider", c.getProvider());
        out.put("status", c.getStatus());
        out.put("durationSeconds", c.getDurationSeconds());
        out.put("script", c.getScript());
        out.put("transcript", transcript);
        out.put("aiSummary", c.getAiSummary());
        out.put("nextActionSuggestion", c.getNextActionSuggestion());
        out.put("outcome", c.getOutcome());
        out.put("consentMetadata", c.getConsentMetadata());
        out.put("approvalId", c.getApprovalId() != null ? c.getApprovalId().toString() : null);
        out.put("isSimulated", c.isSimulated());
        out.put("scheduledAt", c.getScheduledAt() != null ? c.getScheduledAt().toString() : null);
        out.put("createdAt", c.getCreatedAt().toString());
        return out;
    }
}
