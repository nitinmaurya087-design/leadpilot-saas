package com.leadpilot.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class JwtService {
    private static final Set<String> KNOWN_WEAK_SECRETS = Set.of(
        "local-dev-only-jwt-signing-key-change-for-production-256bit",
        "change_me",
        "secret"
    );

    private final SecretKey signingKey;

    public JwtService(String secret) {
        this(secret, true);
    }

    @Autowired
    public JwtService(
        @Value("${leadpilot.jwt-secret}") String secret,
        @Value("${leadpilot.demo-mode:true}") boolean demoMode
    ) {
        String normalized = secret != null ? secret : "";
        byte[] raw = normalized.getBytes(StandardCharsets.UTF_8);
        if (!demoMode) {
            if (raw.length < 32
                || KNOWN_WEAK_SECRETS.contains(normalized.trim())
                || normalized.trim().startsWith("REPLACE_WITH")) {
                throw new IllegalStateException(
                    "Invalid LEADPILOT_JWT_SECRET for production: must be a unique random secret of at least 32 bytes."
                );
            }
        } else if (raw.length < 32) {
            byte[] padded = new byte[32];
            System.arraycopy(raw, 0, padded, 0, raw.length);
            raw = padded;
        }
        this.signingKey = Keys.hmacShaKeyFor(raw);
    }

    public String issueAccessToken(UUID userId, String email, UUID workspaceId) {
        Instant now = Instant.now();
        return Jwts.builder()
            .subject(userId.toString())
            .claims(Map.of(
                "email", email,
                "workspaceId", workspaceId.toString(),
                "type", "access"
            ))
            .issuedAt(Date.from(now))
            .expiration(Date.from(now.plusSeconds(3600 * 8)))
            .signWith(signingKey)
            .compact();
    }

    public Claims parseToken(String token) {
        return Jwts.parser()
            .verifyWith(signingKey)
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }
}
