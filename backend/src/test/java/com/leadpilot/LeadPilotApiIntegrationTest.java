package com.leadpilot;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LeadPilotApiIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "DemoPass123!"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty())
            .andExpect(jsonPath("$.workspaces").isArray())
            .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void healthAndOpenApiArePublicAndProtectedRoutesRequireAuth() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.allowExternalOutbound").value(false));

        mockMvc.perform(get("/api/v1/openapi.json"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.openapi").isNotEmpty());

        mockMvc.perform(get("/api/v1/leads"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void signupCreatesIsolatedTenantAndBlocksCrossTenantAccess() throws Exception {
        String email = "founder-" + System.nanoTime() + "@isolated-demo.example";
        MvcResult signupRes = mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "Jordan Ellis",
                    "email", email,
                    "password", "SecurePass123!",
                    "organizationName", "Ellis Properties",
                    "industryCode", "real-estate"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.activeWorkspace.role").value("ORG_OWNER"))
            .andReturn();

        JsonNode signupJson = objectMapper.readTree(signupRes.getResponse().getContentAsString());
        String newTenantToken = signupJson.get("accessToken").asText();
        String newWsId = signupJson.get("activeWorkspace").get("id").asText();

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + newTenantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.user.email").value(email));

        mockMvc.perform(get("/api/v1/leads").header("Authorization", "Bearer " + newTenantToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.total").value(0));

        String apexToken = login("alex@apex-demo.example");
        mockMvc.perform(post("/api/v1/auth/switch-workspace")
                .header("Authorization", "Bearer " + apexToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("workspaceId", newWsId))))
            .andExpect(status().isForbidden());
    }

    @Test
    void endToEndRealEstateCrmApprovalsPipelinesCampaignsTasksAnalytics() throws Exception {
        String ownerToken = login("owner@northstar-demo.example");
        String viewerToken = login("viewer@northstar-demo.example");

        // Leads: Buyers, Sellers, Create, Patch, Notes, Score
        mockMvc.perform(get("/api/v1/leads?category=BUYER").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(get("/api/v1/leads?category=SELLER").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(1))));

        MvcResult createdLeadRes = mockMvc.perform(post("/api/v1/leads")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "Backend E2E Buyer",
                    "email", "e2e-buyer@demo.example",
                    "phone", "+1-512-555-0177",
                    "category", "BUYER",
                    "buyerProfile", Map.of("preferredLocation", "Austin, TX", "propertyType", "Single Family Residence", "maxBudget", 950000, "financingStatus", "PRE_APPROVED")
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.score.priority").value("HOT"))
            .andReturn();
        String leadId = objectMapper.readTree(createdLeadRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/leads/" + leadId + "/notes")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("content", "Reviewed pre-approval letter"))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.description").value("Reviewed pre-approval letter"));

        mockMvc.perform(get("/api/v1/leads/" + leadId).header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.activities", hasSize(1)));

        // Discovery without external API key reports unconfigured truthfully (zero synthetic fabrication)
        mockMvc.perform(post("/api/v1/discovery/search")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("industryCode", "real-estate", "city", "Austin", "area", "Zilker", "category", "SELLER"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.configured").value(false))
            .andExpect(jsonPath("$.candidates", hasSize(0)));

        // Genuine CSV import persists non-demo lead cleanly
        mockMvc.perform(post("/api/v1/leads/import-csv")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("rows", List.of(
                    Map.of("fullName", "Real CSV Client", "email", "real-csv-" + System.nanoTime() + "@example.com", "category", "BUYER", "location", "Austin, TX", "consentStatus", "GRANTED")
                )))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.importedCount").value(1))
            .andExpect(jsonPath("$.leads[0].isDemo").value(false));

        // Real Ollama AI Email Draft, Lead Insights & Specialist Agent Execution
        MvcResult aiDraftRes = mockMvc.perform(post("/api/v1/agents/email-draft")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("leadId", leadId, "channel", "EMAIL", "tone", "PROFESSIONAL", "goal", "book tour"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.isSimulated").value(false))
            .andExpect(jsonPath("$.provider", containsString("Ollama:")))
            .andReturn();
        JsonNode aiDraft = objectMapper.readTree(aiDraftRes.getResponse().getContentAsString());

        mockMvc.perform(post("/api/v1/agents/lead-insights/" + leadId)
                .header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.summary").isNotEmpty())
            .andExpect(jsonPath("$.isSimulated").value(false));

        mockMvc.perform(post("/api/v1/agents/run")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("agentType", "LEAD_QUALIFICATION_AGENT", "leadId", leadId))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.isSimulated").value(false));

        mockMvc.perform(get("/api/v1/agents/runs").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(3))));

        // Approval Create, RBAC Check & Unconfigured Outbound Transport Guard (428 Precondition Required, zero fake send)
        MvcResult draftAppRes = mockMvc.perform(post("/api/v1/approvals")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "leadId", leadId,
                    "actionType", "EMAIL_SEND",
                    "channel", "EMAIL",
                    "recipientAddress", "e2e-buyer@demo.example",
                    "subject", aiDraft.get("subject").asText(),
                    "content", aiDraft.get("body").asText()
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String approvalId = objectMapper.readTree(draftAppRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/approvals/" + approvalId + "/decide")
                .header("Authorization", "Bearer " + viewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("decision", "APPROVE"))))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/approvals/" + approvalId + "/decide")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("decision", "APPROVE"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("APPROVED"));

        mockMvc.perform(post("/api/v1/approvals/" + approvalId + "/execute")
                .header("Authorization", "Bearer " + ownerToken)
                .header("Idempotency-Key", "junit-exec-1"))
            .andExpect(status().isPreconditionRequired())
            .andExpect(jsonPath("$.code").value("PRECONDITION_REQUIRED"));

        // Conversations AI Reply Classification, Public Inquiries & Fixed Integration OAuth Spec
        mockMvc.perform(post("/api/v1/conversations/simulate-reply")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("leadId", leadId, "body", "Can we schedule a tour Tuesday?"))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.intentClassification").isNotEmpty());

        mockMvc.perform(post("/api/v1/calls/prepare")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("leadId", leadId))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.call.isSimulated").value(false));

        mockMvc.perform(get("/api/v1/integrations/smtp/oauth-config")
                .header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.requiredEnvVars").isArray())
            .andExpect(jsonPath("$.scopes").isArray());

        mockMvc.perform(post("/api/v1/public/inquiries")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "inquiryType", "CONTACT",
                    "fullName", "Website Prospect",
                    "email", "prospect@example.com",
                    "industry", "Real Estate",
                    "workflowGoals", "Integrate Ollama + CRM"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("RECEIVED"));

        MvcResult pipeRes = mockMvc.perform(get("/api/v1/pipelines").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.pipelines", hasSize(greaterThanOrEqualTo(1))))
            .andReturn();
        JsonNode pipes = objectMapper.readTree(pipeRes.getResponse().getContentAsString()).get("pipelines");
        String pipeId = pipes.get(0).get("id").asText();
        String stageId = pipes.get(0).get("stages").get(1).get("id").asText();

        mockMvc.perform(post("/api/v1/deals")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "title", "Austin Acquisition Deal",
                    "leadId", leadId,
                    "pipelineId", pipeId,
                    "stageId", stageId,
                    "value", 950000
                ))))
            .andExpect(status().isCreated());

        MvcResult campRes = mockMvc.perform(post("/api/v1/campaigns")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "name", "Q3 Relocation Nurture",
                    "goal", "Schedule buyer tours",
                    "targetCategory", "BUYER",
                    "channel", "EMAIL",
                    "subjectTemplate", "Tour options for {{firstName}}",
                    "bodyTemplate", "Hello {{fullName}}, ready to tour?"
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String campId = objectMapper.readTree(campRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/campaigns/" + campId + "/generate-approvals")
                .header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.createdApprovals", greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/v1/workflows").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(post("/api/v1/tasks")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Prepare buyer packet", "priority", "HIGH"))))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/meetings")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "title", "Buyer Consultation",
                    "leadId", leadId,
                    "startAt", Instant.now().plus(1, ChronoUnit.DAYS).toString(),
                    "endAt", Instant.now().plus(1, ChronoUnit.DAYS).plus(30, ChronoUnit.MINUTES).toString()
                ))))
            .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/analytics").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.sales.totalPipelineValue", greaterThan(0)))
            .andExpect(jsonPath("$.ai.activeProvider").isNotEmpty());

        mockMvc.perform(get("/api/v1/industries/current").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.industryCode").value("real-estate"));

        mockMvc.perform(get("/api/v1/team").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.members", hasSize(greaterThanOrEqualTo(3))));

        mockMvc.perform(get("/api/v1/integrations").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(3))));

        mockMvc.perform(get("/api/v1/billing").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.billingAdapter").value("PostgreSQL Plan Entitlements"));

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.auditLogs", hasSize(greaterThanOrEqualTo(1))));

        // Approval history, Campaign Pause/Resume, Property & Match, Lead Delete, Compliance Export, Webhook Signature & Auth Session Revocation
        mockMvc.perform(get("/api/v1/approvals/" + approvalId + "/history").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.versions", hasSize(greaterThanOrEqualTo(1))))
            .andExpect(jsonPath("$.decisions", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(patch("/api/v1/campaigns/" + campId + "/status")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("status", "PAUSED"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PAUSED"));

        mockMvc.perform(post("/api/v1/properties")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "title", "Oakridge Modern Villa",
                    "location", "Austin, TX",
                    "neighborhood", "Westlake",
                    "price", 900000,
                    "areaSqFt", 3100
                ))))
            .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/matches").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.matches", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(get("/api/v1/compliance/export").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.leadCount", greaterThanOrEqualTo(1)));

        // Operational features: Lead reassignment/tags/customFields, Search, Templates, Workflow execute+retry, Notification prefs, Integrations
        mockMvc.perform(patch("/api/v1/leads/" + leadId)
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "assignedAgentName", "Marcus Vance",
                    "tags", List.of("vip", "westlake"),
                    "customFields", Map.of("preApprovalAmount", "1250000")
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.assignedAgentName").value("Marcus Vance"))
            .andExpect(jsonPath("$.tags", hasSize(2)))
            .andExpect(jsonPath("$.customFields.preApprovalAmount").value("1250000"));

        mockMvc.perform(get("/api/v1/search?q=Backend").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.leads", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(post("/api/v1/templates")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "name", "Luxury Buyer Follow-Up",
                    "channel", "EMAIL",
                    "leadCategory", "BUYER",
                    "subjectTemplate", "Private homes matching {{firstName}}",
                    "bodyTemplate", "Hi {{firstName}}, curated options attached."
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("Luxury Buyer Follow-Up"));

        mockMvc.perform(get("/api/v1/templates").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(1))));

        MvcResult wfListRes = mockMvc.perform(get("/api/v1/workflows").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andReturn();
        String wfId = objectMapper.readTree(wfListRes.getResponse().getContentAsString()).get("items").get(0).get("id").asText();

        MvcResult wfFailRes = mockMvc.perform(post("/api/v1/workflows/" + wfId + "/execute")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"simulateFailure\":true}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("FAILED"))
            .andReturn();
        String execId = objectMapper.readTree(wfFailRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/v1/workflows/" + wfId + "/executions").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(post("/api/v1/workflows/executions/" + execId + "/retry")
                .header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("COMPLETED"));

        mockMvc.perform(put("/api/v1/notifications/preferences")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"approvalAlerts\":true,\"digestFrequency\":\"DAILY\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.digestFrequency").value("DAILY"));

        mockMvc.perform(get("/api/v1/notifications/preferences").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.digestFrequency").value("DAILY"));

        mockMvc.perform(get("/api/v1/integrations/gmail_oauth/oauth-config").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.configured").value(false));

        mockMvc.perform(post("/api/v1/integrations/gmail_oauth/toggle").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.isExternalLive").value(false));

        mockMvc.perform(delete("/api/v1/leads/" + leadId).header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));

        mockMvc.perform(get("/api/v1/ready")).andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/webhooks/gmail")
                .header("X-LeadPilot-Signature", "forged-sig")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"event\":\"bounce\"}"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/leads/not-a-uuid").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/v1/auth/login")
                .header("Authorization", "Bearer invalid.stale.token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", "owner@northstar-demo.example",
                    "password", "DemoPass123!"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty());

        // Verify first-time signup onboarding state -> shared profile update -> persistence on /me
        String signupEmail = "onboarding-" + java.util.UUID.randomUUID().toString().substring(0, 6) + "@example.com";
        String signupRes = mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "Jordan Vance",
                    "email", signupEmail,
                    "password", "SecurePass123!",
                    "organizationName", "Vance Realty Group",
                    "industryCode", "real-estate"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.onboardingCompleted").value(false))
            .andReturn().getResponse().getContentAsString();
        String newUserToken = objectMapper.readTree(signupRes).get("accessToken").asText();

        mockMvc.perform(patch("/api/v1/auth/profile")
                .header("Authorization", "Bearer " + newUserToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "Jordan M. Vance",
                    "city", "Austin",
                    "country", "United States",
                    "phone", "+1 512 555 0199",
                    "companyName", "Vance Residential Group",
                    "title", "Managing Broker",
                    "industry", "Real Estate",
                    "website", "https://vancerealty.example",
                    "onboardingCompleted", true
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value("Jordan M. Vance"))
            .andExpect(jsonPath("$.city").value("Austin"))
            .andExpect(jsonPath("$.country").value("United States"))
            .andExpect(jsonPath("$.onboardingCompleted").value(true));

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + newUserToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.user.city").value("Austin"))
            .andExpect(jsonPath("$.user.onboardingCompleted").value(true));

        mockMvc.perform(post("/api/v1/auth/logout").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.revoked").value(true));
    }
}
