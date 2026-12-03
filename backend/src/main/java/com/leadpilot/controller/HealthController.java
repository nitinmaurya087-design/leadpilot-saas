package com.leadpilot.controller;

import com.leadpilot.service.OllamaAiService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthController {
    private final JdbcTemplate jdbcTemplate;
    private final OllamaAiService ollamaAiService;
    private final boolean demoMode;
    private final boolean allowExternalOutbound;

    public HealthController(
        JdbcTemplate jdbcTemplate,
        OllamaAiService ollamaAiService,
        @Value("${leadpilot.demo-mode:true}") boolean demoMode,
        @Value("${leadpilot.allow-external-outbound:false}") boolean allowExternalOutbound
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.ollamaAiService = ollamaAiService;
        this.demoMode = demoMode;
        this.allowExternalOutbound = allowExternalOutbound;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        boolean dbOk = checkDb();
        OllamaAiService.OllamaStatus aiStatus = ollamaAiService.inspectAvailability();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", dbOk ? "UP" : "DEGRADED");
        res.put("mode", "spring-boot");
        res.put("demoMode", demoMode);
        res.put("allowExternalOutbound", allowExternalOutbound);
        res.put("ollamaAvailable", aiStatus.reachable());
        res.put("ollamaModel", aiStatus.configuredModel());
        res.put("installedModels", aiStatus.installedModels());
        res.put("database", dbOk ? "postgresql" : "unreachable");
        return res;
    }

    @GetMapping("/ready")
    public ResponseEntity<Map<String, Object>> ready() {
        boolean dbOk = checkDb();
        Map<String, Object> body = Map.of(
            "ready", dbOk,
            "database", dbOk ? "CONNECTED" : "DISCONNECTED",
            "mode", demoMode ? "DEMO" : "PRODUCTION"
        );
        return ResponseEntity.status(dbOk ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).body(body);
    }

    private boolean checkDb() {
        try {
            Integer ok = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            return ok != null && ok == 1;
        } catch (Exception ex) {
            return false;
        }
    }
}
