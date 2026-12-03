package com.leadpilot.service;

import com.leadpilot.domain.AuditLogEntity;
import com.leadpilot.repository.AuditLogRepository;
import com.leadpilot.security.TenantContext;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AuditService {
    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void record(TenantContext.AuthenticatedContext ctx, String action, String resourceType, String resourceId) {
        if (ctx == null) return;
        record(ctx.workspaceId(), ctx.userId(), ctx.email(), action, resourceType, resourceId);
    }

    public void record(UUID workspaceId, UUID userId, String actorEmail, String action, String resourceType, String resourceId) {
        AuditLogEntity log = new AuditLogEntity();
        log.setWorkspaceId(workspaceId);
        log.setActorUserId(userId);
        log.setActorEmail(actorEmail);
        log.setAction(action);
        log.setResourceType(resourceType);
        log.setResourceId(resourceId);
        auditLogRepository.save(log);
    }
}
