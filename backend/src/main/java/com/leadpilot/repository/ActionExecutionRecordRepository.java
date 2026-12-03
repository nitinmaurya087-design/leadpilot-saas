package com.leadpilot.repository;

import com.leadpilot.domain.ActionExecutionRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ActionExecutionRecordRepository extends JpaRepository<ActionExecutionRecordEntity, UUID> {
    Optional<ActionExecutionRecordEntity> findByWorkspaceIdAndIdempotencyKey(UUID workspaceId, String idempotencyKey);
    Optional<ActionExecutionRecordEntity> findByApprovalRequestId(UUID approvalRequestId);
}
