package com.leadpilot.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "discovery_results")
public class DiscoveryResultEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "job_id", nullable = false)
    private UUID jobId;

    @Column(name = "candidate_code")
    private String candidateCode;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "candidate_json", nullable = false)
    private Map<String, Object> candidateJson = Map.of();

    @Column(name = "imported_lead_id")
    private UUID importedLeadId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getJobId() { return jobId; }
    public void setJobId(UUID jobId) { this.jobId = jobId; }
    public String getCandidateCode() { return candidateCode; }
    public void setCandidateCode(String candidateCode) { this.candidateCode = candidateCode; }
    public Map<String, Object> getCandidateJson() { return candidateJson; }
    public void setCandidateJson(Map<String, Object> candidateJson) { this.candidateJson = candidateJson; }
    public UUID getImportedLeadId() { return importedLeadId; }
    public void setImportedLeadId(UUID importedLeadId) { this.importedLeadId = importedLeadId; }
    public Instant getCreatedAt() { return createdAt; }
}
