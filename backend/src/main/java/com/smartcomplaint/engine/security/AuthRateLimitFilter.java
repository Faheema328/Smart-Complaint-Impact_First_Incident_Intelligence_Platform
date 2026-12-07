package com.smartcomplaint.engine.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.common.ApiErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Lightweight per-IP sliding/fixed-window rate limiter for public authentication endpoints
 * (POST /api/v1/auth/login and POST /api/v1/auth/register).
 */
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final long DEFAULT_WINDOW_MILLIS = 60_000L;
    private static final int MAX_TRACKED_KEYS = 10_000;

    private final ObjectMapper objectMapper;
    private final int maxRequestsPerWindow;
    private final long windowMillis;
    private final ConcurrentHashMap<String, WindowCounter> counters = new ConcurrentHashMap<>();

    public AuthRateLimitFilter(ObjectMapper objectMapper, int maxRequestsPerWindow) {
        this(objectMapper, maxRequestsPerWindow, DEFAULT_WINDOW_MILLIS);
    }

    public AuthRateLimitFilter(ObjectMapper objectMapper, int maxRequestsPerWindow, long windowMillis) {
        this.objectMapper = objectMapper;
        this.maxRequestsPerWindow = maxRequestsPerWindow;
        this.windowMillis = Math.max(1L, windowMillis);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (maxRequestsPerWindow <= 0 || !"POST".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String path = resolvePath(request);
        return !"/api/v1/auth/login".equals(path) && !"/api/v1/auth/register".equals(path);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        long now = System.currentTimeMillis();
        evictIfNeeded(now);

        String clientKey = resolveClientAddress(request);
        WindowCounter counter = counters.compute(clientKey, (k, existing) -> {
            if (existing == null || (now - existing.windowStartMillis) >= windowMillis) {
                return new WindowCounter(now);
            }
            return existing;
        });

        int currentCount = counter.count.incrementAndGet();
        if (currentCount > maxRequestsPerWindow) {
            long elapsed = Math.max(0L, now - counter.windowStartMillis);
            long remainingMs = Math.max(0L, windowMillis - elapsed);
            long retryAfterSeconds = Math.max(1L, (remainingMs + 999L) / 1000L);

            response.setStatus(429);
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(
                    response.getOutputStream(),
                    ApiErrorResponse.of(
                            "RATE_LIMIT_EXCEEDED",
                            "Too many authentication attempts. Please try again later."
                    )
            );
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String resolvePath(HttpServletRequest request) {
        String servletPath = request.getServletPath();
        if (servletPath != null && !servletPath.isBlank()) {
            return servletPath;
        }
        String uri = request.getRequestURI();
        return uri != null ? uri : "";
    }

    /**
     * Resolves the client IP behind Render's managed reverse proxy / Cloudflare edge.
     * Prefers single-value edge headers (CF-Connecting-IP / True-Client-IP) when present,
     * otherwise takes the leftmost X-Forwarded-For entry (Render appends proxy hops to the right)
     * and finally falls back to servlet remoteAddr.
     */
    private String resolveClientAddress(HttpServletRequest request) {
        String cfConnectingIp = extractSingleHeaderIp(request.getHeader("CF-Connecting-IP"));
        if (cfConnectingIp != null) {
            return cfConnectingIp;
        }
        String trueClientIp = extractSingleHeaderIp(request.getHeader("True-Client-IP"));
        if (trueClientIp != null) {
            return trueClientIp;
        }
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            String[] parts = forwardedFor.split(",");
            for (String part : parts) {
                String candidate = part.trim();
                if (!candidate.isEmpty()) {
                    return candidate.length() > 64 ? candidate.substring(0, 64) : candidate;
                }
            }
        }
        String remoteAddr = request.getRemoteAddr();
        return (remoteAddr != null && !remoteAddr.isBlank()) ? remoteAddr : "unknown";
    }

    private String extractSingleHeaderIp(String headerValue) {
        if (headerValue == null) {
            return null;
        }
        String trimmed = headerValue.trim();
        if (trimmed.isEmpty() || trimmed.contains(",")) {
            return null;
        }
        return trimmed.length() > 64 ? trimmed.substring(0, 64) : trimmed;
    }

    private void evictIfNeeded(long now) {
        if (counters.size() <= MAX_TRACKED_KEYS) {
            return;
        }
        counters.entrySet().removeIf(entry -> (now - entry.getValue().windowStartMillis) >= windowMillis);
        if (counters.size() > MAX_TRACKED_KEYS) {
            int toRemove = counters.size() - (MAX_TRACKED_KEYS / 2);
            for (Map.Entry<String, WindowCounter> entry : counters.entrySet()) {
                if (toRemove <= 0) {
                    break;
                }
                counters.remove(entry.getKey(), entry.getValue());
                toRemove--;
            }
        }
    }

    private static final class WindowCounter {
        final long windowStartMillis;
        final AtomicInteger count = new AtomicInteger(0);

        WindowCounter(long windowStartMillis) {
            this.windowStartMillis = windowStartMillis;
        }
    }
}
