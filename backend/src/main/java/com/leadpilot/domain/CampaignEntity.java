package com.leadpilot.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "campaigns")
public class CampaignEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String goal;

    @Column(name = "target_category", nullable = false)
    private String targetCategory = "ALL";

    @Column(nullable = false)
    private String channel = "EMAIL";

    @Column(nullable = false)
    private String status = "DRAFT";

    @Column(nullable = false)
    private String timezone = "America/New_York";

    @Column(name = "quiet_hours_start", nullable = false)
    private String quietHoursStart = "20:00";

    @Column(name = "quiet_hours_end", nullable = false)
    private String quietHoursEnd = "08:00";

    @Column(name = "daily_limit", nullable = false)
    private int dailyLimit = 25;

    @Column(name = "test_mode", nullable = false)
    private boolean testMode = true;

    @Column(name = "enrolled_count", nullable = false)
    private int enrolledCount = 0;

    @Column(name = "pending_approval_count", nullable = false)
    private int pendingApprovalCount = 0;

    @Column(name = "simulated_send_count", nullable = false)
    private int simulatedSendCount = 0;

    @Column(name = "live_send_count", nullable = false)
    private int liveSendCount = 0;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getGoal() { return goal; }
    public void setGoal(String goal) { this.goal = goal; }
    public String getTargetCategory() { return targetCategory; }
    public void setTargetCategory(String targetCategory) { this.targetCategory = targetCategory; }
    public String getChannel() { return channel; }
    public void setChannel(String channel) { this.channel = channel; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public String getQuietHoursStart() { return quietHoursStart; }
    public void setQuietHoursStart(String quietHoursStart) { this.quietHoursStart = quietHoursStart; }
    public String getQuietHoursEnd() { return quietHoursEnd; }
    public void setQuietHoursEnd(String quietHoursEnd) { this.quietHoursEnd = quietHoursEnd; }
    public int getDailyLimit() { return dailyLimit; }
    public void setDailyLimit(int dailyLimit) { this.dailyLimit = dailyLimit; }
    public boolean isTestMode() { return testMode; }
    public void setTestMode(boolean testMode) { this.testMode = testMode; }
    public int getEnrolledCount() { return enrolledCount; }
    public void setEnrolledCount(int enrolledCount) { this.enrolledCount = enrolledCount; }
    public int getPendingApprovalCount() { return pendingApprovalCount; }
    public void setPendingApprovalCount(int pendingApprovalCount) { this.pendingApprovalCount = pendingApprovalCount; }
    public int getSimulatedSendCount() { return simulatedSendCount; }
    public void setSimulatedSendCount(int simulatedSendCount) { this.simulatedSendCount = simulatedSendCount; }
    public int getLiveSendCount() { return liveSendCount; }
    public void setLiveSendCount(int liveSendCount) { this.liveSendCount = liveSendCount; }
    public Instant getCreatedAt() { return createdAt; }
}
