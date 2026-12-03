package com.leadpilot.repository;

import com.leadpilot.domain.CallRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CallRecordRepository extends JpaRepository<CallRecordEntity, UUID> {
    List<CallRecordEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
}
