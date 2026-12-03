package com.leadpilot.security;

import java.util.Set;
import java.util.UUID;

public final class TenantContext {
    private static final ThreadLocal<AuthenticatedContext> CURRENT = new ThreadLocal<>();

    private TenantContext() {}

    public record AuthenticatedContext(
        UUID userId,
        String email,
        boolean superAdmin,
        UUID organizationId,
        UUID workspaceId,
        String roleCode,
        Set<String> permissions
    ) {
        public boolean hasPermission(String permission) {
            return superAdmin || permissions.contains(permission);
        }
    }

    public static void set(AuthenticatedContext context) {
        CURRENT.set(context);
    }

    public static AuthenticatedContext get() {
        return CURRENT.get();
    }

    public static UUID requireWorkspaceId() {
        AuthenticatedContext ctx = CURRENT.get();
        if (ctx == null || ctx.workspaceId() == null) {
            throw new SecurityException("Missing authenticated workspace context");
        }
        return ctx.workspaceId();
    }

    public static void clear() {
        CURRENT.remove();
    }
}
