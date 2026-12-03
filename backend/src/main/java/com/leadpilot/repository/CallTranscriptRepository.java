package com.leadpilot.repository;

import com.leadpilot.domain.CallTranscriptEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CallTranscriptRepository extends JpaRepository<CallTranscriptEntity, UUID> {
    Optional<CallTranscriptEntity> findFirstByCallRecordId(UUID callRecordId);
}
