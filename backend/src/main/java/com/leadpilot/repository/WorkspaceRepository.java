package com.leadpilot.repository;

import com.leadpilot.domain.WorkspaceEntity;
import com.leadpilot.domain.WorkspaceMemberEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceRepository extends JpaRepository<WorkspaceEntity, UUID> {
}
