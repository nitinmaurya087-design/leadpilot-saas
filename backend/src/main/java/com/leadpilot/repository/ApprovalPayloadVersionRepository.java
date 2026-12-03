package com.leadpilot.repository;

import com.leadpilot.domain.ApprovalPayloadVersionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApprovalPayloadVersionRepository extends JpaRepository<ApprovalPayloadVersionEntity, UUID> {
    List<ApprovalPayloadVersionEntity> findByApprovalRequestIdOrderByPayloadVersionAsc(UUID approvalRequestId);
}
