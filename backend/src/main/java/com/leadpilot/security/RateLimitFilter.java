package com.leadpilot.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private final int maxRequestsPerMinute;
    private final int maxAuthResetRequestsPerMinute;
    private final ConcurrentHashMap<String, Deque<Long>> requestWindows = new ConcurrentHashMap<>();

    public RateLimitFilter(
        @Value("${leadpilot.security.rate-limit-per-minute:600}") int maxRequestsPerMinute,
        @Value("${leadpilot.security.reset-rate-limit-per-minute:10}") int maxAuthResetRequestsPerMinute
    ) {
        this.maxRequestsPerMinute = maxRequestsPerMinute;
        this.maxAuthResetRequestsPerMinute = maxAuthResetRequestsPerMinute;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }
        String path = request.getRequestURI() != null ? request.getRequestURI() : "";
        boolean isResetRoute = path.endsWith("/auth/forgot-password") || path.endsWith("/auth/reset-password");
        int limit = isResetRoute ? maxAuthResetRequestsPerMinute : maxRequestsPerMinute;
        String ip = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        String clientKey = (isResetRoute ? "reset:" : "api:") + ip;
        long now = System.currentTimeMillis();
        long cutoff = now - 60_000L;

        Deque<Long> window = requestWindows.computeIfAbsent(clientKey, k -> new ArrayDeque<>());
        synchronized (window) {
            while (!window.isEmpty() && window.peekFirst() < cutoff) {
                window.pollFirst();
            }
            if (window.size() >= limit) {
                response.setStatus(429);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                response.getWriter().write("{\"code\":\"RATE_LIMIT_EXCEEDED\",\"message\":\"Too many requests; retry shortly.\"}");
                return;
            }
            window.addLast(now);
        }

        filterChain.doFilter(request, response);
    }
}
