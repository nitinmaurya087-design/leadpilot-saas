package com.leadpilot.repository;

import com.leadpilot.domain.ApprovalDecisionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApprovalDecisionRepository extends JpaRepository<ApprovalDecisionEntity, UUID> {
    List<ApprovalDecisionEntity> findByApprovalRequestIdOrderByDecidedAtAsc(UUID approvalRequestId);
}
