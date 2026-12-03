package com.leadpilot.controller;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.JwtService;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.CredentialCryptoService;
import com.leadpilot.service.DtoMapper;
import com.leadpilot.service.TransactionalMailService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final UserSessionRepository sessionRepository;
    private final VerticalConfigRepository verticalConfigRepository;
    private final PipelineRepository pipelineRepository;
    private final PipelineStageRepository stageRepository;
    private final IntegrationConnectionRepository integrationRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final DtoMapper dtoMapper;
    private final AuditService auditService;
    private final TransactionalMailService transactionalMailService;
    private final boolean demoMode;
    private final String frontendUrl;

    public AuthController(
        UserRepository userRepository,
        OrganizationRepository organizationRepository,
        WorkspaceRepository workspaceRepository,
        WorkspaceMemberRepository memberRepository,
        UserSessionRepository sessionRepository,
        VerticalConfigRepository verticalConfigRepository,
        PipelineRepository pipelineRepository,
        PipelineStageRepository stageRepository,
        IntegrationConnectionRepository integrationRepository,
        PasswordResetTokenRepository resetTokenRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        DtoMapper dtoMapper,
        AuditService auditService,
        TransactionalMailService transactionalMailService,
        @Value("${leadpilot.demo-mode:true}") boolean demoMode,
        @Value("${leadpilot.frontend-url:http://localhost:5173}") String frontendUrl
    ) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.sessionRepository = sessionRepository;
        this.verticalConfigRepository = verticalConfigRepository;
        this.pipelineRepository = pipelineRepository;
        this.stageRepository = stageRepository;
        this.integrationRepository = integrationRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.dtoMapper = dtoMapper;
        this.auditService = auditService;
        this.transactionalMailService = transactionalMailService;
        this.demoMode = demoMode;
        this.frontendUrl = frontendUrl != null ? frontendUrl.trim().replaceAll("/+$", "") : "http://localhost:5173";
    }

    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {}
    public record SignupRequest(
        @NotBlank String fullName,
        @Email @NotBlank String email,
        @NotBlank @Size(min = 8, message = "Password must be at least 8 characters") String password,
        @NotBlank String organizationName,
        String industryCode
    ) {}
    public record SwitchWorkspaceRequest(UUID workspaceId) {}
    public record RefreshRequest(@NotBlank String refreshToken) {}
    public record ForgotPasswordRequest(@Email @NotBlank String email) {}
    public record ResetPasswordRequest(
        @NotBlank(message = "Reset token is required") String token,
        @NotBlank @Size(min = 8, message = "Password must be at least 8 characters") String newPassword
    ) {}
    public record UpdateProfileRequest(
        @NotBlank String fullName,
        String title,
        String city,
        String country,
        String phone,
        String companyName,
        String industry,
        String website,
        Boolean onboardingCompleted
    ) {}

    @PostMapping("/login")
    @Transactional
    public Map<String, Object> login(@Valid @RequestBody LoginRequest req) {
        UserEntity user = userRepository.findByEmailIgnoreCase(req.email().trim())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (!user.isActive() || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        List<Map<String, Object>> workspaces = buildWorkspaceSummaries(user.getId());
        if (workspaces.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No active workspace membership");
        }

        Map<String, Object> active = workspaces.getFirst();
        UUID activeWsId = UUID.fromString(String.valueOf(active.get("id")));
        String accessToken = jwtService.issueAccessToken(user.getId(), user.getEmail(), activeWsId);
        String refreshToken = persistSession(user.getId(), activeWsId);
        auditService.record(activeWsId, user.getId(), user.getEmail(), "USER_LOGIN", "SESSION", user.getId().toString());
        return buildAuthSession(user, accessToken, refreshToken, active, workspaces);
    }

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> signup(@Valid @RequestBody SignupRequest req) {
        if (userRepository.findByEmailIgnoreCase(req.email().trim()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        String industryCode = (req.industryCode() != null && !req.industryCode().isBlank()) ? req.industryCode() : "real-estate";
        String industryName = resolveIndustryName(industryCode);

        UserEntity user = new UserEntity();
        user.setEmail(req.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setFullName(req.fullName().trim());
        user.setTitle("Organization Owner");
        user.setCompanyName(req.organizationName().trim());
        user.setIndustry(industryName);
        user.setOnboardingCompleted(false);
        user.setAvatarInitials(computeInitials(req.fullName()));
        user.setEmailVerified(true);
        user = userRepository.save(user);

        String slugBase = req.organizationName().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (slugBase.isBlank()) slugBase = "org";
        String uniqueSlug = slugBase + "-" + UUID.randomUUID().toString().substring(0, 6);

        OrganizationEntity org = new OrganizationEntity();
        org.setName(req.organizationName().trim());
        org.setSlug(uniqueSlug);
        org.setDemo(demoMode);
        org = organizationRepository.save(org);

        WorkspaceEntity ws = new WorkspaceEntity();
        ws.setOrganizationId(org.getId());
        ws.setName(req.organizationName().trim() + " Workspace");
        ws.setSlug("primary-" + uniqueSlug);
        ws.setIndustryCode(industryCode);
        ws.setIndustryName(industryName);
        ws.setPlanCode("FREE_DEMO");
        ws.setDemo(demoMode);
        ws = workspaceRepository.save(ws);

        WorkspaceMemberEntity member = new WorkspaceMemberEntity();
        member.setWorkspaceId(ws.getId());
        member.setUserId(user.getId());
        member.setRoleCode("ORG_OWNER");
        member.setStatus("ACTIVE");
        memberRepository.save(member);

        seedWorkspaceDefaults(ws);

        List<Map<String, Object>> workspaces = buildWorkspaceSummaries(user.getId());
        Map<String, Object> active = workspaces.getFirst();
        String accessToken = jwtService.issueAccessToken(user.getId(), user.getEmail(), ws.getId());
        String refreshToken = persistSession(user.getId(), ws.getId());
        auditService.record(ws.getId(), user.getId(), user.getEmail(), "ORG_SIGNUP", "ORGANIZATION", org.getId().toString());
        return buildAuthSession(user, accessToken, refreshToken, active, workspaces);
    }

    @PostMapping("/refresh")
    @Transactional
    public Map<String, Object> refresh(@Valid @RequestBody RefreshRequest req) {
        String hash = sha256(req.refreshToken().trim());
        UserSessionEntity session = sessionRepository.findByRefreshTokenHashAndRevokedFalse(hash)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or revoked refresh token"));

        if (Instant.now().isAfter(session.getExpiresAt())) {
            session.setRevoked(true);
            sessionRepository.save(session);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token expired");
        }

        UserEntity user = userRepository.findById(session.getUserId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        List<Map<String, Object>> workspaces = buildWorkspaceSummaries(user.getId());
        Map<String, Object> active = workspaces.stream()
            .filter(w -> session.getActiveWorkspaceId() != null && session.getActiveWorkspaceId().toString().equals(w.get("id")))
            .findFirst()
            .orElse(workspaces.getFirst());
        UUID activeWsId = UUID.fromString(String.valueOf(active.get("id")));

        session.setRevoked(true);
        sessionRepository.save(session);

        String newAccess = jwtService.issueAccessToken(user.getId(), user.getEmail(), activeWsId);
        String newRefresh = persistSession(user.getId(), activeWsId);
        return buildAuthSession(user, newAccess, newRefresh, active, workspaces);
    }

    @PostMapping("/logout")
    @Transactional
    public Map<String, Object> logout() {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (ctx != null) {
            List<UserSessionEntity> activeSessions = sessionRepository.findByUserIdAndRevokedFalse(ctx.userId());
            for (UserSessionEntity s : activeSessions) {
                s.setRevoked(true);
                sessionRepository.save(s);
            }
            auditService.record(ctx, "USER_LOGOUT", "SESSION", ctx.userId().toString());
        }
        return Map.of("revoked", true);
    }

    @PostMapping("/forgot-password")
    @Transactional
    public Map<String, Object> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req, HttpServletRequest httpReq) {
        if (!transactionalMailService.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, transactionalMailService.missingConfigurationMessage());
        }

        Optional<UserEntity> userOpt = userRepository.findByEmailIgnoreCase(req.email().trim());
        if (userOpt.isPresent() && userOpt.get().isActive()) {
            UserEntity user = userOpt.get();
            Instant now = Instant.now();
            List<PasswordResetTokenEntity> activeTokens = resetTokenRepository.findByUserIdAndUsedAtIsNull(user.getId());
            for (PasswordResetTokenEntity existing : activeTokens) {
                existing.setUsedAt(now);
                resetTokenRepository.save(existing);
            }

            String rawToken = CredentialCryptoService.generateRandomToken(32);
            PasswordResetTokenEntity resetEntity = new PasswordResetTokenEntity();
            resetEntity.setUserId(user.getId());
            resetEntity.setTokenHash(sha256(rawToken));
            resetEntity.setExpiresAt(now.plus(20, ChronoUnit.MINUTES));
            resetEntity.setRequestedIp(httpReq.getRemoteAddr());
            resetTokenRepository.save(resetEntity);

            String resetUrl = frontendUrl + "/reset-password?token=" + rawToken;
            try {
                transactionalMailService.sendPasswordResetEmail(user.getEmail(), user.getFullName(), resetUrl);
            } catch (Exception ex) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to deliver password reset email: " + ex.getMessage());
            }

            List<WorkspaceMemberEntity> memberships = memberRepository.findByUserIdAndStatus(user.getId(), "ACTIVE");
            if (!memberships.isEmpty()) {
                auditService.record(memberships.getFirst().getWorkspaceId(), user.getId(), user.getEmail(), "PASSWORD_RESET_REQUESTED", "USER", user.getId().toString());
            }
        }

        return Map.of(
            "accepted", true,
            "simulated", false,
            "message", "If an account exists for that email address, password reset instructions have been sent."
        );
    }

    @PostMapping("/reset-password")
    @Transactional
    public Map<String, Object> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        validateStrongPassword(req.newPassword());
        PasswordResetTokenEntity tokenEntity = resetTokenRepository
            .findByTokenHashAndUsedAtIsNull(sha256(req.token().trim()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password reset link is invalid or has already been used."));

        if (Instant.now().isAfter(tokenEntity.getExpiresAt())) {
            tokenEntity.setUsedAt(Instant.now());
            resetTokenRepository.save(tokenEntity);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password reset link has expired. Request a new one.");
        }

        UserEntity user = userRepository.findById(tokenEntity.getUserId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account unavailable for password reset."));
        if (!user.isActive()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account is deactivated.");
        }

        Instant now = Instant.now();
        tokenEntity.setUsedAt(now);
        resetTokenRepository.save(tokenEntity);

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);

        for (UserSessionEntity session : sessionRepository.findByUserIdAndRevokedFalse(user.getId())) {
            session.setRevoked(true);
            sessionRepository.save(session);
        }

        List<WorkspaceMemberEntity> memberships = memberRepository.findByUserIdAndStatus(user.getId(), "ACTIVE");
        if (!memberships.isEmpty()) {
            auditService.record(memberships.getFirst().getWorkspaceId(), user.getId(), user.getEmail(), "PASSWORD_RESET_COMPLETED", "USER", user.getId().toString());
        }

        return Map.of(
            "reset", true,
            "message", "Password updated cleanly. All previous sessions have been signed out; please log in."
        );
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (ctx == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated");
        }
        UserEntity user = userRepository.findById(ctx.userId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        List<Map<String, Object>> workspaces = buildWorkspaceSummaries(user.getId());
        Map<String, Object> active = workspaces.stream()
            .filter(w -> ctx.workspaceId().toString().equals(w.get("id")))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Active workspace unavailable"));

        return buildAuthSession(user, "", "", active, workspaces);
    }

    @PatchMapping("/profile")
    @Transactional
    public Map<String, Object> updateProfile(@Valid @RequestBody UpdateProfileRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (ctx == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated");
        }
        UserEntity user = userRepository.findById(ctx.userId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        user.setFullName(req.fullName().trim());
        user.setAvatarInitials(computeInitials(req.fullName()));
        if (req.title() != null) {
            user.setTitle(req.title().isBlank() ? "Member" : req.title().trim());
        }
        if (req.city() != null) {
            user.setCity(req.city().isBlank() ? null : req.city().trim());
        }
        if (req.country() != null) {
            user.setCountry(req.country().isBlank() ? null : req.country().trim());
        }
        if (req.phone() != null) {
            user.setPhone(req.phone().isBlank() ? null : req.phone().trim());
        }
        if (req.companyName() != null) {
            user.setCompanyName(req.companyName().isBlank() ? null : req.companyName().trim());
        }
        if (req.industry() != null) {
            user.setIndustry(req.industry().isBlank() ? null : req.industry().trim());
        }
        if (req.website() != null) {
            user.setWebsite(req.website().isBlank() ? null : req.website().trim());
        }
        if (Boolean.TRUE.equals(req.onboardingCompleted())) {
            user.setOnboardingCompleted(true);
        } else if (user.getCity() != null && !user.getCity().isBlank()
            && user.getCountry() != null && !user.getCountry().isBlank()) {
            user.setOnboardingCompleted(true);
        }
        user = userRepository.save(user);
        auditService.record(ctx, "PROFILE_UPDATED", "USER", user.getId().toString());
        return dtoMapper.toUserMap(user);
    }

    @PostMapping("/switch-workspace")
    @Transactional
    public Map<String, Object> switchWorkspace(@RequestBody SwitchWorkspaceRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (ctx == null || req.workspaceId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "workspaceId is required");
        }
        WorkspaceMemberEntity member = memberRepository
            .findByWorkspaceIdAndUserIdAndStatus(req.workspaceId(), ctx.userId(), "ACTIVE")
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a member of requested workspace"));

        UserEntity user = userRepository.findById(ctx.userId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        List<Map<String, Object>> workspaces = buildWorkspaceSummaries(user.getId());
        Map<String, Object> active = workspaces.stream()
            .filter(w -> member.getWorkspaceId().toString().equals(w.get("id")))
            .findFirst()
            .orElseThrow();

        String newToken = jwtService.issueAccessToken(ctx.userId(), ctx.email(), member.getWorkspaceId());
        String newRefresh = persistSession(user.getId(), member.getWorkspaceId());
        auditService.record(member.getWorkspaceId(), ctx.userId(), ctx.email(), "WORKSPACE_SWITCHED", "WORKSPACE", member.getWorkspaceId().toString());
        return buildAuthSession(user, newToken, newRefresh, active, workspaces);
    }

    private String persistSession(UUID userId, UUID workspaceId) {
        String rawRefresh = "refresh-" + UUID.randomUUID();
        UserSessionEntity s = new UserSessionEntity();
        s.setUserId(userId);
        s.setActiveWorkspaceId(workspaceId);
        s.setRefreshTokenHash(sha256(rawRefresh));
        s.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));
        sessionRepository.save(s);
        return rawRefresh;
    }

    private List<Map<String, Object>> buildWorkspaceSummaries(UUID userId) {
        List<WorkspaceMemberEntity> memberships = memberRepository.findByUserIdAndStatus(userId, "ACTIVE");
        List<Map<String, Object>> result = new ArrayList<>();
        for (WorkspaceMemberEntity m : memberships) {
            workspaceRepository.findById(m.getWorkspaceId()).ifPresent(ws -> {
                String orgName = organizationRepository.findById(ws.getOrganizationId())
                    .map(OrganizationEntity::getName)
                    .orElse("LeadPilot Organization");
                result.add(dtoMapper.toWorkspaceMap(ws, orgName, m.getRoleCode()));
            });
        }
        return result;
    }

    private Map<String, Object> buildAuthSession(
        UserEntity user,
        String accessToken,
        String refreshToken,
        Map<String, Object> activeWorkspace,
        List<Map<String, Object>> workspaces
    ) {
        Map<String, Object> session = new LinkedHashMap<>();
        session.put("accessToken", accessToken);
        session.put("refreshToken", refreshToken);
        session.put("expiresInSeconds", 28800);
        session.put("demoMode", demoMode);
        session.put("user", dtoMapper.toUserMap(user));
        session.put("activeWorkspace", activeWorkspace);
        session.put("workspaces", workspaces);
        return session;
    }

    private void seedWorkspaceDefaults(WorkspaceEntity ws) {
        PipelineEntity pipe = new PipelineEntity();
        pipe.setWorkspaceId(ws.getId());
        pipe.setName("real-estate".equals(ws.getIndustryCode()) ? "Property Client Acquisition Pipeline" : "Advisory Client Pipeline");
        pipe.setVerticalType(ws.getIndustryCode());
        pipe = pipelineRepository.save(pipe);

        List<String> stageNames = List.of("New Inquiry", "Qualified", "Meeting Booked", "Proposal / Offer", "Closed Won");
        for (int i = 0; i < stageNames.size(); i++) {
            PipelineStageEntity st = new PipelineStageEntity();
            st.setPipelineId(pipe.getId());
            st.setName(stageNames.get(i));
            st.setPosition(i + 1);
            st.setColor("#FFFFFF");
            stageRepository.save(st);
        }

        VerticalConfigEntity vc = new VerticalConfigEntity();
        vc.setWorkspaceId(ws.getId());
        vc.setIndustryCode(ws.getIndustryCode());
        List<String> cats = "real-estate".equals(ws.getIndustryCode())
            ? List.of("BUYER", "SELLER", "INVESTOR", "PROPERTY_OWNER", "TENANT", "COMMERCIAL_BUYER")
            : List.of("GENERAL_B2B", "BROKER_PARTNER", "REFERRAL_PARTNER");
        vc.setLeadCategoriesJson(cats);
        vc.setConsentPolicyJson(Map.of("requireHumanApproval", true, "respectUnsubscribeImmediately", true));
        vc.setConfigJson(Map.of(
            "industryCode", ws.getIndustryCode(),
            "industryName", ws.getIndustryName(),
            "leadCategories", cats,
            "humanApprovalMandatory", true,
            "defaultTimezone", ws.getTimezone(),
            "defaultCurrency", ws.getCurrency()
        ));
        verticalConfigRepository.save(vc);

        List<String[]> integrations = List.of(
            new String[]{"ollama_local", "Ollama LLM Runtime", "AI", "CONNECTED", "Local Ollama inference configured cleanly (no external paid keys required)."},
            new String[]{"smtp_email", "Custom SMTP Relay", "EMAIL", "DISCONNECTED", "Configure SMTP host, username, and password in Integrations to enable live sending."},
            new String[]{"gmail_oauth", "Gmail API (OAuth)", "EMAIL", "DISCONNECTED", "Requires user OAuth client credentials to enable."},
            new String[]{"whatsapp_cloud", "WhatsApp Cloud API", "WHATSAPP", "DISCONNECTED", "Configure Meta Phone Number ID & Access Token to enable live WhatsApp dispatch."},
            new String[]{"twilio", "Twilio Voice & SMS", "CALL", "DISCONNECTED", "Configure Twilio Account SID & Auth Token to enable telephony."}
        );
        for (String[] row : integrations) {
            IntegrationConnectionEntity ic = new IntegrationConnectionEntity();
            ic.setWorkspaceId(ws.getId());
            ic.setProviderCode(row[0]);
            ic.setDisplayName(row[1]);
            ic.setCategory(row[2]);
            ic.setStatus(row[3]);
            ic.setExternalLive(false);
            ic.setHealthMessage(row[4]);
            integrationRepository.save(ic);
        }
    }

    private String resolveIndustryName(String code) {
        return switch (code) {
            case "b2b-consulting" -> "Consulting & Professional Services";
            case "marketing-agency" -> "Marketing Agencies";
            case "healthcare" -> "Healthcare Services";
            case "home-services" -> "Home Services";
            default -> "Real Estate";
        };
    }

    private String computeInitials(String fullName) {
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 0 || parts[0].isEmpty()) return "LP";
        if (parts.length == 1) return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        return (parts[0].substring(0, 1) + parts[parts.length - 1].substring(0, 1)).toUpperCase();
    }

    private void validateStrongPassword(String password) {
        boolean hasLetter = password.chars().anyMatch(Character::isLetter);
        boolean hasDigit = password.chars().anyMatch(Character::isDigit);
        if (password.length() < 8 || !hasLetter || !hasDigit) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Password must be at least 8 characters and include at least one letter and one number."
            );
        }
    }

    private String sha256(String input) {
        return CredentialCryptoService.sha256Hex(input);
    }
}
