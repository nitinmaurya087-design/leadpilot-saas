package com.leadpilot.repository;

import com.leadpilot.domain.LeadActivityEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LeadActivityRepository extends JpaRepository<LeadActivityEntity, UUID> {
    List<LeadActivityEntity> findByWorkspaceIdAndLeadIdOrderByCreatedAtDesc(UUID workspaceId, UUID leadId);
}
