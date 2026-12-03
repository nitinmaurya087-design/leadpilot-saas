package com.leadpilot.controller;

import com.leadpilot.adapter.OutboundChannelAdapters;
import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import com.leadpilot.service.CredentialCryptoService;
import com.leadpilot.service.GoogleOAuthService;
import com.leadpilot.service.OllamaAiService;
import com.leadpilot.service.RealChannelTransports;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class OperationalController {
    private final LeadRepository leadRepository;
    private final PropertyRepository propertyRepository;
    private final DealRepository dealRepository;
    private final CampaignRepository campaignRepository;
    private final OutreachTemplateRepository templateRepository;
    private final NotificationPreferenceRepository prefRepository;
    private final IntegrationConnectionRepository integrationRepository;
    private final WorkspaceProviderConfigRepository providerConfigRepository;
    private final CredentialCryptoService cryptoService;
    private final RealChannelTransports realChannelTransports;
    private final GoogleOAuthService googleOAuthService;
    private final OllamaAiService ollamaAiService;
    private final OutboundChannelAdapters.ProviderRegistry providerRegistry;
    private final AuditService auditService;

    public OperationalController(
        LeadRepository leadRepository,
        PropertyRepository propertyRepository,
        DealRepository dealRepository,
        CampaignRepository campaignRepository,
        OutreachTemplateRepository templateRepository,
        NotificationPreferenceRepository prefRepository,
        IntegrationConnectionRepository integrationRepository,
        WorkspaceProviderConfigRepository providerConfigRepository,
        CredentialCryptoService cryptoService,
        RealChannelTransports realChannelTransports,
        GoogleOAuthService googleOAuthService,
        OllamaAiService ollamaAiService,
        OutboundChannelAdapters.ProviderRegistry providerRegistry,
        AuditService auditService
    ) {
        this.leadRepository = leadRepository;
        this.propertyRepository = propertyRepository;
        this.dealRepository = dealRepository;
        this.campaignRepository = campaignRepository;
        this.templateRepository = templateRepository;
        this.prefRepository = prefRepository;
        this.integrationRepository = integrationRepository;
        this.providerConfigRepository = providerConfigRepository;
        this.cryptoService = cryptoService;
        this.realChannelTransports = realChannelTransports;
        this.googleOAuthService = googleOAuthService;
        this.ollamaAiService = ollamaAiService;
        this.providerRegistry = providerRegistry;
        this.auditService = auditService;
    }

    public record CreateTemplateRequest(@NotBlank String name, String channel, String leadCategory, String subjectTemplate, @NotBlank String bodyTemplate) {}

    @GetMapping("/search")
    public Map<String, Object> globalSearch(@RequestParam(defaultValue = "") String q) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        String query = q.trim().toLowerCase();
        if (query.isEmpty()) {
            return Map.of("leads", List.of(), "properties", List.of(), "deals", List.of(), "campaigns", List.of());
        }

        List<Map<String, Object>> leads = leadRepository.findByWorkspaceIdAndDeletedAtIsNullOrderByUpdatedAtDesc(workspaceId)
            .stream()
            .filter(l -> l.getFullName().toLowerCase().contains(query)
                || (l.getEmail() != null && l.getEmail().toLowerCase().contains(query))
                || (l.getPhone() != null && l.getPhone().toLowerCase().contains(query)))
            .limit(8)
            .map(l -> Map.<String, Object>of(
                "id", l.getId().toString(),
                "fullName", l.getFullName(),
                "category", l.getCategory(),
                "subtitle", l.getEmail() != null ? l.getEmail() : (l.getPhone() != null ? l.getPhone() : l.getStage())
            )).toList();

        List<Map<String, Object>> properties = propertyRepository.findByWorkspaceId(workspaceId)
            .stream()
            .filter(p -> p.getTitle().toLowerCase().contains(query)
                || p.getNeighborhood().toLowerCase().contains(query)
                || p.getLocation().toLowerCase().contains(query))
            .limit(6)
            .map(p -> Map.<String, Object>of(
                "id", p.getId().toString(),
                "title", p.getTitle(),
                "location", p.getNeighborhood() + ", " + p.getLocation(),
                "price", p.getPrice()
            )).toList();

        List<Map<String, Object>> deals = dealRepository.findByWorkspaceIdOrderByUpdatedAtDesc(workspaceId)
            .stream()
            .filter(d -> d.getTitle().toLowerCase().contains(query))
            .limit(6)
            .map(d -> Map.<String, Object>of(
                "id", d.getId().toString(),
                "title", d.getTitle(),
                "value", d.getDealValue()
            )).toList();

        List<Map<String, Object>> campaigns = campaignRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream()
            .filter(c -> c.getName().toLowerCase().contains(query) || c.getGoal().toLowerCase().contains(query))
            .limit(6)
            .map(c -> Map.<String, Object>of(
                "id", c.getId().toString(),
                "name", c.getName(),
                "status", c.getStatus()
            )).toList();

        return Map.of("leads", leads, "properties", properties, "deals", deals, "campaigns", campaigns);
    }

    @GetMapping("/templates")
    public Map<String, Object> listTemplates() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> items = templateRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream().map(this::toTemplateMap).toList();
        return Map.of("items", items);
    }

    @PostMapping("/templates")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createTemplate(@Valid @RequestBody CreateTemplateRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("EMAILS_WRITE") && !ctx.hasPermission("CAMPAIGNS_WRITE")) {
            throw new SecurityException("Write permission required");
        }
        OutreachTemplateEntity t = new OutreachTemplateEntity();
        t.setWorkspaceId(ctx.workspaceId());
        t.setName(req.name().trim());
        t.setChannel(req.channel() != null && !req.channel().isBlank() ? req.channel() : "EMAIL");
        t.setLeadCategory(req.leadCategory() != null && !req.leadCategory().isBlank() ? req.leadCategory() : "ALL");
        t.setSubjectTemplate(req.subjectTemplate());
        t.setBodyTemplate(req.bodyTemplate());
        t = templateRepository.save(t);
        auditService.record(ctx, "TEMPLATE_CREATED", "OUTREACH_TEMPLATE", t.getId().toString());
        return toTemplateMap(t);
    }

    @GetMapping("/notifications/preferences")
    public Map<String, Object> getNotificationPreferences() {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        return prefRepository.findByUserIdAndWorkspaceId(ctx.userId(), ctx.workspaceId())
            .map(NotificationPreferenceEntity::getPreferencesJson)
            .orElse(Map.of(
                "approvalAlerts", true,
                "taskReminders", true,
                "meetingReminders", true,
                "workflowFailures", true,
                "digestFrequency", "IMMEDIATE"
            ));
    }

    @PutMapping("/notifications/preferences")
    @Transactional
    public Map<String, Object> updateNotificationPreferences(@RequestBody Map<String, Object> prefs) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        NotificationPreferenceEntity entity = prefRepository
            .findByUserIdAndWorkspaceId(ctx.userId(), ctx.workspaceId())
            .orElseGet(() -> {
                NotificationPreferenceEntity p = new NotificationPreferenceEntity();
                p.setUserId(ctx.userId());
                p.setWorkspaceId(ctx.workspaceId());
                return p;
            });
        Map<String, Object> merged = new LinkedHashMap<>(entity.getPreferencesJson());
        merged.putAll(prefs);
        entity.setPreferencesJson(merged);
        prefRepository.save(entity);
        return merged;
    }

    @GetMapping("/integrations/{providerCode}/oauth-config")
    public Map<String, Object> integrationOAuthConfig(@PathVariable String providerCode) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        return providerRegistry.oauthConfigPreview(workspaceId, providerCode);
    }

    @GetMapping("/integrations/gmail_oauth/authorize")
    public Map<String, Object> startGmailOAuth() {
        return googleOAuthService.createAuthorizationPayload(TenantContext.get());
    }

    @GetMapping("/integrations/gmail_oauth/callback")
    public ResponseEntity<Void> gmailOAuthCallback(
        @RequestParam(required = false) String code,
        @RequestParam(required = false) String state,
        @RequestParam(required = false) String error
    ) {
        String redirectUrl = googleOAuthService.handleOAuthCallback(code, state, error);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(redirectUrl)).build();
    }

    @PostMapping("/integrations/gmail_oauth/disconnect")
    public Map<String, Object> disconnectGmailOAuth() {
        return googleOAuthService.disconnect(TenantContext.get());
    }

    public record SaveProviderConfigRequest(
        boolean enabled,
        String senderIdentity,
        Map<String, String> credentials
    ) {}

    @PutMapping("/integrations/{providerCode}/config")
    @Transactional
    public Map<String, Object> saveProviderConfig(
        @PathVariable String providerCode,
        @RequestBody SaveProviderConfigRequest req
    ) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("INTEGRATIONS_MANAGE")) {
            throw new SecurityException("INTEGRATIONS_MANAGE permission required");
        }
        Map<String, String> cleanCreds = new LinkedHashMap<>();
        if (req.credentials() != null) {
            req.credentials().forEach((k, v) -> {
                if (v != null && !v.isBlank()) cleanCreds.put(k, v.trim());
            });
        }

        WorkspaceProviderConfigEntity entity = providerConfigRepository
            .findByWorkspaceIdAndProviderCode(ctx.workspaceId(), providerCode)
            .orElseGet(() -> {
                WorkspaceProviderConfigEntity e = new WorkspaceProviderConfigEntity();
                e.setWorkspaceId(ctx.workspaceId());
                e.setProviderCode(providerCode);
                e.setCategory(resolveProviderCategory(providerCode));
                return e;
            });

        if (cleanCreds.isEmpty() && entity.getEncryptedConfig() != null && !entity.getEncryptedConfig().isBlank()) {
            // keep existing encrypted secret if senderIdentity/enabled toggled alone
        } else {
            entity.setEncryptedConfig(cryptoService.encryptMap(cleanCreds));
        }
        entity.setEnabled(req.enabled());
        entity.setSenderIdentity(req.senderIdentity() != null ? req.senderIdentity().trim() : null);
        entity.setUpdatedAt(Instant.now());
        providerConfigRepository.save(entity);
        auditService.record(ctx, "INTEGRATION_CREDENTIALS_SAVED", "INTEGRATION", providerCode);
        return providerRegistry.oauthConfigPreview(ctx.workspaceId(), providerCode);
    }

    @PostMapping("/integrations/{providerCode}/test")
    @Transactional
    public Map<String, Object> testProviderConfig(@PathVariable String providerCode) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("INTEGRATIONS_MANAGE")) {
            throw new SecurityException("INTEGRATIONS_MANAGE permission required");
        }
        Map<String, Object> result;
        if ("ollama_ai".equals(providerCode)) {
            OllamaAiService.OllamaStatus st = ollamaAiService.inspectAvailability();
            result = Map.of(
                "ok", st.reachable(),
                "providerCode", "ollama_ai",
                "message", st.reachable()
                    ? "Connected to Ollama at " + st.baseUrl() + " (" + st.configuredModel() + ")"
                    : "Ollama unavailable: " + st.error()
            );
        } else {
            result = realChannelTransports.testProviderConnection(ctx.workspaceId(), providerCode);
        }

        providerConfigRepository.findByWorkspaceIdAndProviderCode(ctx.workspaceId(), providerCode).ifPresent(cfg -> {
            cfg.setLastTestStatus(Boolean.TRUE.equals(result.get("ok")) ? "CONNECTED" : "FAILED");
            cfg.setLastTestMessage(String.valueOf(result.get("message")));
            cfg.setLastTestedAt(Instant.now());
            providerConfigRepository.save(cfg);
        });
        auditService.record(ctx, "INTEGRATION_TESTED", "INTEGRATION", providerCode);
        return result;
    }

    private String resolveProviderCategory(String code) {
        return switch (code) {
            case "whatsapp_biz" -> "WHATSAPP";
            case "twilio", "exotel" -> "CALL";
            case "google_places", "apollo" -> "DISCOVERY";
            case "ollama_ai" -> "AI";
            default -> "EMAIL";
        };
    }

    @PostMapping("/integrations/{providerCode}/toggle")
    @Transactional
    public Map<String, Object> toggleIntegration(@PathVariable String providerCode) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("INTEGRATIONS_MANAGE")) {
            throw new SecurityException("INTEGRATIONS_MANAGE permission required");
        }
        List<IntegrationConnectionEntity> list = integrationRepository.findByWorkspaceIdOrderByDisplayNameAsc(ctx.workspaceId());
        IntegrationConnectionEntity conn = list.stream()
            .filter(i -> i.getProviderCode().equalsIgnoreCase(providerCode))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration provider not found"));

        if (providerCode.startsWith("local_mock_")) {
            conn.setStatus("DEMO".equals(conn.getStatus()) ? "DISCONNECTED" : "DEMO");
            conn.setHealthMessage("DEMO".equals(conn.getStatus())
                ? "Local mock adapter re-enabled cleanly."
                : "Local mock adapter paused by workspace admin.");
        } else {
            conn.setStatus("PENDING".equals(conn.getStatus()) ? "DISCONNECTED" : "PENDING");
            conn.setExternalLive(false);
            conn.setHealthMessage("PENDING".equals(conn.getStatus())
                ? "Awaiting verified OAuth/API credentials from workspace owner before live activation."
                : "Disconnected by workspace admin.");
        }
        conn = integrationRepository.save(conn);
        auditService.record(ctx, "INTEGRATION_TOGGLED", "INTEGRATION", conn.getProviderCode());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", conn.getId().toString());
        out.put("providerCode", conn.getProviderCode());
        out.put("displayName", conn.getDisplayName());
        out.put("category", conn.getCategory());
        out.put("status", conn.getStatus());
        out.put("isExternalLive", conn.isExternalLive());
        out.put("healthMessage", conn.getHealthMessage());
        return out;
    }

    private Map<String, Object> toTemplateMap(OutreachTemplateEntity t) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", t.getId().toString());
        out.put("name", t.getName());
        out.put("channel", t.getChannel());
        out.put("leadCategory", t.getLeadCategory());
        out.put("subjectTemplate", t.getSubjectTemplate() != null ? t.getSubjectTemplate() : "");
        out.put("bodyTemplate", t.getBodyTemplate());
        out.put("createdAt", t.getCreatedAt().toString());
        return out;
    }
}
