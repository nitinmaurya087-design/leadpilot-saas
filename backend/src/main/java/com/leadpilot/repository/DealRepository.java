package com.leadpilot.repository;

import com.leadpilot.domain.DealEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DealRepository extends JpaRepository<DealEntity, UUID> {
    List<DealEntity> findByWorkspaceIdOrderByUpdatedAtDesc(UUID workspaceId);
    List<DealEntity> findByWorkspaceIdAndLeadIdOrderByUpdatedAtDesc(UUID workspaceId, UUID leadId);
    Optional<DealEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
