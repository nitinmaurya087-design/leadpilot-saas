package com.leadpilot.repository;

import com.leadpilot.domain.NotificationPreferenceEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface NotificationPreferenceRepository extends JpaRepository<NotificationPreferenceEntity, NotificationPreferenceEntity.PrefKey> {
    Optional<NotificationPreferenceEntity> findByUserIdAndWorkspaceId(UUID userId, UUID workspaceId);
}
