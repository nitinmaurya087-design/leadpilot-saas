package com.leadpilot.repository;

import com.leadpilot.domain.MeetingEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MeetingRepository extends JpaRepository<MeetingEntity, UUID> {
    List<MeetingEntity> findByWorkspaceIdOrderByStartAtAsc(UUID workspaceId);
}
