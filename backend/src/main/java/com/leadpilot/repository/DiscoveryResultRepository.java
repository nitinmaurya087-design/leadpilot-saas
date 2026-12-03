package com.leadpilot.repository;

import com.leadpilot.domain.DiscoveryResultEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface DiscoveryResultRepository extends JpaRepository<DiscoveryResultEntity, UUID> {
    Optional<DiscoveryResultEntity> findByWorkspaceIdAndCandidateCode(UUID workspaceId, String candidateCode);
    Optional<DiscoveryResultEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
