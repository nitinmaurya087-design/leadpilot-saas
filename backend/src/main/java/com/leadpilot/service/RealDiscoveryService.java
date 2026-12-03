package com.leadpilot.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.leadpilot.domain.WorkspaceProviderConfigEntity;
import com.leadpilot.repository.WorkspaceProviderConfigRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class RealDiscoveryService {

    public record DiscoverySearchOutput(
        boolean configured,
        String provider,
        String mode,
        String message,
        List<String> requiredCredentials,
        List<Map<String, Object>> candidates
    ) {}

    private final WorkspaceProviderConfigRepository configRepository;
    private final CredentialCryptoService cryptoService;
    private final ObjectMapper objectMapper;
    private final String envGooglePlacesKey;
    private final String envApolloKey;
    private final HttpClient httpClient;

    public RealDiscoveryService(
        WorkspaceProviderConfigRepository configRepository,
        CredentialCryptoService cryptoService,
        ObjectMapper objectMapper,
        @Value("${leadpilot.discovery.google-places-api-key:}") String envGooglePlacesKey,
        @Value("${leadpilot.discovery.apollo-api-key:}") String envApolloKey
    ) {
        this.configRepository = configRepository;
        this.cryptoService = cryptoService;
        this.objectMapper = objectMapper;
        this.envGooglePlacesKey = envGooglePlacesKey == null ? "" : envGooglePlacesKey.trim();
        this.envApolloKey = envApolloKey == null ? "" : envApolloKey.trim();
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
    }

    public DiscoverySearchOutput search(
        UUID workspaceId,
        String industryCode,
        String city,
        String area,
        String category,
        String propertyType,
        Set<String> existingEmailsLower
    ) {
        String placesKey = resolveKey(workspaceId, "google_places", "apiKey", envGooglePlacesKey);
        if (!placesKey.isBlank()) {
            return searchGooglePlaces(placesKey, industryCode, city, area, category, propertyType, existingEmailsLower);
        }

        String apolloKey = resolveKey(workspaceId, "apollo", "apiKey", envApolloKey);
        if (!apolloKey.isBlank()) {
            return searchApollo(apolloKey, industryCode, city, area, category, existingEmailsLower);
        }

        return new DiscoverySearchOutput(
            false,
            "UNCONFIGURED",
            "UNCONFIGURED",
            "No external lead data provider API key is configured. Add a Google Places API Key or Apollo API Key in Integrations, or use CSV Import / Manual Lead Creation for verified real leads.",
            List.of("GOOGLE_PLACES_API_KEY", "APOLLO_API_KEY"),
            List.of()
        );
    }

    private String resolveKey(UUID workspaceId, String providerCode, String field, String envFallback) {
        if (workspaceId != null) {
            Optional<WorkspaceProviderConfigEntity> cfg = configRepository.findByWorkspaceIdAndProviderCode(workspaceId, providerCode);
            if (cfg.isPresent() && cfg.get().isEnabled()) {
                Map<String, String> vals = cryptoService.decryptMap(cfg.get().getEncryptedConfig());
                String k = vals.get(field);
                if (k != null && !k.isBlank()) return k.trim();
            }
        }
        return envFallback;
    }

    private DiscoverySearchOutput searchGooglePlaces(
        String apiKey,
        String industryCode,
        String city,
        String area,
        String category,
        String propertyType,
        Set<String> existingEmailsLower
    ) {
        String cleanCity = safe(city, "Austin");
        String cleanArea = safe(area, "");
        String cleanProp = safe(propertyType, "Real Estate");
        String cleanCat = safe(category, "COMMERCIAL_BUYER");
        String queryText = String.join(" ", cleanProp, industryCode != null ? industryCode.replace('-', ' ') : "real estate", cleanArea, cleanCity).trim();

        try {
            Map<String, Object> body = Map.of("textQuery", queryText, "maxResultCount", 10);
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://places.googleapis.com/v1/places:searchText"))
                .header("Content-Type", "application/json")
                .header("X-Goog-Api-Key", apiKey)
                .header("X-Goog-FieldMask", "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.primaryTypeDisplayName")
                .timeout(Duration.ofSeconds(15))
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new IllegalStateException("Google Places API returned HTTP " + resp.statusCode());
            }

            JsonNode root = objectMapper.readTree(resp.body());
            List<Map<String, Object>> results = new ArrayList<>();
            for (JsonNode p : root.path("places")) {
                String id = "gplaces-" + p.path("id").asText(UUID.randomUUID().toString());
                String name = p.path("displayName").path("text").asText("Business Lead");
                String address = p.path("formattedAddress").asText(cleanCity);
                String phone = p.path("nationalPhoneNumber").asText(null);
                String website = p.path("websiteUri").asText(null);

                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", id);
                item.put("fullName", name);
                item.put("email", null);
                item.put("phone", phone);
                item.put("website", website);
                item.put("city", cleanCity);
                item.put("area", cleanArea.isBlank() ? address : cleanArea);
                item.put("category", cleanCat);
                item.put("propertyType", p.path("primaryTypeDisplayName").path("text").asText(cleanProp));
                item.put("budgetDisplay", website != null ? website : address);
                item.put("sourceAttribution", "Google Places API");
                item.put("sourceType", "PARTNER_API");
                item.put("dataConfidence", phone != null || website != null ? 92 : 78);
                item.put("lastVerifiedAt", Instant.now().toString());
                item.put("duplicateOfLeadId", null);
                item.put("notes", "Discovered via Google Places API (" + address + ")" + (website != null ? " • " + website : ""));
                results.add(item);
            }
            return new DiscoverySearchOutput(true, "GooglePlacesAPI", "LIVE", "Retrieved " + results.size() + " real business prospects from Google Places.", List.of(), results);
        } catch (Exception ex) {
            return new DiscoverySearchOutput(true, "GooglePlacesAPI", "ERROR", "Google Places discovery failed: " + ex.getMessage(), List.of(), List.of());
        }
    }

    private DiscoverySearchOutput searchApollo(
        String apiKey,
        String industryCode,
        String city,
        String area,
        String category,
        Set<String> existingEmailsLower
    ) {
        String cleanCity = safe(city, "Austin");
        String cleanCat = safe(category, "GENERAL_B2B");
        try {
            Map<String, Object> payload = Map.of(
                "q_keywords", (industryCode != null ? industryCode : "real estate") + " " + cleanCity,
                "person_locations", List.of(cleanCity),
                "page", 1,
                "per_page", 10
            );
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://api.apollo.io/api/v1/mixed_people/search"))
                .header("Content-Type", "application/json")
                .header("Cache-Control", "no-cache")
                .header("X-Api-Key", apiKey)
                .timeout(Duration.ofSeconds(15))
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new IllegalStateException("Apollo API returned HTTP " + resp.statusCode());
            }

            JsonNode root = objectMapper.readTree(resp.body());
            List<Map<String, Object>> results = new ArrayList<>();
            for (JsonNode person : root.path("people")) {
                String name = person.path("name").asText("").trim();
                if (name.isBlank()) continue;
                String email = person.path("email").isNull() ? null : person.path("email").asText(null);
                String orgName = person.path("organization").path("name").asText("");
                String website = person.path("organization").path("website_url").asText(null);
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", "apollo-" + person.path("id").asText(UUID.randomUUID().toString()));
                item.put("fullName", name);
                item.put("email", email);
                item.put("phone", null);
                item.put("website", website);
                item.put("city", person.path("city").asText(cleanCity));
                item.put("area", orgName.isBlank() ? safe(area, cleanCity) : orgName);
                item.put("category", cleanCat);
                item.put("propertyType", person.path("title").asText("Business Contact"));
                item.put("budgetDisplay", orgName.isBlank() ? "B2B Contact" : orgName);
                item.put("sourceAttribution", "Apollo.io API");
                item.put("sourceType", "PARTNER_API");
                item.put("dataConfidence", email != null ? 90 : 75);
                item.put("lastVerifiedAt", Instant.now().toString());
                item.put("duplicateOfLeadId", email != null && existingEmailsLower.contains(email.toLowerCase()) ? "EXISTING_MATCH" : null);
                item.put("notes", "Discovered via Apollo API" + (orgName.isBlank() ? "" : " • " + orgName));
                results.add(item);
            }
            return new DiscoverySearchOutput(true, "ApolloAPI", "LIVE", "Retrieved " + results.size() + " prospects from Apollo.io.", List.of(), results);
        } catch (Exception ex) {
            return new DiscoverySearchOutput(true, "ApolloAPI", "ERROR", "Apollo discovery failed: " + ex.getMessage(), List.of(), List.of());
        }
    }

    private String safe(String v, String def) {
        return (v == null || v.isBlank()) ? def : v.trim();
    }
}
