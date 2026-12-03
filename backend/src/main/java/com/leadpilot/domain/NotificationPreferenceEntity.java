package com.leadpilot.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.io.Serializable;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "notification_preferences")
@IdClass(NotificationPreferenceEntity.PrefKey.class)
public class NotificationPreferenceEntity {

    public static class PrefKey implements Serializable {
        private UUID userId;
        private UUID workspaceId;
        public PrefKey() {}
        public PrefKey(UUID userId, UUID workspaceId) {
            this.userId = userId;
            this.workspaceId = workspaceId;
        }
        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof PrefKey k)) return false;
            return Objects.equals(userId, k.userId) && Objects.equals(workspaceId, k.workspaceId);
        }
        @Override public int hashCode() { return Objects.hash(userId, workspaceId); }
    }

    @Id
    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Id
    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "preferences_json", nullable = false)
    private Map<String, Object> preferencesJson = new LinkedHashMap<>();

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public Map<String, Object> getPreferencesJson() { return preferencesJson; }
    public void setPreferencesJson(Map<String, Object> preferencesJson) {
        this.preferencesJson = preferencesJson != null ? preferencesJson : new LinkedHashMap<>();
    }
}
