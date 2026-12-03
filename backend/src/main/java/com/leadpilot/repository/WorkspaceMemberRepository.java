package com.leadpilot.repository;

import com.leadpilot.domain.WorkspaceMemberEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceMemberRepository extends JpaRepository<WorkspaceMemberEntity, UUID> {
    List<WorkspaceMemberEntity> findByUserIdAndStatus(UUID userId, String status);
    List<WorkspaceMemberEntity> findByWorkspaceIdAndStatus(UUID workspaceId, String status);
    Optional<WorkspaceMemberEntity> findByWorkspaceIdAndUserIdAndStatus(UUID workspaceId, UUID userId, String status);
}
