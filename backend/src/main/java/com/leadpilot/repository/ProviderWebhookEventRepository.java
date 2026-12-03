package com.leadpilot.repository;

import com.leadpilot.domain.ProviderWebhookEventEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ProviderWebhookEventRepository extends JpaRepository<ProviderWebhookEventEntity, UUID> {
}
