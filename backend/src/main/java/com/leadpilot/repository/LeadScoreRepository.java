package com.leadpilot.repository;

import com.leadpilot.domain.LeadScoreEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LeadScoreRepository extends JpaRepository<LeadScoreEntity, UUID> {
    Optional<LeadScoreEntity> findByLeadId(UUID leadId);
    List<LeadScoreEntity> findByWorkspaceId(UUID workspaceId);
}
