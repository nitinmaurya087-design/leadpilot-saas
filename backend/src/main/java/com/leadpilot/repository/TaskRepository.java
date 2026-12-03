package com.leadpilot.repository;

import com.leadpilot.domain.TaskEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<TaskEntity, UUID> {
    List<TaskEntity> findByWorkspaceIdOrderByDueAtAsc(UUID workspaceId);
    Optional<TaskEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
