package com.leadpilot.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.*;

@Entity
@Table(name = "leads")
public class LeadEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    private String email;
    private String phone;

    @Column(name = "company_name")
    private String companyName;

    @Column(nullable = false)
    private String category;

    @Column(nullable = false)
    private String stage = "NEW";

    @Column(name = "industry_code", nullable = false)
    private String industryCode;

    @Column(name = "source_type", nullable = false)
    private String sourceType = "MANUAL";

    @Column(name = "source_attribution", nullable = false)
    private String sourceAttribution = "Manual Entry";

    @Column(name = "data_confidence", nullable = false)
    private int dataConfidence = 70;

    @Column(name = "last_verified_at")
    private Instant lastVerifiedAt;

    @Column(name = "assigned_agent_id")
    private UUID assignedAgentId;

    @Column(name = "assigned_agent_name")
    private String assignedAgentName;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "contact_preferences_json", nullable = false)
    private List<String> contactPreferences = new ArrayList<>(List.of("EMAIL"));

    @Column(name = "consent_status", nullable = false)
    private String consentStatus = "PENDING";

    @Column(name = "consent_source", nullable = false)
    private String consentSource = "Manual Entry";

    @Column(name = "consent_timestamp")
    private Instant consentTimestamp;

    @Column(name = "do_not_contact", nullable = false)
    private boolean doNotContact = false;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "tags_json", nullable = false)
    private List<String> tags = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "custom_fields_json", nullable = false)
    private Map<String, Object> customFields = new LinkedHashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "buyer_profile_json")
    private Map<String, Object> buyerProfile;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "seller_profile_json")
    private Map<String, Object> sellerProfile;

    @Column(name = "ai_summary", columnDefinition = "TEXT")
    private String aiSummary;

    @Column(name = "is_demo", nullable = false)
    private boolean demo = false;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getStage() { return stage; }
    public void setStage(String stage) { this.stage = stage; }
    public String getIndustryCode() { return industryCode; }
    public void setIndustryCode(String industryCode) { this.industryCode = industryCode; }
    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }
    public String getSourceAttribution() { return sourceAttribution; }
    public void setSourceAttribution(String sourceAttribution) { this.sourceAttribution = sourceAttribution; }
    public int getDataConfidence() { return dataConfidence; }
    public void setDataConfidence(int dataConfidence) { this.dataConfidence = dataConfidence; }
    public Instant getLastVerifiedAt() { return lastVerifiedAt; }
    public void setLastVerifiedAt(Instant lastVerifiedAt) { this.lastVerifiedAt = lastVerifiedAt; }
    public UUID getAssignedAgentId() { return assignedAgentId; }
    public void setAssignedAgentId(UUID assignedAgentId) { this.assignedAgentId = assignedAgentId; }
    public String getAssignedAgentName() { return assignedAgentName; }
    public void setAssignedAgentName(String assignedAgentName) { this.assignedAgentName = assignedAgentName; }
    public List<String> getContactPreferences() { return contactPreferences; }
    public void setContactPreferences(List<String> contactPreferences) { this.contactPreferences = contactPreferences != null ? contactPreferences : new ArrayList<>(List.of("EMAIL")); }
    public String getConsentStatus() { return consentStatus; }
    public void setConsentStatus(String consentStatus) { this.consentStatus = consentStatus; }
    public String getConsentSource() { return consentSource; }
    public void setConsentSource(String consentSource) { this.consentSource = consentSource; }
    public Instant getConsentTimestamp() { return consentTimestamp; }
    public void setConsentTimestamp(Instant consentTimestamp) { this.consentTimestamp = consentTimestamp; }
    public boolean isDoNotContact() { return doNotContact; }
    public void setDoNotContact(boolean doNotContact) { this.doNotContact = doNotContact; }
    public List<String> getTags() { return tags; }
    public void setTags(List<String> tags) { this.tags = tags != null ? tags : new ArrayList<>(); }
    public Map<String, Object> getCustomFields() { return customFields; }
    public void setCustomFields(Map<String, Object> customFields) { this.customFields = customFields != null ? customFields : new LinkedHashMap<>(); }
    public Map<String, Object> getBuyerProfile() { return buyerProfile; }
    public void setBuyerProfile(Map<String, Object> buyerProfile) { this.buyerProfile = buyerProfile; }
    public Map<String, Object> getSellerProfile() { return sellerProfile; }
    public void setSellerProfile(Map<String, Object> sellerProfile) { this.sellerProfile = sellerProfile; }
    public String getAiSummary() { return aiSummary; }
    public void setAiSummary(String aiSummary) { this.aiSummary = aiSummary; }
    public boolean isDemo() { return demo; }
    public void setDemo(boolean demo) { this.demo = demo; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
