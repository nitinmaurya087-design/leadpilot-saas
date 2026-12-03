package com.leadpilot.repository;

import com.leadpilot.domain.DiscoveryJobEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface DiscoveryJobRepository extends JpaRepository<DiscoveryJobEntity, UUID> {
}
