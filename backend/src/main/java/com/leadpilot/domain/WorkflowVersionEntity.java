package com.leadpilot.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "workflow_versions")
public class WorkflowVersionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workflow_id", nullable = false)
    private UUID workflowId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber = 1;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "definition_json", nullable = false)
    private Map<String, Object> definitionJson = Map.of();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "nodes_json", nullable = false)
    private List<Map<String, Object>> nodesJson = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "edges_json", nullable = false)
    private List<Map<String, Object>> edgesJson = new ArrayList<>();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getWorkflowId() { return workflowId; }
    public void setWorkflowId(UUID workflowId) { this.workflowId = workflowId; }
    public int getVersionNumber() { return versionNumber; }
    public void setVersionNumber(int versionNumber) { this.versionNumber = versionNumber; }
    public Map<String, Object> getDefinitionJson() { return definitionJson; }
    public void setDefinitionJson(Map<String, Object> definitionJson) { this.definitionJson = definitionJson != null ? definitionJson : Map.of(); }
    public List<Map<String, Object>> getNodesJson() { return nodesJson; }
    public void setNodesJson(List<Map<String, Object>> nodesJson) { this.nodesJson = nodesJson != null ? nodesJson : new ArrayList<>(); }
    public List<Map<String, Object>> getEdgesJson() { return edgesJson; }
    public void setEdgesJson(List<Map<String, Object>> edgesJson) { this.edgesJson = edgesJson != null ? edgesJson : new ArrayList<>(); }
    public Instant getCreatedAt() { return createdAt; }
}
