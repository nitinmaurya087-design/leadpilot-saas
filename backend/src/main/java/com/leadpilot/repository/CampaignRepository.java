package com.leadpilot.repository;

import com.leadpilot.domain.CampaignEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CampaignRepository extends JpaRepository<CampaignEntity, UUID> {
    List<CampaignEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    Optional<CampaignEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
