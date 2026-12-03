package com.leadpilot.repository;

import com.leadpilot.domain.DataDeletionRequestEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DataDeletionRequestRepository extends JpaRepository<DataDeletionRequestEntity, UUID> {
    List<DataDeletionRequestEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
}
