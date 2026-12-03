package com.leadpilot.domain;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "pipeline_stages")
public class PipelineStageEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "pipeline_id", nullable = false)
    private UUID pipelineId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false)
    private String color = "#FFFFFF";

    public UUID getId() { return id; }
    public UUID getPipelineId() { return pipelineId; }
    public void setPipelineId(UUID pipelineId) { this.pipelineId = pipelineId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
}
