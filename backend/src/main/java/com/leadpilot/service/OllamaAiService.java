package com.leadpilot.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.leadpilot.domain.LeadEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.*;

@Service
public class OllamaAiService {

    public record OllamaStatus(boolean enabled, boolean reachable, String baseUrl, String configuredModel, List<String> installedModels, String error) {}
    public record AiGenerationResult(String model, int tokensUsed, long durationMs, Map<String, Object> payload) {}

    private final ObjectMapper objectMapper;
    private final boolean ollamaEnabled;
    private final String ollamaBaseUrl;
    private final String ollamaApiKey;
    private final String configuredModel;
    private final int connectTimeoutMs;
    private final int requestTimeoutMs;
    private final HttpClient httpClient;

    public OllamaAiService(
        ObjectMapper objectMapper,
        @Value("${leadpilot.ai.ollama-enabled:true}") boolean ollamaEnabled,
        @Value("${leadpilot.ai.ollama-base-url:http://127.0.0.1:11434}") String ollamaBaseUrl,
        @Value("${leadpilot.ai.ollama-api-key:}") String ollamaApiKey,
        @Value("${leadpilot.ai.ollama-model:qwen3.5:4b}") String configuredModel,
        @Value("${leadpilot.ai.connect-timeout-ms:5000}") int connectTimeoutMs,
        @Value("${leadpilot.ai.request-timeout-ms:120000}") int requestTimeoutMs
    ) {
        this.objectMapper = objectMapper;
        this.ollamaEnabled = ollamaEnabled;
        this.ollamaBaseUrl = ollamaBaseUrl.replaceAll("/+$", "");
        this.ollamaApiKey = ollamaApiKey != null ? ollamaApiKey.trim() : "";
        this.configuredModel = configuredModel;
        this.connectTimeoutMs = connectTimeoutMs;
        this.requestTimeoutMs = requestTimeoutMs;
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofMillis(Math.max(1000, connectTimeoutMs)))
            .build();
    }

    public OllamaStatus inspectAvailability() {
        if (!ollamaEnabled) {
            return new OllamaStatus(false, false, ollamaBaseUrl, configuredModel, List.of(), "OLLAMA_ENABLED=false");
        }
        try {
            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(ollamaBaseUrl + "/api/tags"))
                .timeout(Duration.ofMillis(Math.min(4000, requestTimeoutMs)))
                .GET();
            if (!ollamaApiKey.isBlank()) {
                reqBuilder.header("Authorization", "Bearer " + ollamaApiKey);
            }
            HttpResponse<String> resp = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                String hint = switch (resp.statusCode()) {
                    case 401, 403 -> "HTTP " + resp.statusCode() + " (Invalid or missing OLLAMA_API_KEY)";
                    case 402 -> "HTTP 402 (Ollama Cloud credits or plan required)";
                    case 429 -> "HTTP 429 (Ollama rate limit exceeded)";
                    default -> "HTTP " + resp.statusCode();
                };
                return new OllamaStatus(true, false, ollamaBaseUrl, configuredModel, List.of(), hint);
            }
            JsonNode root = objectMapper.readTree(resp.body());
            List<String> models = new ArrayList<>();
            if (root.has("models") && root.get("models").isArray()) {
                for (JsonNode m : root.get("models")) {
                    if (m.has("name")) models.add(m.get("name").asText());
                }
            }
            return new OllamaStatus(true, true, ollamaBaseUrl, configuredModel, models, null);
        } catch (Exception ex) {
            return new OllamaStatus(true, false, ollamaBaseUrl, configuredModel, List.of(), ex.getMessage());
        }
    }

    public String getProviderLabel() {
        return ollamaEnabled ? "Ollama:" + configuredModel : "UNCONFIGURED";
    }

    public AiGenerationResult generateOutreachDraft(LeadEntity lead, String channel, String tone, String goal) {
        String cleanChannel = (channel != null && channel.equalsIgnoreCase("WHATSAPP")) ? "WHATSAPP" : "EMAIL";
        String cleanTone = (tone != null && !tone.isBlank()) ? tone.toUpperCase() : "PROFESSIONAL";
        String cleanGoal = (goal != null && !goal.isBlank()) ? goal.trim() : "schedule a consultation";

        List<String> warnings = collectMissingDataWarnings(lead, cleanChannel);
        String leadJson = serializeLeadContext(lead);

        String systemPrompt = """
            You are LeadPilot's Senior Real Estate & B2B Acquisition Copywriter.
            Rules:
            1. Never invent missing financial numbers, property addresses, or guarantees not present in CRM data.
            2. Respect consent status. Write truthful, helpful, clear outreach tailored to the client.
            3. Output STRICT valid JSON only with exact keys:
               {"subject":"...","body":"...","rationale":"..."}
            4. For WHATSAPP channel, keep body concise (2-4 sentences, no formal letter signature) and subject short label.
            5. For EMAIL channel, write a compelling subject and personalized email body in the requested tone.
            """;

        String userPrompt = "Channel: " + cleanChannel + "\n"
            + "Tone: " + cleanTone + "\n"
            + "Goal: " + cleanGoal + "\n"
            + "Lead CRM Record:\n" + leadJson;

        AiGenerationResult raw = callOllamaChatJson(systemPrompt, userPrompt);
        Map<String, Object> out = new LinkedHashMap<>(raw.payload());

        String subject = strOrDefault(out.get("subject"), cleanChannel.equals("WHATSAPP") ? "WhatsApp Check-In" : "Follow-up with " + lead.getFullName());
        String body = strOrDefault(out.get("body"), null);
        String rationale = strOrDefault(out.get("rationale"), "Generated from verified CRM profile context via Ollama " + raw.model() + ". Requires human approval.");
        if (body == null || body.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI provider returned an empty draft body.");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("subject", subject.trim());
        result.put("body", body.trim());
        result.put("rationale", rationale.trim());
        result.put("missingDataWarnings", warnings);
        result.put("provider", "Ollama:" + raw.model());
        result.put("model", raw.model());
        result.put("isSimulated", false);
        return new AiGenerationResult(raw.model(), raw.tokensUsed(), raw.durationMs(), result);
    }

    public AiGenerationResult generateLeadInsights(LeadEntity lead) {
        String systemPrompt = """
            You are LeadPilot's Lead Qualification & Sales Strategy Analyst.
            Evaluate the CRM record truthfully using ONLY provided facts. Do not fabricate metrics.
            Output STRICT valid JSON only with keys:
            {"summary":"...","qualificationAssessment":"...","buyerOrSellerInsights":"...","followUpRecommendation":"...","nextBestAction":"...","missingInformation":["..."]}
            """;
        String userPrompt = "Analyze this CRM lead:\n" + serializeLeadContext(lead);
        return callOllamaChatJson(systemPrompt, userPrompt);
    }

    public AiGenerationResult rewriteDraft(String channel, String mode, String subject, String content, String goal) {
        String cleanChannel = (channel != null && channel.equalsIgnoreCase("WHATSAPP")) ? "WHATSAPP" : "EMAIL";
        String cleanMode = (mode != null && mode.equalsIgnoreCase("SHORTEN")) ? "SHORTEN" : "IMPROVE";
        String safeContent = (content != null && !content.isBlank()) ? content.trim() : "";
        if (safeContent.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Draft body is required for AI rewrite.");
        }
        String systemPrompt = cleanMode.equals("SHORTEN")
            ? """
                You are LeadPilot's Executive Communication Editor.
                Shorten the outreach draft to be concise, clear, and action-oriented while preserving all factual details and respectful tone.
                Output STRICT valid JSON only with exact keys:
                {"subject":"...","body":"...","rationale":"..."}
                """
            : """
                You are LeadPilot's Executive Communication Editor.
                Improve clarity, warmth, and persuasive flow of the outreach draft without inventing facts or adding hype.
                Output STRICT valid JSON only with exact keys:
                {"subject":"...","body":"...","rationale":"..."}
                """;
        String userPrompt = "Channel: " + cleanChannel + "\n"
            + "Mode: " + cleanMode + "\n"
            + (goal != null && !goal.isBlank() ? "Goal: " + goal.trim() + "\n" : "")
            + (subject != null && !subject.isBlank() ? "Current Subject: " + subject.trim() + "\n" : "")
            + "Current Body:\n" + safeContent;

        AiGenerationResult raw = callOllamaChatJson(systemPrompt, userPrompt);
        Map<String, Object> out = new LinkedHashMap<>(raw.payload());
        String nextSubject = strOrDefault(out.get("subject"), subject != null ? subject.trim() : "Follow-up");
        String nextBody = strOrDefault(out.get("body"), null);
        if (nextBody == null || nextBody.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI provider returned an empty rewritten draft.");
        }
        String rationale = strOrDefault(
            out.get("rationale"),
            "Rewritten (" + cleanMode + ") via Ollama " + raw.model() + ". Human approval remains mandatory."
        );
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("subject", nextSubject.trim());
        result.put("body", nextBody.trim());
        result.put("rationale", rationale.trim());
        result.put("provider", "Ollama:" + raw.model());
        result.put("model", raw.model());
        result.put("isSimulated", false);
        return new AiGenerationResult(raw.model(), raw.tokensUsed(), raw.durationMs(), result);
    }

    public AiGenerationResult runSpecialist(String agentType, LeadEntity lead, String promptInput, String workspaceSummary) {
        String cleanAgent = (agentType != null && !agentType.isBlank()) ? agentType.trim() : "RESEARCH_AGENT";
        String systemPrompt = specialistSystemPrompt(cleanAgent);
        StringBuilder userPrompt = new StringBuilder();
        userPrompt.append("Agent Role: ").append(cleanAgent).append("\n");
        if (workspaceSummary != null && !workspaceSummary.isBlank()) {
            userPrompt.append("Workspace Context: ").append(workspaceSummary).append("\n");
        }
        if (lead != null) {
            userPrompt.append("Target Lead Record:\n").append(serializeLeadContext(lead)).append("\n");
        }
        userPrompt.append("Task / Conversation Prompt: ")
            .append(promptInput != null && !promptInput.isBlank() ? promptInput.trim() : "Provide actionable analysis and next steps.");

        return callOllamaChatJson(systemPrompt, userPrompt.toString());
    }

    public AiGenerationResult classifyInboundReply(LeadEntity lead, String inboundBody) {
        String systemPrompt = """
            You classify inbound client replies in a CRM.
            Output STRICT valid JSON only with exact keys:
            {"intent":"UNSUBSCRIBE_OPT_OUT | MEETING_INTEREST | PRICE_OBJECTION | INFORMATION_INQUIRY","shouldSuppress":true|false,"sentiment":"POSITIVE | NEUTRAL | NEGATIVE","summary":"...","suggestedReply":"..."}
            Set shouldSuppress=true ONLY if the message expresses opt-out, unsubscribe, stop contacting, or do-not-contact intent.
            """;
        String userPrompt = "Lead: " + lead.getFullName() + " (" + lead.getCategory() + ")\nInbound message:\n" + inboundBody;
        return callOllamaChatJson(systemPrompt, userPrompt);
    }

    private AiGenerationResult callOllamaChatJson(String systemPrompt, String userPrompt) {
        OllamaStatus status = inspectAvailability();
        if (!status.enabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI provider unavailable: Ollama is disabled (set OLLAMA_ENABLED=true).");
        }
        if (!status.reachable()) {
            throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "AI provider unavailable: Cannot reach Ollama at " + ollamaBaseUrl + (status.error() != null ? " (" + status.error() + ")" : "")
            );
        }

        List<String> candidates = buildModelCandidates(status.installedModels());
        ResponseStatusException lastUpstreamError = null;

        for (String modelToUse : candidates) {
            long startNs = System.nanoTime();
            try {
                Map<String, Object> requestBody = new LinkedHashMap<>();
                requestBody.put("model", modelToUse);
                requestBody.put("stream", false);
                requestBody.put("think", false);
                requestBody.put("format", "json");
                requestBody.put("keep_alive", "15m");
                requestBody.put("messages", List.of(
                    Map.of("role", "system", "content", systemPrompt),
                    Map.of("role", "user", "content", userPrompt)
                ));
                requestBody.put("options", Map.of("temperature", 0.3, "num_predict", 512));

                HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(ollamaBaseUrl + "/api/chat"))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofMillis(Math.max(5000, requestTimeoutMs)))
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(requestBody)));
                if (!ollamaApiKey.isBlank()) {
                    reqBuilder.header("Authorization", "Bearer " + ollamaApiKey);
                }

                HttpResponse<String> response = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
                int sc = response.statusCode();
                if (sc == 401 || sc == 403) {
                    String detail = extractErrorMessage(response.body());
                    throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "AI provider authentication failed on Ollama (" + modelToUse + "): HTTP " + sc + " (check OLLAMA_API_KEY)" + detail
                    );
                }
                if (sc == 402 || sc == 404 || sc == 429 || sc >= 500) {
                    String detail = extractErrorMessage(response.body());
                    lastUpstreamError = mapRetryableOllamaError(sc, modelToUse, detail);
                    continue;
                }
                if (sc < 200 || sc >= 300) {
                    String detail = extractErrorMessage(response.body());
                    throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "AI provider error from Ollama (" + modelToUse + "): HTTP " + sc + detail
                    );
                }

                JsonNode root = objectMapper.readTree(response.body());
                String content = root.path("message").path("content").asText("");
                if (content.isBlank()) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Ollama returned an empty message content.");
                }
                Map<String, Object> parsedJson = parseJsonSafely(content);
                int promptTokens = root.path("prompt_eval_count").asInt(0);
                int evalTokens = root.path("eval_count").asInt(0);
                long durationMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);

                return new AiGenerationResult(modelToUse, promptTokens + evalTokens, durationMs, parsedJson);
            } catch (ResponseStatusException rse) {
                int code = rse.getStatusCode().value();
                if (code == 401 || code == 403) {
                    throw rse;
                }
                if ((code == 402 || code == 429 || code == 502) && candidates.size() > 1) {
                    lastUpstreamError = rse;
                    continue;
                }
                throw rse;
            } catch (HttpTimeoutException tex) {
                throw new ResponseStatusException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "AI provider request timed out on Ollama (" + modelToUse + ") after " + requestTimeoutMs + "ms."
                );
            } catch (Exception ex) {
                throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI provider unavailable during Ollama request (" + modelToUse + "): " + ex.getMessage()
                );
            }
        }
        throw lastUpstreamError != null
            ? lastUpstreamError
            : new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "No working Ollama model available on " + ollamaBaseUrl);
    }

    private List<String> buildModelCandidates(List<String> installed) {
        if (installed.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "AI provider unavailable: No models are installed on Ollama host " + ollamaBaseUrl
            );
        }
        LinkedHashSet<String> ordered = new LinkedHashSet<>();
        if (installed.contains(configuredModel)) {
            ordered.add(configuredModel);
        }
        for (String m : installed) {
            if (m.startsWith(configuredModel)) {
                ordered.add(m);
            }
        }
        for (String prefix : List.of("qwen", "gemma", "gpt-oss", "deepseek", "mistral", "glm", "kimi")) {
            for (String m : installed) {
                if (m.toLowerCase(Locale.ROOT).startsWith(prefix)) {
                    ordered.add(m);
                }
            }
        }
        ordered.addAll(installed);
        return ordered.stream().limit(4).toList();
    }

    private Map<String, Object> parseJsonSafely(String content) {
        String cleaned = content.trim();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```[a-zA-Z]*\\s*", "").replaceFirst("\\s*```$", "").trim();
        }
        try {
            return objectMapper.readValue(cleaned, new TypeReference<Map<String, Object>>() {});
        } catch (Exception firstErr) {
            int firstBrace = cleaned.indexOf('{');
            int lastBrace = cleaned.lastIndexOf('}');
            if (firstBrace >= 0 && lastBrace > firstBrace) {
                try {
                    return objectMapper.readValue(cleaned.substring(firstBrace, lastBrace + 1), new TypeReference<Map<String, Object>>() {});
                } catch (Exception ignored) {
                    // fall through
                }
            }
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("summary", cleaned);
            return fallback;
        }
    }

    private String specialistSystemPrompt(String agentType) {
        String roleGuidance = switch (agentType) {
            case "LEAD_QUALIFICATION_AGENT" -> "Assess qualification strength, readiness signals, budget/authority fit, missing data, and recommended stage.";
            case "LEAD_DISCOVERY_AGENT" -> "Recommend lawful audience targeting criteria, geographic filters, and buyer/seller segmentation.";
            case "LEAD_ENRICHMENT_AGENT" -> "Audit missing CRM fields and suggest verification questions without fabricating missing data.";
            case "OUTREACH_WRITER_AGENT" -> "Prepare tailored outreach recommendations & messaging angles (human approval mandatory before sending).";
            case "EMAIL_REPLY_INTELLIGENCE_AGENT" -> "Analyze client communication intent, urgency, opt-out signals, and recommended response.";
            case "SALES_ASSISTANT_AGENT" -> "Act as a responsive Sales Assistant answering questions, advising deal progression, and suggesting next-best actions.";
            case "CALLING_INTELLIGENCE_AGENT" -> "Write compliant call opening, discovery questions, objection handling, and next-step ask.";
            case "WORKFLOW_ASSISTANT_AGENT" -> "Design or review multi-step follow-up automation sequences preserving mandatory human approval gates.";
            case "ANALYTICS_ASSISTANT_AGENT" -> "Interpret funnel conversion bottlenecks, priority lead segments, and pipeline follow-up priorities.";
            default -> "Synthesize real estate and client market insights strictly from provided CRM facts.";
        };
        return "You are LeadPilot's " + agentType + ". " + roleGuidance
            + " Output STRICT valid JSON only with keys: {\"summary\":\"...\",\"nextBestAction\":\"...\",\"recommendations\":[\"...\"],\"warnings\":[\"...\"]}";
    }

    private List<String> collectMissingDataWarnings(LeadEntity lead, String channel) {
        List<String> warnings = new ArrayList<>();
        if ("EMAIL".equals(channel) && (lead.getEmail() == null || lead.getEmail().isBlank())) {
            warnings.add("Lead email address is missing.");
        }
        if ("WHATSAPP".equals(channel) && (lead.getPhone() == null || lead.getPhone().isBlank())) {
            warnings.add("Lead phone number is missing for WhatsApp.");
        }
        if (!"GRANTED".equals(lead.getConsentStatus())) {
            warnings.add("Consent status is " + lead.getConsentStatus() + ". Verify opt-in before approving.");
        }
        return warnings;
    }

    private String serializeLeadContext(LeadEntity lead) {
        try {
            Map<String, Object> ctx = new LinkedHashMap<>();
            ctx.put("fullName", lead.getFullName());
            ctx.put("category", lead.getCategory());
            ctx.put("stage", lead.getStage());
            ctx.put("companyName", lead.getCompanyName());
            ctx.put("emailPresent", lead.getEmail() != null && !lead.getEmail().isBlank());
            ctx.put("phonePresent", lead.getPhone() != null && !lead.getPhone().isBlank());
            ctx.put("consentStatus", lead.getConsentStatus());
            ctx.put("buyerProfile", lead.getBuyerProfile());
            ctx.put("sellerProfile", lead.getSellerProfile());
            ctx.put("aiSummary", lead.getAiSummary());
            return objectMapper.writeValueAsString(ctx);
        } catch (Exception e) {
            return "Lead: " + lead.getFullName() + " (" + lead.getCategory() + ")";
        }
    }

    private String strOrDefault(Object v, String def) {
        if (v == null) return def;
        String s = String.valueOf(v).trim();
        return s.isEmpty() ? def : s;
    }

    private String extractErrorMessage(String body) {
        if (body == null || body.isBlank()) return "";
        try {
            JsonNode node = objectMapper.readTree(body);
            String err = node.path("error").asText(node.path("message").asText("")).trim();
            if (!err.isEmpty()) {
                return " — " + (err.length() > 160 ? err.substring(0, 160) : err);
            }
        } catch (Exception ignored) {
            // fallback to plain snippet
        }
        String clean = body.replaceAll("\\s+", " ").trim();
        return clean.isEmpty() ? "" : " — " + (clean.length() > 160 ? clean.substring(0, 160) : clean);
    }

    private ResponseStatusException mapRetryableOllamaError(int statusCode, String modelToUse, String detail) {
        return switch (statusCode) {
            case 402 -> new ResponseStatusException(
                HttpStatus.PAYMENT_REQUIRED,
                "AI provider billing/credits required on Ollama (" + modelToUse + "): HTTP 402" + detail
            );
            case 429 -> new ResponseStatusException(
                HttpStatus.TOO_MANY_REQUESTS,
                "AI provider rate limit exceeded on Ollama (" + modelToUse + "): HTTP 429" + detail
            );
            default -> new ResponseStatusException(
                HttpStatus.BAD_GATEWAY,
                "AI provider error from Ollama (" + modelToUse + "): HTTP " + statusCode + detail
            );
        };
    }
}
