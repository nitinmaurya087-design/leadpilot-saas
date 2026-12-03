package com.leadpilot.repository;

import com.leadpilot.domain.PipelineEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PipelineRepository extends JpaRepository<PipelineEntity, UUID> {
    List<PipelineEntity> findByWorkspaceId(UUID workspaceId);
    Optional<PipelineEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
