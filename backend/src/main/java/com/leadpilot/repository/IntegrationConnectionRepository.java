package com.leadpilot.repository;

import com.leadpilot.domain.IntegrationConnectionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface IntegrationConnectionRepository extends JpaRepository<IntegrationConnectionEntity, UUID> {
    List<IntegrationConnectionEntity> findByWorkspaceIdOrderByDisplayNameAsc(UUID workspaceId);
}
