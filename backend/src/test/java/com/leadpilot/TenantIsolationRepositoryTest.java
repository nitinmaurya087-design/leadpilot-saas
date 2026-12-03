package com.leadpilot;

import com.leadpilot.domain.LeadEntity;
import com.leadpilot.domain.WorkspaceEntity;
import com.leadpilot.repository.LeadRepository;
import com.leadpilot.repository.WorkspaceRepository;
import com.leadpilot.security.PermissionMatrix;
import com.leadpilot.security.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class TenantIsolationRepositoryTest {

    @Autowired private LeadRepository leadRepository;
    @Autowired private WorkspaceRepository workspaceRepository;

    @AfterEach
    void clear() {
        TenantContext.clear();
    }

    @Test
    void tenantACannotQueryTenantBLeads() {
        WorkspaceEntity wsA = new WorkspaceEntity();
        wsA.setOrganizationId(UUID.randomUUID());
        wsA.setName("Tenant A");
        wsA.setSlug("tenant-a-" + UUID.randomUUID());
        wsA.setIndustryCode("real-estate");
        wsA = workspaceRepository.save(wsA);

        WorkspaceEntity wsB = new WorkspaceEntity();
        wsB.setOrganizationId(UUID.randomUUID());
        wsB.setName("Tenant B");
        wsB.setSlug("tenant-b-" + UUID.randomUUID());
        wsB.setIndustryCode("b2b-consulting");
        wsB = workspaceRepository.save(wsB);

        LeadEntity leadB = new LeadEntity();
        leadB.setWorkspaceId(wsB.getId());
        leadB.setFullName("Confidential Tenant B Lead");
        leadB.setCategory("GENERAL_B2B");
        leadB.setIndustryCode("b2b-consulting");
        leadB = leadRepository.save(leadB);

        assertTrue(leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(leadB.getId(), wsA.getId()).isEmpty());
        assertTrue(leadRepository.findByIdAndWorkspaceIdAndDeletedAtIsNull(leadB.getId(), wsB.getId()).isPresent());
    }
}
