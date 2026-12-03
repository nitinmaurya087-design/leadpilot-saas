package com.leadpilot.repository;

import com.leadpilot.domain.WorkflowExecutionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkflowExecutionRepository extends JpaRepository<WorkflowExecutionEntity, UUID> {
    List<WorkflowExecutionEntity> findByWorkspaceIdAndWorkflowIdOrderByStartedAtDesc(UUID workspaceId, UUID workflowId);
    Optional<WorkflowExecutionEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
