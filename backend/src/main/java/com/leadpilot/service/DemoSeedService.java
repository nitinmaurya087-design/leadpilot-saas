package com.leadpilot.service;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Component
public class DemoSeedService implements ApplicationRunner {
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final LeadRepository leadRepository;
    private final LeadActivityRepository activityRepository;
    private final SuppressionRecordRepository suppressionRepository;
    private final PipelineRepository pipelineRepository;
    private final PipelineStageRepository stageRepository;
    private final PropertyRepository propertyRepository;
    private final DealRepository dealRepository;
    private final CampaignRepository campaignRepository;
    private final CampaignStepRepository stepRepository;
    private final ApprovalRequestRepository approvalRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationMessageRepository messageRepository;
    private final CallRecordRepository callRepository;
    private final CallTranscriptRepository transcriptRepository;
    private final WorkflowRepository workflowRepository;
    private final WorkflowVersionRepository workflowVersionRepository;
    private final TaskRepository taskRepository;
    private final MeetingRepository meetingRepository;
    private final NotificationRepository notificationRepository;
    private final VerticalConfigRepository verticalConfigRepository;
    private final IntegrationConnectionRepository integrationRepository;
    private final LeadScoringService scoringService;
    private final PasswordEncoder passwordEncoder;
    private final boolean demoMode;

