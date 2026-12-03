package com.leadpilot.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "vertical_configs")
public class VerticalConfigEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "industry_code", nullable = false)
    private String industryCode;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "lead_categories_json", nullable = false)
    private List<String> leadCategoriesJson = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "consent_policy_json", nullable = false)
    private Map<String, Object> consentPolicyJson = new LinkedHashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "config_json", nullable = false)
    private Map<String, Object> configJson = new LinkedHashMap<>();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public String getIndustryCode() { return industryCode; }
    public void setIndustryCode(String industryCode) { this.industryCode = industryCode; }
    public List<String> getLeadCategoriesJson() { return leadCategoriesJson; }
    public void setLeadCategoriesJson(List<String> leadCategoriesJson) { this.leadCategoriesJson = leadCategoriesJson != null ? leadCategoriesJson : new ArrayList<>(); }
    public Map<String, Object> getConsentPolicyJson() { return consentPolicyJson; }
    public void setConsentPolicyJson(Map<String, Object> consentPolicyJson) { this.consentPolicyJson = consentPolicyJson != null ? consentPolicyJson : new LinkedHashMap<>(); }
    public Map<String, Object> getConfigJson() { return configJson; }
    public void setConfigJson(Map<String, Object> configJson) { this.configJson = configJson != null ? configJson : new LinkedHashMap<>(); }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
