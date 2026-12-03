package com.leadpilot.repository;

import com.leadpilot.domain.WorkflowVersionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface WorkflowVersionRepository extends JpaRepository<WorkflowVersionEntity, UUID> {
    Optional<WorkflowVersionEntity> findFirstByWorkflowIdOrderByVersionNumberDesc(UUID workflowId);
}
