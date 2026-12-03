package com.leadpilot.repository;

import com.leadpilot.domain.ConversationMessageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ConversationMessageRepository extends JpaRepository<ConversationMessageEntity, UUID> {
    List<ConversationMessageEntity> findByThreadIdOrderByCreatedAtAsc(UUID threadId);
}
