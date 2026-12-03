package com.leadpilot.repository;

import com.leadpilot.domain.ConversationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConversationRepository extends JpaRepository<ConversationEntity, UUID> {
    List<ConversationEntity> findByWorkspaceIdOrderByLastMessageAtDesc(UUID workspaceId);
    Optional<ConversationEntity> findFirstByWorkspaceIdAndLeadId(UUID workspaceId, UUID leadId);
}
