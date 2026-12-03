package com.leadpilot.security;

import java.util.Map;
import java.util.Set;

public final class PermissionMatrix {
    private PermissionMatrix() {}

    private static final Map<String, Set<String>> ROLE_PERMISSIONS = Map.of(
        "PLATFORM_SUPER_ADMIN", Set.of(
            "LEADS_READ", "LEADS_WRITE", "DISCOVERY_RUN", "CAMPAIGNS_WRITE",
            "APPROVALS_READ", "APPROVALS_DECIDE", "OUTBOUND_EXECUTE",
            "EMAILS_WRITE", "CALLS_WRITE", "DEALS_WRITE", "TASKS_WRITE",
            "ANALYTICS_READ", "EXPORTS_RUN", "INTEGRATIONS_MANAGE",
            "BILLING_MANAGE", "TEAM_ADMIN", "PLATFORM_ADMIN"
        ),
        "ORG_OWNER", Set.of(
            "LEADS_READ", "LEADS_WRITE", "DISCOVERY_RUN", "CAMPAIGNS_WRITE",
            "APPROVALS_READ", "APPROVALS_DECIDE", "OUTBOUND_EXECUTE",
            "EMAILS_WRITE", "CALLS_WRITE", "DEALS_WRITE", "TASKS_WRITE",
            "ANALYTICS_READ", "EXPORTS_RUN", "INTEGRATIONS_MANAGE",
            "BILLING_MANAGE", "TEAM_ADMIN"
        ),
        "ADMIN", Set.of(
            "LEADS_READ", "LEADS_WRITE", "DISCOVERY_RUN", "CAMPAIGNS_WRITE",
            "APPROVALS_READ", "APPROVALS_DECIDE", "OUTBOUND_EXECUTE",
            "EMAILS_WRITE", "CALLS_WRITE", "DEALS_WRITE", "TASKS_WRITE",
            "ANALYTICS_READ", "EXPORTS_RUN", "INTEGRATIONS_MANAGE", "TEAM_ADMIN"
        ),
        "MANAGER", Set.of(
            "LEADS_READ", "LEADS_WRITE", "DISCOVERY_RUN", "CAMPAIGNS_WRITE",
            "APPROVALS_READ", "APPROVALS_DECIDE", "OUTBOUND_EXECUTE",
            "EMAILS_WRITE", "CALLS_WRITE", "DEALS_WRITE", "TASKS_WRITE",
            "ANALYTICS_READ", "EXPORTS_RUN"
        ),
        "SALES_AGENT", Set.of(
            "LEADS_READ", "LEADS_WRITE", "DISCOVERY_RUN",
            "APPROVALS_READ", "EMAILS_WRITE", "CALLS_WRITE",
            "DEALS_WRITE", "TASKS_WRITE", "ANALYTICS_READ"
        ),
        "ANALYST", Set.of(
            "LEADS_READ", "APPROVALS_READ", "ANALYTICS_READ", "EXPORTS_RUN"
        ),
        "READ_ONLY", Set.of(
            "LEADS_READ", "APPROVALS_READ", "ANALYTICS_READ"
        )
    );

    public static Set<String> permissionsForRole(String roleCode) {
        return ROLE_PERMISSIONS.getOrDefault(roleCode, Set.of("LEADS_READ"));
    }
}
