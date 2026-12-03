package com.leadpilot.repository;

import com.leadpilot.domain.NotificationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<NotificationEntity, UUID> {
    List<NotificationEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    Optional<NotificationEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
