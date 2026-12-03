package com.leadpilot.repository;

import com.leadpilot.domain.ApprovalRequestEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApprovalRequestRepository extends JpaRepository<ApprovalRequestEntity, UUID> {
    List<ApprovalRequestEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    Optional<ApprovalRequestEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
