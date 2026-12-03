package com.leadpilot.repository;

import com.leadpilot.domain.VerticalConfigEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface VerticalConfigRepository extends JpaRepository<VerticalConfigEntity, UUID> {
    Optional<VerticalConfigEntity> findFirstByWorkspaceId(UUID workspaceId);
}
