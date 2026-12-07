package com.smartcomplaint.engine.security;

import com.smartcomplaint.engine.model.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

@Service
public class JwtService {

    private final String secretKeyString;
    private final long jwtExpirationMs;
    private final SecretKey signingKey;

    public JwtService(
            @Value("${jwt.secret:}") String secretKeyString,
            @Value("${jwt.expiration-ms:86400000}") long jwtExpirationMs) {
        if (secretKeyString == null || secretKeyString.trim().isBlank()) {
            throw new IllegalStateException("JWT signing secret is not configured. Supply a secure secret via 'jwt.secret' configuration or JWT_SECRET environment variable.");
        }
        this.secretKeyString = secretKeyString.trim();
        this.jwtExpirationMs = jwtExpirationMs;
        this.signingKey = initAndValidateSigningKey(this.secretKeyString);
    }

    private SecretKey initAndValidateSigningKey(String secret) {
        try {
            byte[] keyBytes;
            try {
                keyBytes = Decoders.BASE64.decode(secret);
            } catch (Exception e) {
                keyBytes = secret.getBytes(StandardCharsets.UTF_8);
            }
            if (keyBytes.length < 32) {
                throw new IllegalStateException("JWT signing secret is insufficient in strength. Minimum requirement is 256 bits (32 bytes).");
            }
            return Keys.hmacShaKeyFor(keyBytes);
        } catch (Exception e) {
            if (e instanceof IllegalStateException) {
                throw e;
            }
            throw new IllegalStateException("Failed to initialize JWT signing key: invalid format or encoding.", e);
        }
    }

    public String generateToken(User user) {
        Map<String, Object> claims = new HashMap<>();
        claims.put("email", user.getEmail());
        claims.put("role", user.getRole().name());
        claims.put("fullName", user.getFullName());

        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + jwtExpirationMs);

        return Jwts.builder()
            .claims(claims)
            .subject(user.getId().toString())
            .issuedAt(now)
            .expiration(expiryDate)
            .signWith(getSigningKey())
            .compact();
    }

    public UUID extractUserId(String token) {
        String subject = extractClaim(token, Claims::getSubject);
        return UUID.fromString(subject);
    }

    public String extractEmail(String token) {
        return extractClaim(token, claims -> claims.get("email", String.class));
    }

    public String extractRole(String token) {
        return extractClaim(token, claims -> claims.get("role", String.class));
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    public boolean validateToken(String token, UserDetails userDetails) {
        try {
            if (userDetails == null || !userDetails.isEnabled()) {
                return false;
            }
            final String userEmail = extractEmail(token);
            return (userEmail.equals(userDetails.getUsername()) && !isTokenExpired(token));
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public boolean isTokenValid(String token) {
        try {
            return !isTokenExpired(token);
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    private boolean isTokenExpired(String token) {
        return extractExpiration(token).before(new Date());
    }

    private Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
            .verifyWith(getSigningKey())
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }

    private SecretKey getSigningKey() {
        return this.signingKey;
    }

    public long getJwtExpirationMs() {
        return jwtExpirationMs;
    }
}
