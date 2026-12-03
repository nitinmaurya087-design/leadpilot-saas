package com.leadpilot.security;

import com.leadpilot.domain.UserEntity;
import com.leadpilot.domain.WorkspaceEntity;
import com.leadpilot.domain.WorkspaceMemberEntity;
import com.leadpilot.repository.UserRepository;
import com.leadpilot.repository.WorkspaceMemberRepository;
import com.leadpilot.repository.WorkspaceRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;

    public JwtAuthenticationFilter(
        JwtService jwtService,
        UserRepository userRepository,
        WorkspaceRepository workspaceRepository,
        WorkspaceMemberRepository memberRepository
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        try {
            String authHeader = request.getHeader("Authorization");
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                String token = authHeader.substring(7);
                try {
                    Claims claims = jwtService.parseToken(token);
                    UUID userId = UUID.fromString(claims.getSubject());
                    UUID workspaceId = UUID.fromString(claims.get("workspaceId", String.class));

                    Optional<UserEntity> userOpt = userRepository.findById(userId);
                    Optional<WorkspaceMemberEntity> memberOpt =
                        memberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, userId, "ACTIVE");
                    Optional<WorkspaceEntity> wsOpt = workspaceRepository.findById(workspaceId);

                    if (userOpt.isPresent() && userOpt.get().isActive() && memberOpt.isPresent() && wsOpt.isPresent()) {
                        UserEntity user = userOpt.get();
                        String roleCode = memberOpt.get().getRoleCode();
                        Set<String> perms = PermissionMatrix.permissionsForRole(roleCode);

                        TenantContext.set(new TenantContext.AuthenticatedContext(
                            user.getId(),
                            user.getEmail(),
                            user.isSuperAdmin(),
                            wsOpt.get().getOrganizationId(),
                            wsOpt.get().getId(),
                            roleCode,
                            perms
                        ));

                        List<SimpleGrantedAuthority> authorities = perms.stream()
                            .map(SimpleGrantedAuthority::new)
                            .toList();
                        UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(user.getEmail(), null, authorities);
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                } catch (JwtException | IllegalArgumentException ex) {
                    SecurityContextHolder.clearContext();
                    TenantContext.clear();
                }
            }
            filterChain.doFilter(request, response);
        } finally {
            TenantContext.clear();
        }
    }
}
