package com.leadpilot.repository;

import com.leadpilot.domain.WorkflowEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkflowRepository extends JpaRepository<WorkflowEntity, UUID> {
    List<WorkflowEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    Optional<WorkflowEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
