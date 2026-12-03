package com.leadpilot.repository;

import com.leadpilot.domain.OAuthStateEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OAuthStateRepository extends JpaRepository<OAuthStateEntity, UUID> {
    Optional<OAuthStateEntity> findByStateHashAndUsedAtIsNull(String stateHash);
}