    public DemoSeedService(
        UserRepository userRepository,
        OrganizationRepository organizationRepository,
        WorkspaceRepository workspaceRepository,
        WorkspaceMemberRepository memberRepository,
        LeadRepository leadRepository,
        LeadActivityRepository activityRepository,
        SuppressionRecordRepository suppressionRepository,
        PipelineRepository pipelineRepository,
        PipelineStageRepository stageRepository,
        PropertyRepository propertyRepository,
        DealRepository dealRepository,
        CampaignRepository campaignRepository,
        CampaignStepRepository stepRepository,
        ApprovalRequestRepository approvalRepository,
        ConversationRepository conversationRepository,
        ConversationMessageRepository messageRepository,
        CallRecordRepository callRepository,
        CallTranscriptRepository transcriptRepository,
        WorkflowRepository workflowRepository,
        WorkflowVersionRepository workflowVersionRepository,
        TaskRepository taskRepository,
        MeetingRepository meetingRepository,
        NotificationRepository notificationRepository,
        VerticalConfigRepository verticalConfigRepository,
        IntegrationConnectionRepository integrationRepository,
        LeadScoringService scoringService,
        PasswordEncoder passwordEncoder,
        @Value("${leadpilot.demo-mode:true}") boolean demoMode
    ) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.leadRepository = leadRepository;
        this.activityRepository = activityRepository;
        this.suppressionRepository = suppressionRepository;
        this.pipelineRepository = pipelineRepository;
        this.stageRepository = stageRepository;
        this.propertyRepository = propertyRepository;
        this.dealRepository = dealRepository;
        this.campaignRepository = campaignRepository;
        this.stepRepository = stepRepository;
        this.approvalRepository = approvalRepository;
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.callRepository = callRepository;
        this.transcriptRepository = transcriptRepository;
        this.workflowRepository = workflowRepository;
        this.workflowVersionRepository = workflowVersionRepository;
        this.taskRepository = taskRepository;
        this.meetingRepository = meetingRepository;
        this.notificationRepository = notificationRepository;
        this.verticalConfigRepository = verticalConfigRepository;
        this.integrationRepository = integrationRepository;
        this.scoringService = scoringService;
        this.passwordEncoder = passwordEncoder;
        this.demoMode = demoMode;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!demoMode) return;
        // Safe idempotency guard: preserve existing user or production data if already present
        if (userRepository.findByEmailIgnoreCase("owner@northstar-demo.example").isPresent()) {
            return;
        }

        String encodedPw = passwordEncoder.encode("DemoPass123!");
        UserEntity owner = saveUser("owner@northstar-demo.example", encodedPw, "Maya Lin", "Managing Broker & Owner", "ML", true);
        UserEntity agent = saveUser("agent@northstar-demo.example", encodedPw, "Liam Carter", "Senior Acquisition Advisor", "LC", false);
        UserEntity viewer = saveUser("viewer@northstar-demo.example", encodedPw, "Noah Patel", "Compliance Analyst (Read-Only)", "NP", false);
        UserEntity apexOwner = saveUser("alex@apex-demo.example", encodedPw, "Alex Rivera", "Managing Partner", "AR", false);

        OrganizationEntity orgNorthstar = saveOrg("Northstar Realty Group", "northstar-realty");
        OrganizationEntity orgApex = saveOrg("Apex Advisory Partners", "apex-advisory");

        WorkspaceEntity wsNorthstar = saveWorkspace(orgNorthstar.getId(), "Northstar Realty Demo", "northstar-demo", "real-estate", "Real Estate", "America/New_York", "PROFESSIONAL");
        WorkspaceEntity wsApex = saveWorkspace(orgApex.getId(), "Apex Advisory Demo", "apex-demo", "b2b-consulting", "Consulting & Professional Services", "America/Chicago", "STARTER");

        addMember(wsNorthstar.getId(), owner.getId(), "ORG_OWNER");
        addMember(wsNorthstar.getId(), agent.getId(), "SALES_AGENT");
        addMember(wsNorthstar.getId(), viewer.getId(), "READ_ONLY");
        addMember(wsApex.getId(), owner.getId(), "ADMIN");
        addMember(wsApex.getId(), apexOwner.getId(), "ORG_OWNER");

        seedVerticalAndIntegrations(wsNorthstar);
        seedVerticalAndIntegrations(wsApex);

        LeadEntity sophia = saveLead(wsNorthstar.getId(), "Sophia Bennett", "sophia.bennett@example.com", "+1-512-555-0101", null,
            "BUYER", "QUALIFIED", "real-estate", "MANUAL", "Private Referral (Inbound Web Form)", 92, owner, "GRANTED", false,
            List.of("pre-approved", "relocation", "high-intent"),
            Map.of("preferredLocation", "Austin, TX", "preferredNeighborhood", "Westlake Hills", "propertyType", "Single Family Residence", "maxBudget", 1250000, "financingStatus", "PRE_APPROVED"),
            null, "Relocating buyer pre-approved up to $1.25M seeking 4BR home in Westlake Hills.");

        LeadEntity arthur = saveLead(wsNorthstar.getId(), "Arthur Pendelton", "arthur.pendelton@example.com", "+1-512-555-0134", null,
            "SELLER", "PROPOSAL", "real-estate", "REFERRAL", "Past Client Referral", 89, agent, "GRANTED", false,
            List.of("exclusive-listing", "sole-owner"),
            null,
            Map.of("propertyLocation", "714 Barton Springs Terr, Austin, TX", "propertyType", "Modern Architectural Home", "expectedSalePrice", 1480000, "ownershipAuthorityStatus", "SOLE_OWNER", "documentationStatus", "READY"),
            "Sole owner of 3,400 sq ft Austin residence planning Q2 listing with complete documentation.");

        LeadEntity nadia = saveLead(wsNorthstar.getId(), "Nadia Al-Mansoor", "nadia.almansoor@example.com", "+1-305-555-0182", "Crescent Capital Holdings",
            "INVESTOR", "NURTURING", "real-estate", "CSV_IMPORT", "Verified Commercial Investor Opt-In CSV", 85, owner, "GRANTED", false,
            List.of("cash-buyer", "multifamily"),
            Map.of("preferredLocation", "Austin & Dallas Corridors", "propertyType", "Multifamily / Boutique Commercial", "maxBudget", 3200000, "financingStatus", "CASH_READY"),
            null, "All-cash portfolio investor evaluating 6-12% cap-rate multifamily acquisitions.");

        LeadEntity daniel = saveLead(wsNorthstar.getId(), "Daniel Brooks", "daniel.brooks@example.com", "+1-512-555-0166", null,
            "BUYER", "LOST", "real-estate", "DEMO_SYNTHETIC", "Demo Registry", 62, agent, "UNSUBSCRIBED", true,
            List.of("suppressed", "opted-out"),
            Map.of("preferredLocation", "Round Rock, TX", "propertyType", "Townhome", "maxBudget", 450000, "financingStatus", "EXPLORING"),
            null, "Opted out of outreach — permanently blocked by compliance suppression.");

        SuppressionRecordEntity sup = new SuppressionRecordEntity();
        sup.setWorkspaceId(wsNorthstar.getId());
        sup.setLeadId(daniel.getId());
        sup.setChannel("ALL");
        sup.setIdentifierValue("daniel.brooks@example.com");
        sup.setReason("User clicked unsubscribe (Demo)");
        suppressionRepository.save(sup);

        LeadEntity claire = saveLead(wsNorthstar.getId(), "Claire Thornton", "claire.thornton@example.com", "+1-512-555-0148", null,
            "PROPERTY_OWNER", "ENRICHED", "real-estate", "PUBLIC_DATASET", "Municipal Zoning & Building Permit Ledger", 78, owner, "PENDING", false,
            List.of("commercial-review", "verify-consent"),
            null,
            Map.of("propertyLocation", "418 South Congress Ave, Austin, TX", "propertyType", "Mixed-Use Retail", "expectedSalePrice", 2400000, "ownershipAuthorityStatus", "CO_OWNER", "documentationStatus", "PARTIAL"),
            "Mixed-use property owner from public permit ledger; confirm outreach consent before contacting.");

        saveLead(wsNorthstar.getId(), "Ethan Morales", "ethan.morales@example.com", "+1-512-555-0190", null,
            "TENANT", "NEW", "real-estate", "DEMO_SYNTHETIC", "Demo Inquiry", 72, agent, "PENDING", false,
            List.of("executive-lease"),
            Map.of("preferredLocation", "Downtown Austin, TX", "propertyType", "Luxury Penthouse Lease", "maxBudget", 6500, "financingStatus", "PRE_APPROVED"),
            null, "Corporate relocation executive seeking 12-month downtown lease.");

        LeadEntity victor = saveLead(wsApex.getId(), "Victor Sterling", "victor.sterling@example.com", "+1-312-555-0122", "Sterling Logistics Corp",
            "GENERAL_B2B", "QUALIFIED", "b2b-consulting", "MANUAL", "Executive Roundtable Opt-In", 90, apexOwner, "GRANTED", false,
            List.of("retainer-fit", "ops-transformation"), null, null,
            "COO evaluating 6-month supply-chain advisory retainer in Midwest operations.");

        addNote(wsNorthstar.getId(), sophia.getId(), "Initial Buyer Consult", "Confirmed pre-approval with First Republic Bank and target school zone preference.", owner.getFullName());
        addNote(wsNorthstar.getId(), arthur.getId(), "Listing Valuation Packet", "Completed comparative market analysis ($1.45M–$1.52M) awaiting review.", agent.getFullName());

        PipelineEntity nsPipe = createPipeline(wsNorthstar.getId(), "Northstar Buyer & Seller Pipeline", "real-estate",
            List.of("New Lead", "Qualified", "Tour / Valuation", "Offer / Listing Signed", "Closed Won"));
        List<PipelineStageEntity> nsStages = stageRepository.findByPipelineIdOrderByPositionAsc(nsPipe.getId());

        PropertyEntity prop1 = createProperty(wsNorthstar.getId(), "2408 Westlake Overlook Estate", "Single Family", "Austin, TX", "Westlake Hills", 1185000, 3650, 4, 4, "ACTIVE", "BUYER_REPRESENTATION", null);
        PropertyEntity prop2 = createProperty(wsNorthstar.getId(), "714 Barton Springs Architectural Home", "Modern Residential", "Austin, TX", "Zilker / Barton Springs", 1480000, 3400, 4, 3, "ACTIVE", "SELLER_REPRESENTATION", arthur.getId());

        createDeal(wsNorthstar.getId(), nsPipe.getId(), nsStages.get(2).getId(), sophia.getId(), prop1.getId(), owner.getId(), "Westlake Hills 4BR Buyer Acquisition", 1185000, 75);
        createDeal(wsNorthstar.getId(), nsPipe.getId(), nsStages.get(3).getId(), arthur.getId(), prop2.getId(), agent.getId(), "Barton Springs Exclusive Listing Mandate", 1480000, 85);

        PipelineEntity apexPipe = createPipeline(wsApex.getId(), "Apex Advisory Deal Pipeline", "b2b-consulting",
            List.of("Discovery", "Qualified", "Proposal Sent", "Closed Won"));
        List<PipelineStageEntity> apexStages = stageRepository.findByPipelineIdOrderByPositionAsc(apexPipe.getId());
        createDeal(wsApex.getId(), apexPipe.getId(), apexStages.get(2).getId(), victor.getId(), null, apexOwner.getId(), "Sterling Supply-Chain Advisory Retainer", 96000, 70);

        CampaignEntity camp = new CampaignEntity();
        camp.setWorkspaceId(wsNorthstar.getId());
        camp.setName("Spring Westlake Off-Market Inventory Brief");
        camp.setGoal("Book qualified buyer consultations for newly vetted Austin listings");
        camp.setTargetCategory("BUYER");
        camp.setChannel("EMAIL");
        camp.setStatus("AWAITING_APPROVAL");
        camp.setEnrolledCount(2);
        camp.setPendingApprovalCount(1);
        camp = campaignRepository.save(camp);

        CampaignStepEntity step1 = new CampaignStepEntity();
        step1.setCampaignId(camp.getId());
        step1.setStepOrder(1);
        step1.setDelayHours(0);
        step1.setChannel("EMAIL");
        step1.setSubjectTemplate("Private Westlake Hills preview for {{firstName}}");
        step1.setBodyTemplate("Hello {{fullName}},\n\nWe curated off-market opportunities matching your criteria.");
        step1.setRequiresHumanApproval(true);
        stepRepository.save(step1);

        createSeedApproval(wsNorthstar.getId(), sophia.getId(), "EMAIL_SEND", "EMAIL", sophia.getEmail(),
            "Westlake Hills private showing schedule — 2408 Westlake Overlook",
            "Hello Sophia,\n\nI reserved two private preview windows on Thursday morning for 2408 Westlake Overlook ($1.185M, 4BR). Would 10:30 AM work for your walkthrough?\n\nBest regards,\nMaya Lin • Northstar Realty Demo",
            "Personalized tour scheduling matching Sophia's pre-approved $1.25M Westlake Hills criteria.",
            owner.getId(), null, "PENDING", null);

        createSeedApproval(wsNorthstar.getId(), nadia.getId(), "EMAIL_SEND", "EMAIL", nadia.getEmail(),
            "Q2 Austin Multifamily Cap-Rate Memo (6.8% Net Yield)",
            "Hello Nadia,\n\nAttached is our off-market 14-unit East Austin pro-forma packet for your cash portfolio review.\n\nBest regards,\nMaya Lin • Northstar Realty Demo",
            "Approved portfolio follow-up ready to execute in local demo mode.",
            owner.getId(), owner.getId(), "APPROVED", "Verified accredited investor profile.");

        createSeedApproval(wsApex.getId(), victor.getId(), "EMAIL_SEND", "EMAIL", victor.getEmail(),
            "Sterling Logistics — Supply-Chain Diagnostic Scope",
            "Hello Victor,\n\nFollowing our executive roundtable, here is the 90-day operational benchmark scope for Sterling Logistics Corp.\n\nBest regards,\nAlex Rivera • Apex Advisory Demo",
            "Advisory proposal draft queued for partner sign-off.",
            apexOwner.getId(), null, "PENDING", null);

        ConversationEntity conv = new ConversationEntity();
        conv.setWorkspaceId(wsNorthstar.getId());
        conv.setLeadId(sophia.getId());
        conv.setChannel("EMAIL");
        conv.setSubject("Westlake Hills 4BR Relocation Criteria");
        conv.setStatus("OPEN");
        conv.setUnreadCount(1);
        conv.setAssignedUserId(agent.getId());
        conv.setAiSummary("Sophia confirmed pre-approval ($1.25M) and requested Thursday morning private tour options.");
        conv.setIntentClassification("MEETING_INTEREST");
        conv.setSuggestedReply("Hello Sophia, Thursday at 10:30 AM is confirmed for 2408 Westlake Overlook. I will send the private gate code after review.");
        conv.setLabels(List.of("HOT", "BUYER"));
        conv.setSimulated(true);
        conv = conversationRepository.save(conv);

        addMessage(wsNorthstar.getId(), conv.getId(), "OUTBOUND", "liam.carter@northstar-demo.example", sophia.getEmail(), "Welcome to Northstar Advisory", "Hello Sophia, thank you for sharing your relocation checklist.", "SIMULATED");
        addMessage(wsNorthstar.getId(), conv.getId(), "INBOUND", sophia.getEmail(), "liam.carter@northstar-demo.example", "Re: Welcome to Northstar Advisory", "Thanks Liam! We are pre-approved up to $1.25M and available Thursday morning to tour Westlake options.", "SIMULATED");

        CallRecordEntity call = new CallRecordEntity();
        call.setWorkspaceId(wsNorthstar.getId());
        call.setLeadId(arthur.getId());
        call.setDirection("OUTBOUND");
        call.setPhoneNumber(arthur.getPhone());
        call.setStatus("COMPLETED_DEMO");
        call.setDurationSeconds(245);
        call.setScript("Hello Arthur, Maya Lin from Northstar Realty following up on your Barton Springs valuation packet.");
        call.setAiSummary("Confirmed exclusive listing readiness and upcoming photography window.");
        call.setNextActionSuggestion("Send listing agreement summary for human approval.");
        call.setOutcome("CONNECTED_INTERESTED");
        call.setConsentMetadata("Consent=GRANTED (Past Client Referral)");
        call.setSimulated(true);
        call = callRepository.save(call);

        CallTranscriptEntity tr = new CallTranscriptEntity();
        tr.setCallRecordId(call.getId());
        tr.setTranscriptText("Advisor: Good morning Arthur, calling from Northstar Demo.\nArthur: Hi Maya, we reviewed the $1.48M pricing brief and are ready to book staging next week.");
        transcriptRepository.save(tr);

        WorkflowEntity wf = new WorkflowEntity();
        wf.setWorkspaceId(wsNorthstar.getId());
        wf.setName("Buyer Qualification & Approval-Gated Tour Follow-Up");
        wf.setDescription("Scores incoming buyer profiles, drafts personalized property briefs, and halts at mandatory human approval.");
        wf.setStatus("ACTIVE");
        wf = workflowRepository.save(wf);

        WorkflowVersionEntity wfv = new WorkflowVersionEntity();
        wfv.setWorkflowId(wf.getId());
        wfv.setVersionNumber(1);
        wfv.setNodesJson(List.of(
            Map.of("id", "n1", "type", "TRIGGER", "label", "New Buyer Lead Captured"),
            Map.of("id", "n2", "type", "CONDITION", "label", "Consent Granted & Score >= 75"),
            Map.of("id", "n3", "type", "AI_ACTION", "label", "Generate Tailored Property Brief"),
            Map.of("id", "n4", "type", "APPROVAL_GATE", "label", "Mandatory Human Approval Gate")
        ));
        wfv.setEdgesJson(List.of(
            Map.of("id", "e1", "from", "n1", "to", "n2"),
            Map.of("id", "e2", "from", "n2", "to", "n3"),
            Map.of("id", "e3", "from", "n3", "to", "n4")
        ));
        workflowVersionRepository.save(wfv);

        TaskEntity task = new TaskEntity();
        task.setWorkspaceId(wsNorthstar.getId());
        task.setLeadId(sophia.getId());
        task.setAssignedUserId(owner.getId());
        task.setTitle("Confirm Westlake Hills Thursday showing time");
        task.setDescription("Approve pending email draft to Sophia Bennett with 2408 Westlake Overlook gate instructions.");
        task.setPriority("HIGH");
        task.setStatus("OPEN");
        task.setDueAt(Instant.now().plus(1, ChronoUnit.DAYS));
        taskRepository.save(task);

        MeetingEntity meeting = new MeetingEntity();
        meeting.setWorkspaceId(wsNorthstar.getId());
        meeting.setLeadId(arthur.getId());
        meeting.setTitle("Barton Springs Listing Strategy Review (Demo)");
        meeting.setStartAt(Instant.now().plus(2, ChronoUnit.DAYS));
        meeting.setEndAt(Instant.now().plus(2, ChronoUnit.DAYS).plus(45, ChronoUnit.MINUTES));
        meeting.setAttendees(List.of("arthur.pendelton@example.com", "owner@northstar-demo.example"));
        meeting.setLocationOrLink("Austin Conf Room A (Workspace Calendar)");
        meeting.setNotes("Review staging timeline and MLS launch checklist.");
        meeting.setSimulated(true);
        meetingRepository.save(meeting);

        NotificationEntity notif = new NotificationEntity();
        notif.setWorkspaceId(wsNorthstar.getId());
        notif.setType("APPROVAL_PENDING");
        notif.setTitle("Human Approval Required: Sophia Bennett");
        notif.setBody("Inspect recipient, consent status, and showing email draft before dispatching.");
        notif.setDeepLink("/(tabs)/approvals");
        notif.setRead(false);
        notif.setSimulated(true);
        notificationRepository.save(notif);
    }

    private UserEntity saveUser(String email, String hash, String fullName, String title, String initials, boolean superAdmin) {
        UserEntity u = new UserEntity();
        u.setEmail(email);
        u.setPasswordHash(hash);
        u.setFullName(fullName);
        u.setTitle(title);
        u.setAvatarInitials(initials);
        u.setCity("New York");
        u.setCountry("United States");
        u.setCompanyName(email.contains("apex-demo") ? "Apex Advisory Partners" : "Northstar Realty Group");
        u.setIndustry(email.contains("apex-demo") ? "Consulting & Professional Services" : "Real Estate");
        u.setOnboardingCompleted(true);
        u.setEmailVerified(true);
        u.setSuperAdmin(superAdmin);
        return userRepository.save(u);
    }

    private OrganizationEntity saveOrg(String name, String slug) {
        OrganizationEntity o = new OrganizationEntity();
        o.setName(name);
        o.setSlug(slug);
        o.setDemo(true);
        return organizationRepository.save(o);
    }

    private WorkspaceEntity saveWorkspace(UUID orgId, String name, String slug, String indCode, String indName, String tz, String planCode) {
        WorkspaceEntity w = new WorkspaceEntity();
        w.setOrganizationId(orgId);
        w.setName(name);
        w.setSlug(slug);
        w.setIndustryCode(indCode);
        w.setIndustryName(indName);
        w.setTimezone(tz);
        w.setPlanCode(planCode);
        w.setDemo(true);
        return workspaceRepository.save(w);
    }

    private void addMember(UUID wsId, UUID userId, String roleCode) {
        WorkspaceMemberEntity m = new WorkspaceMemberEntity();
        m.setWorkspaceId(wsId);
        m.setUserId(userId);
        m.setRoleCode(roleCode);
        m.setStatus("ACTIVE");
        memberRepository.save(m);
    }

    private void seedVerticalAndIntegrations(WorkspaceEntity ws) {
        VerticalConfigEntity vc = new VerticalConfigEntity();
        vc.setWorkspaceId(ws.getId());
        vc.setIndustryCode(ws.getIndustryCode());
        List<String> cats = "real-estate".equals(ws.getIndustryCode())
            ? List.of("BUYER", "SELLER", "INVESTOR", "PROPERTY_OWNER", "TENANT", "COMMERCIAL_BUYER")
            : List.of("GENERAL_B2B", "BROKER_PARTNER", "REFERRAL_PARTNER");
        vc.setLeadCategoriesJson(cats);
        vc.setConsentPolicyJson(Map.of("requireHumanApproval", true, "respectUnsubscribeImmediately", true));
        vc.setConfigJson(Map.of(
            "industryCode", ws.getIndustryCode(),
            "industryName", ws.getIndustryName(),
            "leadCategories", cats,
            "humanApprovalMandatory", true,
            "defaultTimezone", ws.getTimezone(),
            "defaultCurrency", ws.getCurrency()
        ));
        verticalConfigRepository.save(vc);

        List<String[]> rows = List.of(
            new String[]{"ollama_local", "Ollama LLM Runtime", "AI", "CONNECTED", "Local Ollama inference configured cleanly (no external paid keys required)."},
            new String[]{"smtp_email", "Custom SMTP Relay", "EMAIL", "DISCONNECTED", "Configure SMTP host, username, and password in Integrations to enable live email sending."},
            new String[]{"gmail_oauth", "Gmail API (OAuth)", "EMAIL", "DISCONNECTED", "Configure OAuth client credentials to enable external sending."},
            new String[]{"whatsapp_cloud", "WhatsApp Cloud API", "WHATSAPP", "DISCONNECTED", "Configure Meta Phone Number ID & Access Token to enable WhatsApp delivery."},
            new String[]{"twilio", "Twilio Voice & SMS", "CALL", "DISCONNECTED", "Configure Twilio Account SID & Auth Token to enable telephony."}
        );
        for (String[] row : rows) {
            IntegrationConnectionEntity ic = new IntegrationConnectionEntity();
            ic.setWorkspaceId(ws.getId());
            ic.setProviderCode(row[0]);
            ic.setDisplayName(row[1]);
            ic.setCategory(row[2]);
            ic.setStatus(row[3]);
            ic.setExternalLive(false);
            ic.setHealthMessage(row[4]);
            integrationRepository.save(ic);
        }
    }

    private LeadEntity saveLead(
        UUID wsId, String fullName, String email, String phone, String company,
        String category, String stage, String industryCode, String sourceType, String sourceAttribution,
        int confidence, UserEntity assignee, String consentStatus, boolean doNotContact,
        List<String> tags, Map<String, Object> buyerProfile, Map<String, Object> sellerProfile, String aiSummary
    ) {
        LeadEntity l = new LeadEntity();
        l.setWorkspaceId(wsId);
        l.setFullName(fullName);
        l.setEmail(email);
        l.setPhone(phone);
        l.setCompanyName(company);
        l.setCategory(category);
        l.setStage(stage);
        l.setIndustryCode(industryCode);
        l.setSourceType(sourceType);
        l.setSourceAttribution(sourceAttribution);
        l.setDataConfidence(confidence);
        l.setLastVerifiedAt(Instant.now());
        l.setAssignedAgentId(assignee.getId());
        l.setAssignedAgentName(assignee.getFullName());
        l.setConsentStatus(consentStatus);
        l.setConsentSource(sourceAttribution);
        if ("GRANTED".equals(consentStatus)) l.setConsentTimestamp(Instant.now());
        l.setDoNotContact(doNotContact);
        l.setTags(new ArrayList<>(tags));
        l.setBuyerProfile(buyerProfile);
        l.setSellerProfile(sellerProfile);
        l.setAiSummary(aiSummary);
        l.setDemo(true);
        l = leadRepository.save(l);
        scoringService.scoreAndSave(l, null, null);
        return l;
    }

    private void addNote(UUID wsId, UUID leadId, String title, String desc, String actor) {
        LeadActivityEntity act = new LeadActivityEntity();
        act.setWorkspaceId(wsId);
        act.setLeadId(leadId);
        act.setActivityType("NOTE");
        act.setTitle(title);
        act.setDescription(desc);
        act.setActorName(actor);
        act.setExecutionMode("DEMO");
        activityRepository.save(act);
    }

    private PipelineEntity createPipeline(UUID wsId, String name, String verticalType, List<String> stageNames) {
        PipelineEntity p = new PipelineEntity();
        p.setWorkspaceId(wsId);
        p.setName(name);
        p.setVerticalType(verticalType);
        p = pipelineRepository.save(p);
        for (int i = 0; i < stageNames.size(); i++) {
            PipelineStageEntity s = new PipelineStageEntity();
            s.setPipelineId(p.getId());
            s.setName(stageNames.get(i));
            s.setPosition(i + 1);
            s.setColor("#FFFFFF");
            stageRepository.save(s);
        }
        return p;
    }

    private PropertyEntity createProperty(UUID wsId, String title, String type, String loc, String hood, double price, int sqft, int beds, int baths, String status, String side, UUID ownerLeadId) {
        PropertyEntity pr = new PropertyEntity();
        pr.setWorkspaceId(wsId);
        pr.setTitle(title);
        pr.setPropertyType(type);
        pr.setLocation(loc);
        pr.setNeighborhood(hood);
        pr.setPrice(BigDecimal.valueOf(price));
        pr.setAreaSqFt(sqft);
        pr.setBedrooms(beds);
        pr.setBathrooms(baths);
        pr.setStatus(status);
        pr.setListingSide(side);
        pr.setOwnerLeadId(ownerLeadId);
        pr.setDemo(true);
        return propertyRepository.save(pr);
    }

    private void createDeal(UUID wsId, UUID pipeId, UUID stageId, UUID leadId, UUID propId, UUID ownerId, String title, double val, int prob) {
        DealEntity d = new DealEntity();
        d.setWorkspaceId(wsId);
        d.setPipelineId(pipeId);
        d.setStageId(stageId);
        d.setLeadId(leadId);
        d.setPropertyId(propId);
        d.setOwnerUserId(ownerId);
        d.setTitle(title);
        d.setDealValue(BigDecimal.valueOf(val));
        d.setProbability(prob);
        d.setDemo(true);
        dealRepository.save(d);
    }

    private void createSeedApproval(
        UUID wsId, UUID leadId, String actionType, String channel, String recipient,
        String subject, String content, String rationale, UUID reqBy, UUID appBy, String status, String comment
    ) {
        ApprovalRequestEntity a = new ApprovalRequestEntity();
        a.setWorkspaceId(wsId);
        a.setLeadId(leadId);
        a.setActionType(actionType);
        a.setChannel(channel);
        a.setRecipientAddress(recipient);
        a.setSubject(subject);
        a.setContent(content);
        a.setAiRationale(rationale);
        a.setPayloadHash(sha256(wsId + "|" + leadId + "|" + channel + "|" + recipient.toLowerCase() + "|" + (subject != null ? subject : "") + "|" + content));
        a.setStatus(status);
        a.setRequestedByUserId(reqBy);
        a.setApprovedByUserId(appBy);
        a.setDecisionComment(comment);
        a.setExpiresAt(Instant.now().plus(48, ChronoUnit.HOURS));
        a.setExecutionMode("DEMO");
        approvalRepository.save(a);
    }

    private void addMessage(UUID wsId, UUID threadId, String dir, String sender, String recipient, String subject, String body, String status) {
        ConversationMessageEntity m = new ConversationMessageEntity();
        m.setWorkspaceId(wsId);
        m.setThreadId(threadId);
        m.setDirection(dir);
        m.setChannel("EMAIL");
        m.setSender(sender);
        m.setRecipient(recipient);
        m.setSubject(subject);
        m.setBody(body);
        m.setStatus(status);
        m.setSimulated(true);
        messageRepository.save(m);
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return UUID.randomUUID().toString();
        }
    }
}
