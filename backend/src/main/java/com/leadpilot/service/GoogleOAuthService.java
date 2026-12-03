package com.leadpilot.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.leadpilot.domain.IntegrationConnectionEntity;
import com.leadpilot.domain.OAuthStateEntity;
import com.leadpilot.domain.WorkspaceProviderConfigEntity;
import com.leadpilot.repository.IntegrationConnectionRepository;
import com.leadpilot.repository.OAuthStateRepository;
import com.leadpilot.repository.WorkspaceProviderConfigRepository;
import com.leadpilot.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class GoogleOAuthService {
    public static final String PROVIDER_CODE = "gmail_oauth";
    private static final String DEFAULT_SCOPES = "https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/userinfo.email";

    private final OAuthStateRepository stateRepository;
    private final WorkspaceProviderConfigRepository configRepository;
    private final IntegrationConnectionRepository integrationRepository;
    private final CredentialCryptoService cryptoService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;
    private final String scopes;
    private final String frontendUrl;
    private final String authEndpoint;
    private final String tokenEndpoint;
    private final String userInfoEndpoint;
    private final String revokeEndpoint;

    @Autowired
    public GoogleOAuthService(
        OAuthStateRepository stateRepository,
        WorkspaceProviderConfigRepository configRepository,
        IntegrationConnectionRepository integrationRepository,
        CredentialCryptoService cryptoService,
        AuditService auditService,
        ObjectMapper objectMapper,
        @Value("${leadpilot.providers.google-client-id:}") String clientId,
        @Value("${leadpilot.providers.google-client-secret:}") String clientSecret,
        @Value("${leadpilot.providers.google-redirect-uri:}") String redirectUri,
        @Value("${leadpilot.providers.google-oauth-scopes:" + DEFAULT_SCOPES + "}") String scopes,
        @Value("${leadpilot.frontend-url:http://localhost:5173}") String frontendUrl,
        @Value("${leadpilot.providers.google-auth-endpoint:https://accounts.google.com/o/oauth2/v2/auth}") String authEndpoint,
        @Value("${leadpilot.providers.google-token-endpoint:https://oauth2.googleapis.com/token}") String tokenEndpoint,
        @Value("${leadpilot.providers.google-userinfo-endpoint:https://www.googleapis.com/oauth2/v2/userinfo}") String userInfoEndpoint,
        @Value("${leadpilot.providers.google-revoke-endpoint:https://oauth2.googleapis.com/revoke}") String revokeEndpoint
    ) {
        this.stateRepository = stateRepository;
        this.configRepository = configRepository;
        this.integrationRepository = integrationRepository;
        this.cryptoService = cryptoService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
        this.clientId = safe(clientId);
        this.clientSecret = safe(clientSecret);
        this.redirectUri = safe(redirectUri);
        this.scopes = safe(scopes).isBlank() ? DEFAULT_SCOPES : safe(scopes);
        this.frontendUrl = safe(frontendUrl).replaceAll("/+$", "");
        this.authEndpoint = safe(authEndpoint);
        this.tokenEndpoint = safe(tokenEndpoint);
        this.userInfoEndpoint = safe(userInfoEndpoint);
        this.revokeEndpoint = safe(revokeEndpoint);
    }

    public boolean isOAuthClientConfigured() {
        return !clientId.isBlank() && !clientSecret.isBlank() && !redirectUri.isBlank();
    }

    public List<String> missingOAuthEnvVars() {
        List<String> missing = new ArrayList<>();
        if (clientId.isBlank()) missing.add("GOOGLE_CLIENT_ID");
        if (clientSecret.isBlank()) missing.add("GOOGLE_CLIENT_SECRET");
        if (redirectUri.isBlank()) missing.add("GOOGLE_REDIRECT_URI");
        return missing;
    }

    public String getConfiguredRedirectUri() {
        return redirectUri;
    }

    public List<String> getScopeList() {
        return Arrays.stream(scopes.split("\\s+"))
            .map(String::trim)
            .filter(s -> !s.isBlank())
            .toList();
    }

    @Transactional
    public Map<String, Object> createAuthorizationPayload(TenantContext.AuthenticatedContext ctx) {
        if (!ctx.hasPermission("INTEGRATIONS_MANAGE")) {
            throw new SecurityException("INTEGRATIONS_MANAGE permission required");
        }
        if (!isOAuthClientConfigured()) {
            return Map.of(
                "configured", false,
                "redirectUri", redirectUri,
                "scopes", getScopeList(),
                "missingEnvVars", missingOAuthEnvVars(),
                "message", "Google OAuth client credentials are not configured on the server (" + String.join(", ", missingOAuthEnvVars()) + ")."
            );
        }

        String rawState = CredentialCryptoService.generateRandomToken(32);
        OAuthStateEntity stateEntity = new OAuthStateEntity();
        stateEntity.setStateHash(CredentialCryptoService.sha256Hex(rawState));
        stateEntity.setWorkspaceId(ctx.workspaceId());
        stateEntity.setUserId(ctx.userId());
        stateEntity.setProviderCode(PROVIDER_CODE);
        stateEntity.setExpiresAt(Instant.now().plusSeconds(600));
        stateRepository.save(stateEntity);

        String authUrl = authEndpoint
            + "?client_id=" + urlEnc(clientId)
            + "&redirect_uri=" + urlEnc(redirectUri)
            + "&response_type=code"
            + "&scope=" + urlEnc(String.join(" ", getScopeList()))
            + "&access_type=offline"
            + "&include_granted_scopes=true"
            + "&prompt=consent"
            + "&state=" + urlEnc(rawState);

        auditService.record(ctx, "GMAIL_OAUTH_STARTED", "INTEGRATION", PROVIDER_CODE);
        return Map.of(
            "configured", true,
            "authorizationUrl", authUrl,
            "redirectUri", redirectUri,
            "scopes", getScopeList(),
            "missingEnvVars", List.of()
        );
    }

    @Transactional
    public String handleOAuthCallback(String code, String state, String oauthError) {
        if (state == null || state.isBlank()) {
            return buildFrontendRedirect("error", "Missing OAuth CSRF state parameter.", null);
        }
        OAuthStateEntity stateEntity = stateRepository
            .findByStateHashAndUsedAtIsNull(CredentialCryptoService.sha256Hex(state.trim()))
            .orElse(null);

        if (stateEntity == null || Instant.now().isAfter(stateEntity.getExpiresAt())) {
            return buildFrontendRedirect("error", "Google OAuth state expired or invalid. Please retry Connect Gmail.", null);
        }

        // Mark single-use immediately to prevent replay
        stateEntity.setUsedAt(Instant.now());
        stateRepository.save(stateEntity);

        if (oauthError != null && !oauthError.isBlank()) {
            auditService.record(stateEntity.getWorkspaceId(), stateEntity.getUserId(), "oauth-callback", "GMAIL_OAUTH_DENIED", "INTEGRATION", PROVIDER_CODE);
            return buildFrontendRedirect("error", "Google authorization declined (" + oauthError + ").", null);
        }
        if (code == null || code.isBlank()) {
            return buildFrontendRedirect("error", "Missing Google authorization code.", null);
        }
        if (!isOAuthClientConfigured()) {
            return buildFrontendRedirect("error", "Server Google OAuth credentials are not configured.", null);
        }

        try {
            String form = "code=" + urlEnc(code.trim())
                + "&client_id=" + urlEnc(clientId)
                + "&client_secret=" + urlEnc(clientSecret)
                + "&redirect_uri=" + urlEnc(redirectUri)
                + "&grant_type=authorization_code";

            HttpRequest tokenReq = HttpRequest.newBuilder()
                .uri(URI.create(tokenEndpoint))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .timeout(Duration.ofSeconds(15))
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
            HttpResponse<String> tokenResp = httpClient.send(tokenReq, HttpResponse.BodyHandlers.ofString());
            if (tokenResp.statusCode() < 200 || tokenResp.statusCode() >= 300) {
                return buildFrontendRedirect("error", "Google token exchange failed (HTTP " + tokenResp.statusCode() + ").", null);
            }

            JsonNode tokenJson = objectMapper.readTree(tokenResp.body());
            String accessToken = tokenJson.path("access_token").asText("");
            if (accessToken.isBlank()) {
                return buildFrontendRedirect("error", "Google OAuth did not return an access token.", null);
            }
            String refreshToken = tokenJson.path("refresh_token").asText("");
            long expiresIn = tokenJson.path("expires_in").asLong(3600L);
            String grantedScope = tokenJson.path("scope").asText(String.join(" ", getScopeList()));
            String tokenType = tokenJson.path("token_type").asText("Bearer");

            WorkspaceProviderConfigEntity entity = configRepository
                .findByWorkspaceIdAndProviderCode(stateEntity.getWorkspaceId(), PROVIDER_CODE)
                .orElseGet(() -> {
                    WorkspaceProviderConfigEntity e = new WorkspaceProviderConfigEntity();
                    e.setWorkspaceId(stateEntity.getWorkspaceId());
                    e.setProviderCode(PROVIDER_CODE);
                    e.setCategory("EMAIL");
                    return e;
                });

            Map<String, String> existingCreds = (entity.getEncryptedConfig() != null && !entity.getEncryptedConfig().isBlank())
                ? cryptoService.decryptMap(entity.getEncryptedConfig())
                : Map.of();
            if (refreshToken.isBlank()) {
                refreshToken = existingCreds.getOrDefault("refreshToken", "");
            }

            String connectedEmail = fetchConnectedEmail(accessToken);
            if (connectedEmail.isBlank() && entity.getSenderIdentity() != null) {
                connectedEmail = entity.getSenderIdentity();
            }

            Map<String, String> vault = new LinkedHashMap<>();
            vault.put("accessToken", accessToken);
            if (!refreshToken.isBlank()) {
                vault.put("refreshToken", refreshToken);
            }
            vault.put("tokenType", tokenType);
            vault.put("scope", grantedScope);
            vault.put("expiresAtEpochSec", String.valueOf(Instant.now().getEpochSecond() + Math.max(60L, expiresIn)));
            if (!connectedEmail.isBlank()) {
                vault.put("connectedEmail", connectedEmail);
                vault.put("senderEmail", connectedEmail);
            }

            entity.setEncryptedConfig(cryptoService.encryptMap(vault));
            entity.setEnabled(true);
            entity.setSenderIdentity(connectedEmail.isBlank() ? null : connectedEmail);
            entity.setLastTestStatus("CONNECTED");
            entity.setLastTestMessage(connectedEmail.isBlank()
                ? "Google OAuth connected cleanly."
                : "Connected Google account: " + connectedEmail);
            entity.setLastTestedAt(Instant.now());
            entity.setUpdatedAt(Instant.now());
            configRepository.save(entity);

            syncLegacyConnectionRow(stateEntity.getWorkspaceId(), true, "CONNECTED",
                entity.getLastTestMessage());
            auditService.record(stateEntity.getWorkspaceId(), stateEntity.getUserId(),
                connectedEmail.isBlank() ? "oauth-user" : connectedEmail, "GMAIL_OAUTH_CONNECTED", "INTEGRATION", PROVIDER_CODE);

            return buildFrontendRedirect("connected", "Gmail connected cleanly.", connectedEmail);
        } catch (Exception ex) {
            return buildFrontendRedirect("error", "Google OAuth callback error: " + ex.getMessage(), null);
        }
    }

    @Transactional
    public Map<String, String> resolveUsableCredentials(UUID workspaceId, boolean forceRefresh) {
        Optional<WorkspaceProviderConfigEntity> opt = configRepository.findByWorkspaceIdAndProviderCode(workspaceId, PROVIDER_CODE);
        if (opt.isEmpty() || !opt.get().isEnabled()) {
            return Map.of();
        }
        WorkspaceProviderConfigEntity entity = opt.get();
        Map<String, String> creds = new LinkedHashMap<>(cryptoService.decryptMap(entity.getEncryptedConfig()));
        String accessToken = creds.getOrDefault("accessToken", "");
        String refreshToken = creds.getOrDefault("refreshToken", "");
        long expiresAt = parseLongOrZero(creds.get("expiresAtEpochSec"));
        boolean expired = expiresAt > 0 && Instant.now().getEpochSecond() >= (expiresAt - 60);

        if ((forceRefresh || expired || accessToken.isBlank()) && !refreshToken.isBlank()) {
            return refreshAccessToken(entity, creds, refreshToken);
        }
        return creds;
    }

    @Transactional
    public Map<String, String> refreshAccessToken(
        WorkspaceProviderConfigEntity entity,
        Map<String, String> currentCreds,
        String refreshToken
    ) {
        if (clientId.isBlank() || clientSecret.isBlank()) {
            throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED,
                "Cannot refresh expired Gmail token: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing on server.");
        }
        try {
            String form = "client_id=" + urlEnc(clientId)
                + "&client_secret=" + urlEnc(clientSecret)
                + "&refresh_token=" + urlEnc(refreshToken)
                + "&grant_type=refresh_token";
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(tokenEndpoint))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .timeout(Duration.ofSeconds(12))
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                entity.setLastTestStatus("FAILED");
                entity.setLastTestMessage("Gmail authorization expired or revoked (HTTP " + resp.statusCode() + "). Reconnect Google account.");
                entity.setLastTestedAt(Instant.now());
                entity.setUpdatedAt(Instant.now());
                configRepository.save(entity);
                syncLegacyConnectionRow(entity.getWorkspaceId(), false, "FAILED", entity.getLastTestMessage());
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, entity.getLastTestMessage());
            }

            JsonNode json = objectMapper.readTree(resp.body());
            String newAccess = json.path("access_token").asText("");
            if (newAccess.isBlank()) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google refresh response missing access_token.");
            }
            long expiresIn = json.path("expires_in").asLong(3600L);
            currentCreds.put("accessToken", newAccess);
            currentCreds.put("expiresAtEpochSec", String.valueOf(Instant.now().getEpochSecond() + Math.max(60L, expiresIn)));
            String nextRefresh = json.path("refresh_token").asText("");
            if (!nextRefresh.isBlank()) {
                currentCreds.put("refreshToken", nextRefresh);
            }
            entity.setEncryptedConfig(cryptoService.encryptMap(currentCreds));
            entity.setLastTestStatus("CONNECTED");
            entity.setLastTestedAt(Instant.now());
            entity.setUpdatedAt(Instant.now());
            configRepository.save(entity);
            return currentCreds;
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Gmail token refresh error: " + ex.getMessage());
        }
    }

    @Transactional
    public Map<String, Object> disconnect(TenantContext.AuthenticatedContext ctx) {
        if (!ctx.hasPermission("INTEGRATIONS_MANAGE")) {
            throw new SecurityException("INTEGRATIONS_MANAGE permission required");
        }
        Optional<WorkspaceProviderConfigEntity> opt = configRepository.findByWorkspaceIdAndProviderCode(ctx.workspaceId(), PROVIDER_CODE);
        if (opt.isPresent()) {
            WorkspaceProviderConfigEntity entity = opt.get();
            if (entity.getEncryptedConfig() != null && !entity.getEncryptedConfig().isBlank()) {
                Map<String, String> creds = cryptoService.decryptMap(entity.getEncryptedConfig());
                String tokenToRevoke = !creds.getOrDefault("refreshToken", "").isBlank()
                    ? creds.get("refreshToken")
                    : creds.getOrDefault("accessToken", "");
                if (!tokenToRevoke.isBlank()) {
                    tryRevoke(tokenToRevoke);
                }
            }
            entity.setEnabled(false);
            entity.setSenderIdentity(null);
            entity.setEncryptedConfig(cryptoService.encryptMap(Map.of()));
            entity.setLastTestStatus("DISCONNECTED");
            entity.setLastTestMessage("Gmail OAuth disconnected by workspace admin.");
            entity.setLastTestedAt(Instant.now());
            entity.setUpdatedAt(Instant.now());
            configRepository.save(entity);
        }
        syncLegacyConnectionRow(ctx.workspaceId(), false, "DISCONNECTED", "Disconnected by workspace admin.");
        auditService.record(ctx, "GMAIL_OAUTH_DISCONNECTED", "INTEGRATION", PROVIDER_CODE);
        return Map.of("disconnected", true, "providerCode", PROVIDER_CODE, "status", "NOT_CONFIGURED");
    }

    public String fetchConnectedEmail(String accessToken) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(userInfoEndpoint))
                .header("Authorization", "Bearer " + accessToken)
                .timeout(Duration.ofSeconds(8))
                .GET()
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(resp.body());
                return node.path("email").asText("").trim();
            }
        } catch (Exception ignored) {
            // Optional email lookup when scope excludes userinfo
        }
        return "";
    }

    private void tryRevoke(String token) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(revokeEndpoint))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .timeout(Duration.ofSeconds(6))
                .POST(HttpRequest.BodyPublishers.ofString("token=" + urlEnc(token)))
                .build();
            httpClient.send(req, HttpResponse.BodyHandlers.discarding());
        } catch (Exception ignored) {
            // Best-effort upstream revocation
        }
    }

    private void syncLegacyConnectionRow(UUID workspaceId, boolean externalLive, String status, String message) {
        integrationRepository.findByWorkspaceIdOrderByDisplayNameAsc(workspaceId).stream()
            .filter(i -> PROVIDER_CODE.equalsIgnoreCase(i.getProviderCode()))
            .findFirst()
            .ifPresent(conn -> {
                conn.setExternalLive(externalLive);
                conn.setStatus(status);
                conn.setHealthMessage(message);
                conn.setLastSyncAt(Instant.now());
                integrationRepository.save(conn);
            });
    }

    private String buildFrontendRedirect(String status, String message, String email) {
        StringBuilder url = new StringBuilder(frontendUrl)
            .append("/app/integrations?provider=gmail_oauth&status=")
            .append(urlEnc(status))
            .append("&message=")
            .append(urlEnc(message));
        if (email != null && !email.isBlank()) {
            url.append("&email=").append(urlEnc(email));
        }
        return url.toString();
    }

    private long parseLongOrZero(String s) {
        if (s == null || s.isBlank()) return 0L;
        try {
            return Long.parseLong(s.trim());
        } catch (NumberFormatException e) {
            return 0L;
        }
    }

    private String safe(String s) {
        return s == null ? "" : s.trim();
    }

    private String urlEnc(String s) {
        return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8);
    }
}
