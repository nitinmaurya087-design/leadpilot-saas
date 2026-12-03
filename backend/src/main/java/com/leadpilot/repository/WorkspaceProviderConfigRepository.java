package com.leadpilot.repository;

import com.leadpilot.domain.WorkspaceProviderConfigEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceProviderConfigRepository extends JpaRepository<WorkspaceProviderConfigEntity, UUID> {
    List<WorkspaceProviderConfigEntity> findByWorkspaceId(UUID workspaceId);
    Optional<WorkspaceProviderConfigEntity> findByWorkspaceIdAndProviderCode(UUID workspaceId, String providerCode);
}
