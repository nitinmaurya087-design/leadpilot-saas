package com.leadpilot.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

@Service
public class JwtService {
    private final SecretKey signingKey;

    public JwtService(@Value("${leadpilot.jwt-secret}") String secret) {
        byte[] raw = secret.getBytes(StandardCharsets.UTF_8);
        if (raw.length < 32) {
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
