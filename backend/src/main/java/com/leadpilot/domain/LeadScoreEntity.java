package com.leadpilot.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "lead_scores")
public class LeadScoreEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "lead_id", nullable = false, unique = true)
    private UUID leadId;

    @Column(name = "overall_score", nullable = false)
    private int overallScore;

    @Column(nullable = false)
    private String priority;

    @Column(name = "data_completeness", nullable = false)
    private int dataCompleteness;

    @Column(name = "budget_fit", nullable = false)
    private int budgetFit;

    @Column(name = "location_fit", nullable = false)
    private int locationFit;

    @Column(name = "property_preference_fit", nullable = false)
    private int propertyPreferenceFit;

    @Column(name = "readiness_score", nullable = false)
    private int readinessScore;

    @Column(name = "intent_score", nullable = false)
    private int intentScore;

    @Column(name = "engagement_score", nullable = false)
    private int engagementScore;

    @Column(name = "data_confidence", nullable = false)
    private int dataConfidence;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "explanation_json", nullable = false)
    private List<String> explanation = new ArrayList<>();

    @Column(name = "suggested_next_action", nullable = false, columnDefinition = "TEXT")
    private String suggestedNextAction;

    @Column(name = "human_overridden", nullable = false)
    private boolean humanOverridden = false;

    @Column(name = "override_reason", columnDefinition = "TEXT")
    private String overrideReason;

    @Column(name = "scored_at", nullable = false)
    private Instant scoredAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getLeadId() { return leadId; }
    public void setLeadId(UUID leadId) { this.leadId = leadId; }
    public int getOverallScore() { return overallScore; }
    public void setOverallScore(int overallScore) { this.overallScore = overallScore; }
    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
    public int getDataCompleteness() { return dataCompleteness; }
    public void setDataCompleteness(int dataCompleteness) { this.dataCompleteness = dataCompleteness; }
    public int getBudgetFit() { return budgetFit; }
    public void setBudgetFit(int budgetFit) { this.budgetFit = budgetFit; }
    public int getLocationFit() { return locationFit; }
    public void setLocationFit(int locationFit) { this.locationFit = locationFit; }
    public int getPropertyPreferenceFit() { return propertyPreferenceFit; }
    public void setPropertyPreferenceFit(int propertyPreferenceFit) { this.propertyPreferenceFit = propertyPreferenceFit; }
    public int getReadinessScore() { return readinessScore; }
    public void setReadinessScore(int readinessScore) { this.readinessScore = readinessScore; }
    public int getIntentScore() { return intentScore; }
    public void setIntentScore(int intentScore) { this.intentScore = intentScore; }
    public int getEngagementScore() { return engagementScore; }
    public void setEngagementScore(int engagementScore) { this.engagementScore = engagementScore; }
    public int getDataConfidence() { return dataConfidence; }
    public void setDataConfidence(int dataConfidence) { this.dataConfidence = dataConfidence; }
    public List<String> getExplanation() { return explanation; }
    public void setExplanation(List<String> explanation) { this.explanation = explanation != null ? explanation : new ArrayList<>(); }
    public String getSuggestedNextAction() { return suggestedNextAction; }
    public void setSuggestedNextAction(String suggestedNextAction) { this.suggestedNextAction = suggestedNextAction; }
    public boolean isHumanOverridden() { return humanOverridden; }
    public void setHumanOverridden(boolean humanOverridden) { this.humanOverridden = humanOverridden; }
    public String getOverrideReason() { return overrideReason; }
    public void setOverrideReason(String overrideReason) { this.overrideReason = overrideReason; }
    public Instant getScoredAt() { return scoredAt; }
    public void setScoredAt(Instant scoredAt) { this.scoredAt = scoredAt; }
}
