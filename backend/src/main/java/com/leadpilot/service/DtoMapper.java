package com.leadpilot.service;

import com.leadpilot.domain.*;
import com.leadpilot.security.PermissionMatrix;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class DtoMapper {

    public Map<String, Object> toUserMap(UserEntity u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId().toString());
        m.put("email", u.getEmail());
        m.put("fullName", u.getFullName());
        m.put("title", u.getTitle());
        m.put("avatarInitials", u.getAvatarInitials());
        m.put("emailVerified", u.isEmailVerified());
        m.put("twoFactorEnabled", u.isTwoFactorEnabled());
        m.put("isSuperAdmin", u.isSuperAdmin());
        m.put("city", u.getCity());
        m.put("country", u.getCountry());
        m.put("phone", u.getPhone());
        m.put("companyName", u.getCompanyName());
        m.put("industry", u.getIndustry());
        m.put("website", u.getWebsite());
        m.put("onboardingCompleted", u.isOnboardingCompleted());
        m.put("createdAt", u.getCreatedAt().toString());
        return m;
    }

    public Map<String, Object> toWorkspaceMap(WorkspaceEntity w, String orgName, String roleCode) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", w.getId().toString());
        m.put("organizationId", w.getOrganizationId().toString());
        m.put("organizationName", orgName);
        m.put("name", w.getName());
        m.put("slug", w.getSlug());
        m.put("industryCode", w.getIndustryCode());
        m.put("industryName", w.getIndustryName());
        m.put("timezone", w.getTimezone());
        m.put("locale", w.getLocale());
        m.put("currency", w.getCurrency());
        m.put("role", roleCode);
        m.put("permissions", PermissionMatrix.permissionsForRole(roleCode));
        m.put("isDemo", w.isDemo());
        m.put("planCode", w.getPlanCode());
        m.put("emergencyKillSwitch", w.isEmergencyKillSwitch());
        return m;
    }

    public Map<String, Object> toLeadMap(LeadEntity l, LeadScoreEntity score) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId().toString());
        m.put("workspaceId", l.getWorkspaceId().toString());
        m.put("fullName", l.getFullName());
        m.put("email", l.getEmail());
        m.put("phone", l.getPhone());
        m.put("companyName", l.getCompanyName());
        m.put("category", l.getCategory());
        m.put("stage", l.getStage());
        m.put("industryCode", l.getIndustryCode());
        m.put("sourceType", l.getSourceType());
        m.put("sourceAttribution", l.getSourceAttribution());
        m.put("dataConfidence", l.getDataConfidence());
        m.put("lastVerifiedAt", l.getLastVerifiedAt() != null ? l.getLastVerifiedAt().toString() : null);
        m.put("assignedAgentId", l.getAssignedAgentId() != null ? l.getAssignedAgentId().toString() : null);
        m.put("assignedAgentName", l.getAssignedAgentName());
        m.put("contactPreferences", l.getContactPreferences());
        m.put("consentStatus", l.getConsentStatus());
        m.put("consentSource", l.getConsentSource());
        m.put("consentTimestamp", l.getConsentTimestamp() != null ? l.getConsentTimestamp().toString() : null);
        m.put("doNotContact", l.isDoNotContact());
        m.put("tags", l.getTags());
        m.put("customFields", l.getCustomFields());
        m.put("buyerProfile", l.getBuyerProfile());
        m.put("sellerProfile", l.getSellerProfile());
        m.put("score", toScoreMap(score, l));
        m.put("aiSummary", l.getAiSummary());
        m.put("isDemo", l.isDemo());
        m.put("createdAt", l.getCreatedAt().toString());
        m.put("updatedAt", l.getUpdatedAt().toString());
        return m;
    }

    public Map<String, Object> toScoreMap(LeadScoreEntity s, LeadEntity l) {
        Map<String, Object> m = new LinkedHashMap<>();
        if (s == null) {
            m.put("overallScore", 65);
            m.put("priority", "WARM");
            m.put("dataCompleteness", 67);
            m.put("budgetFit", 55);
            m.put("locationFit", 55);
            m.put("propertyPreferenceFit", 55);
            m.put("readinessScore", 64);
            m.put("intentScore", 68);
            m.put("engagementScore", 45);
            m.put("dataConfidence", l.getDataConfidence());
            m.put("explanation", List.of("Initial CRM profile score"));
            m.put("suggestedNextAction", "Verify contact preferences and qualification timeline.");
            m.put("humanOverridden", false);
            m.put("overrideReason", null);
            m.put("scoredAt", l.getUpdatedAt().toString());
            return m;
        }
        m.put("overallScore", s.getOverallScore());
        m.put("priority", s.getPriority());
        m.put("dataCompleteness", s.getDataCompleteness());
        m.put("budgetFit", s.getBudgetFit());
        m.put("locationFit", s.getLocationFit());
        m.put("propertyPreferenceFit", s.getPropertyPreferenceFit());
        m.put("readinessScore", s.getReadinessScore());
        m.put("intentScore", s.getIntentScore());
        m.put("engagementScore", s.getEngagementScore());
        m.put("dataConfidence", s.getDataConfidence());
        m.put("explanation", s.getExplanation());
        m.put("suggestedNextAction", s.getSuggestedNextAction());
        m.put("humanOverridden", s.isHumanOverridden());
        m.put("overrideReason", s.getOverrideReason());
        m.put("scoredAt", s.getScoredAt().toString());
        return m;
    }

    public Map<String, Object> toActivityMap(LeadActivityEntity a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId().toString());
        m.put("leadId", a.getLeadId().toString());
        m.put("type", a.getActivityType());
        m.put("title", a.getTitle());
        m.put("description", a.getDescription());
        m.put("actorName", a.getActorName());
        m.put("executionMode", a.getExecutionMode());
        m.put("createdAt", a.getCreatedAt().toString());
        return m;
    }

    public Map<String, Object> toApprovalMap(
        ApprovalRequestEntity a,
        LeadEntity lead,
        String requestedByName,
        String approvedByName
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId().toString());
        m.put("workspaceId", a.getWorkspaceId().toString());
        m.put("leadId", a.getLeadId().toString());
        m.put("leadName", lead != null ? lead.getFullName() : "Unknown Lead");
        m.put("actionType", a.getActionType());
        m.put("channel", a.getChannel());
        m.put("recipientAddress", a.getRecipientAddress());
        m.put("contactSource", lead != null ? lead.getConsentSource() : "CRM Record");
        m.put("consentStatus", lead != null ? lead.getConsentStatus() : "PENDING");
        m.put("suppressionBlocked", lead != null && (lead.isDoNotContact() || "UNSUBSCRIBED".equals(lead.getConsentStatus())));
        m.put("subject", a.getSubject());
        m.put("content", a.getContent());
        m.put("aiRationale", a.getAiRationale());
        m.put("riskWarnings", a.getRiskWarnings());
        m.put("payloadHash", a.getPayloadHash());
        m.put("payloadVersion", a.getPayloadVersion());
        m.put("status", a.getStatus());
        m.put("requestedByName", requestedByName != null ? requestedByName : "Workspace Member");
        m.put("approvedByName", approvedByName);
        m.put("decisionComment", a.getDecisionComment());
        m.put("expiresAt", a.getExpiresAt().toString());
        m.put("createdAt", a.getCreatedAt().toString());
        m.put("updatedAt", a.getUpdatedAt().toString());
        m.put("executedAt", a.getExecutedAt() != null ? a.getExecutedAt().toString() : null);
        m.put("executionMode", a.getExecutionMode());
        m.put("providerResult", a.getProviderResult());
        return m;
    }

    public Map<String, Object> toDealMap(
        DealEntity d,
        String pipelineName,
        String stageName,
        String leadName,
        String propertyTitle,
        String ownerName
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId().toString());
        m.put("workspaceId", d.getWorkspaceId().toString());
        m.put("pipelineId", d.getPipelineId().toString());
        m.put("pipelineName", pipelineName);
        m.put("stageId", d.getStageId().toString());
        m.put("stageName", stageName);
        m.put("title", d.getTitle());
        m.put("value", d.getDealValue());
        m.put("probability", d.getProbability());
        m.put("expectedCloseDate", d.getExpectedCloseDate() != null ? d.getExpectedCloseDate().toString() : null);
        m.put("leadId", d.getLeadId().toString());
        m.put("leadName", leadName);
        m.put("propertyId", d.getPropertyId() != null ? d.getPropertyId().toString() : null);
        m.put("propertyTitle", propertyTitle);
        m.put("ownerName", ownerName != null ? ownerName : "LeadPilot Advisor");
        m.put("winLossReason", d.getWinLossReason());
        m.put("isDemo", d.isDemo());
        m.put("updatedAt", d.getUpdatedAt().toString());
        return m;
    }
}
