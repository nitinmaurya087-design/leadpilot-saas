package com.leadpilot.repository;

import com.leadpilot.domain.AgentRunEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AgentRunRepository extends JpaRepository<AgentRunEntity, UUID> {
    List<AgentRunEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
}
