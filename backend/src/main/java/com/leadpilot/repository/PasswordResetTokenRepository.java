package com.leadpilot.repository;

import com.leadpilot.domain.PasswordResetTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetTokenEntity, UUID> {
    Optional<PasswordResetTokenEntity> findByTokenHashAndUsedAtIsNull(String tokenHash);
    List<PasswordResetTokenEntity> findByUserIdAndUsedAtIsNull(UUID userId);
}
