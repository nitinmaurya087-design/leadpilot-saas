package com.leadpilot.service;

import com.leadpilot.domain.LeadEntity;
import com.leadpilot.domain.LeadScoreEntity;
import com.leadpilot.repository.LeadScoreRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class LeadScoringService {
    private final LeadScoreRepository leadScoreRepository;

    public LeadScoringService(LeadScoreRepository leadScoreRepository) {
        this.leadScoreRepository = leadScoreRepository;
    }

    public LeadScoreEntity scoreAndSave(LeadEntity lead, Integer overrideScore, String overrideReason) {
        LeadScoreEntity score = leadScoreRepository.findByLeadId(lead.getId()).orElseGet(LeadScoreEntity::new);
        score.setWorkspaceId(lead.getWorkspaceId());
        score.setLeadId(lead.getId());

        Map<String, Object> buyer = lead.getBuyerProfile();
        Map<String, Object> seller = lead.getSellerProfile();
        String location = str(buyer, "preferredLocation", str(seller, "propertyLocation", null));
        String propType = str(buyer, "propertyType", str(seller, "propertyType", null));
        boolean hasBudget = (buyer != null && buyer.get("maxBudget") != null) || (seller != null && seller.get("expectedSalePrice") != null);
        String financing = str(buyer, "financingStatus", "");
        String docStatus = str(seller, "documentationStatus", "");

        int fieldsPresent = 0;
        if (hasText(lead.getFullName())) fieldsPresent++;
        if (hasText(lead.getEmail())) fieldsPresent++;
        if (hasText(lead.getPhone())) fieldsPresent++;
        if (hasText(lead.getCategory())) fieldsPresent++;
        if (hasText(location)) fieldsPresent++;
        if (hasText(propType)) fieldsPresent++;

        int dataCompleteness = Math.min(100, (int) Math.round((fieldsPresent / 6.0) * 100));
        int budgetFit = hasBudget ? 84 : 52;
        int locationFit = hasText(location) ? 88 : 50;
        int propFit = hasText(propType) ? 85 : 55;
        int readiness = ("PRE_APPROVED".equals(financing) || "CASH_READY".equals(financing) || "READY".equals(docStatus)) ? 92 : 64;
        int intent = ("MEETING_BOOKED".equals(lead.getStage()) || "QUALIFIED".equals(lead.getStage()) || "PROPOSAL".equals(lead.getStage())) ? 88 : 68;
        int engagement = "GRANTED".equals(lead.getConsentStatus()) ? 78 : 45;

        int overall = (int) Math.round(
            dataCompleteness * 0.20 + budgetFit * 0.20 + locationFit * 0.15 + propFit * 0.15 + readiness * 0.15 + intent * 0.15
        );
        boolean overridden = false;
        if (overrideScore != null) {
            overall = Math.max(0, Math.min(100, overrideScore));
            overridden = true;
        }
        String priority = overall >= 82 ? "HOT" : overall >= 68 ? "WARM" : overall >= 50 ? "NURTURE" : "LOW";

        List<String> explanation = new ArrayList<>();
        explanation.add("Data completeness " + dataCompleteness + "% (" + fieldsPresent + "/6 core CRM fields populated).");
        explanation.add(budgetFit >= 80
            ? "Budget / price target aligns with active workspace inventory."
            : "Budget or expected price not yet captured — verify during qualification.");
        explanation.add(readiness >= 85
            ? "High readiness signal (pre-approved financing / ready seller documentation)."
            : "Moderate readiness — confirm financing or listing timeline.");
        explanation.add((lead.isDoNotContact() || "UNSUBSCRIBED".equals(lead.getConsentStatus()))
            ? "Compliance alert: Lead is suppressed / opted out of outreach."
            : "Consent status: " + lead.getConsentStatus() + " (" + lead.getConsentSource() + ").");

        String nextAction = (lead.isDoNotContact() || "UNSUBSCRIBED".equals(lead.getConsentStatus()))
            ? "Do not contact — retain suppression record only."
            : "HOT".equals(priority)
                ? "Draft personalized property brief or schedule consultation for human approval."
                : "Enrich missing profile details and prepare introductory outreach draft.";

        score.setOverallScore(overall);
        score.setPriority(priority);
        score.setDataCompleteness(dataCompleteness);
        score.setBudgetFit(budgetFit);
        score.setLocationFit(locationFit);
        score.setPropertyPreferenceFit(propFit);
        score.setReadinessScore(readiness);
        score.setIntentScore(intent);
        score.setEngagementScore(engagement);
        score.setDataConfidence(lead.getDataConfidence());
        score.setExplanation(explanation);
        score.setSuggestedNextAction(nextAction);
        score.setHumanOverridden(overridden);
        score.setOverrideReason(overridden ? (hasText(overrideReason) ? overrideReason : "Human advisor override") : null);
        score.setScoredAt(Instant.now());

        return leadScoreRepository.save(score);
    }

    private boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    private String str(Map<String, Object> map, String key, String fallback) {
        if (map == null || !map.containsKey(key) || map.get(key) == null) return fallback;
        return String.valueOf(map.get(key));
    }
}
