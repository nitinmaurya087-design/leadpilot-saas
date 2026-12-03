package com.leadpilot;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.JwtService;
import com.leadpilot.security.PermissionMatrix;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.ApprovalEngineService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class ApprovalAndTenantSecurityTest {

    @Autowired private ApprovalEngineService approvalEngineService;
    @Autowired private LeadRepository leadRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private SuppressionRecordRepository suppressionRepository;

    @AfterEach
    void cleanup() {
        TenantContext.clear();
    }

    @Test
    void editingApprovedMessageInvalidatesApprovalAndBlocksExecution() {
        WorkspaceEntity ws = new WorkspaceEntity();
        ws.setOrganizationId(UUID.randomUUID());
        ws.setName("Test Workspace");
        ws.setSlug("test-ws-" + UUID.randomUUID());
        ws.setIndustryCode("real-estate");
        ws = workspaceRepository.save(ws);

        UUID ownerId = UUID.randomUUID();
        TenantContext.set(new TenantContext.AuthenticatedContext(
            ownerId, "owner@example.com", false, ws.getOrganizationId(), ws.getId(),
            "ORG_OWNER", PermissionMatrix.permissionsForRole("ORG_OWNER")
        ));

        LeadEntity lead = new LeadEntity();
        lead.setWorkspaceId(ws.getId());
        lead.setFullName("Jordan Buyer");
        lead.setEmail("jordan@example.com");
        lead.setCategory("BUYER");
        lead.setIndustryCode("real-estate");
        lead = leadRepository.save(lead);

        ApprovalRequestEntity draft = approvalEngineService.createDraft(
            lead.getId(), "EMAIL_SEND", "EMAIL", "jordan@example.com", "Property Tour", "Original content", "Test"
        );
        ApprovalRequestEntity approved = approvalEngineService.decide(draft.getId(), "APPROVE", "Approved");
        assertEquals("APPROVED", approved.getStatus());

        ApprovalRequestEntity edited = approvalEngineService.editPayload(
            approved.getId(), null, null, null, "Modified content after approval"
        );
        assertEquals("INVALIDATED", edited.getStatus());
        assertThrows(IllegalStateException.class, () -> approvalEngineService.execute(edited.getId(), "idem-1"));
    }

    @Test
    void readOnlyUserCannotApproveOutboundAction() {
        UUID wsId = UUID.randomUUID();
        TenantContext.set(new TenantContext.AuthenticatedContext(
            UUID.randomUUID(), "viewer@example.com", false, UUID.randomUUID(), wsId,
            "READ_ONLY", PermissionMatrix.permissionsForRole("READ_ONLY")
        ));
        assertThrows(SecurityException.class, () -> approvalEngineService.decide(UUID.randomUUID(), "APPROVE", "Attempt"));
    }

    @Test
    void rejectsWeakJwtSecretsInProductionModeAndPreservesValidTokens() {
        assertThrows(IllegalStateException.class, () -> new JwtService("short-secret", false));
        assertThrows(IllegalStateException.class, () -> new JwtService("local-dev-only-jwt-signing-key-change-for-production-256bit", false));
        assertThrows(IllegalStateException.class, () -> new JwtService("REPLACE_WITH_MIN_32_BYTE_RANDOM_SECRET", false));

        String prodSecret = "0123456789abcdef0123456789abcdef";
        JwtService legacyCtor = new JwtService(prodSecret);
        JwtService prodCtor = new JwtService(prodSecret, false);
        UUID uid = UUID.randomUUID();
        UUID wsId = UUID.randomUUID();
        String token = legacyCtor.issueAccessToken(uid, "owner@example.com", wsId);
        assertEquals(uid.toString(), prodCtor.parseToken(token).getSubject());
    }
}
