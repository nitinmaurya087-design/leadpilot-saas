package com.leadpilot.repository;

import com.leadpilot.domain.PipelineStageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PipelineStageRepository extends JpaRepository<PipelineStageEntity, UUID> {
    List<PipelineStageEntity> findByPipelineIdOrderByPositionAsc(UUID pipelineId);
}
