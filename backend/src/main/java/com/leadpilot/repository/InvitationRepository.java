package com.leadpilot.repository;

import com.leadpilot.domain.InvitationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InvitationRepository extends JpaRepository<InvitationEntity, UUID> {
    List<InvitationEntity> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
}
