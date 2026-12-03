package com.leadpilot.repository;

import com.leadpilot.domain.SuppressionRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface SuppressionRecordRepository extends JpaRepository<SuppressionRecordEntity, UUID> {
    boolean existsByWorkspaceIdAndIdentifierValueIgnoreCase(UUID workspaceId, String identifierValue);
}
