package com.leadpilot.repository;

import com.leadpilot.domain.UserSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserSessionRepository extends JpaRepository<UserSessionEntity, UUID> {
    Optional<UserSessionEntity> findByRefreshTokenHashAndRevokedFalse(String refreshTokenHash);
    List<UserSessionEntity> findByUserIdAndRevokedFalse(UUID userId);
}
