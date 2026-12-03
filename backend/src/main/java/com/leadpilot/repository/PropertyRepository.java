package com.leadpilot.repository;

import com.leadpilot.domain.PropertyEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PropertyRepository extends JpaRepository<PropertyEntity, UUID> {
    List<PropertyEntity> findByWorkspaceId(UUID workspaceId);
}
