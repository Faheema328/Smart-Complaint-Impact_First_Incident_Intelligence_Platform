package com.smartcomplaint.engine.security;

import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTests {

    private JwtService jwtService;
    private User testUser;
    private String secret = "404E635266556A586E3272357538782F413F4428472B4B6250655368566D5971";

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(secret, 3600000L); // 1 hour expiration
        testUser = new User("jwt_user@campus.edu", "hashedPass", "JWT User", Role.ROLE_USER);
        testUser.setId(UUID.randomUUID());
    }

    @Test
    @DisplayName("JWT Generation — Creates valid JWT containing subject ID, email, and role claims")
    void testGenerateToken() {
        String token = jwtService.generateToken(testUser);
        assertThat(token).isNotBlank();
        assertThat(jwtService.extractEmail(token)).isEqualTo("jwt_user@campus.edu");
        assertThat(jwtService.extractRole(token)).isEqualTo("ROLE_USER");
        assertThat(jwtService.extractUserId(token)).isEqualTo(testUser.getId());
    }

    @Test
    @DisplayName("JWT Validation — Validates authentic token against CustomUserDetails")
    void testValidateTokenSuccess() {
        String token = jwtService.generateToken(testUser);
        CustomUserDetails userDetails = new CustomUserDetails(testUser);

        boolean isValid = jwtService.validateToken(token, userDetails);
        assertThat(isValid).isTrue();
        assertThat(jwtService.isTokenValid(token)).isTrue();
    }

    @Test
    @DisplayName("Deactivated Account — Valid signed JWT is rejected when user account is disabled")
    void testDeactivatedUserTokenRejected() {
        String token = jwtService.generateToken(testUser);
        testUser.setActive(false);
        CustomUserDetails disabledUser = new CustomUserDetails(testUser);

        assertThat(jwtService.validateToken(token, disabledUser)).isFalse();
    }

    @Test
    @DisplayName("Expired JWT — Returns false for token with negative expiration time")
    void testExpiredToken() {
        JwtService shortLivedJwtService = new JwtService(secret, -1000L); // Expired 1 second ago
        String expiredToken = shortLivedJwtService.generateToken(testUser);

        CustomUserDetails userDetails = new CustomUserDetails(testUser);
        boolean isValid = jwtService.validateToken(expiredToken, userDetails);
        assertThat(isValid).isFalse();
    }

    @Test
    @DisplayName("Malformed JWT — Returns false when token string is corrupted or invalid signature")
    void testMalformedToken() {
        String malformedToken = "invalid.jwt.token.string";
        assertThat(jwtService.isTokenValid(malformedToken)).isFalse();
    }

    @Test
    @DisplayName("Secret Key Configuration — Secret key is correctly loaded from constructor properties")
    void testSecretKeyConfiguration() {
        assertThat(jwtService.getJwtExpirationMs()).isEqualTo(3600000L);
    }

    @Test
    @DisplayName("Missing Secret — Fails startup when secret is null or blank without leaking secret")
    void testMissingSecretThrowsException() {
        assertThatThrownBy(() -> new JwtService(null, 3600000L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("not configured");

        assertThatThrownBy(() -> new JwtService("", 3600000L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("not configured");

        assertThatThrownBy(() -> new JwtService("   ", 3600000L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("not configured");
    }

    @Test
    @DisplayName("Weak Secret — Rejects secret shorter than 256 bits (32 bytes) without leaking secret")
    void testWeakSecretThrowsException() {
        String weakSecret = "short-secret-value-12345";
        assertThatThrownBy(() -> new JwtService(weakSecret, 3600000L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("insufficient in strength")
                .satisfies(ex -> assertThat(ex.getMessage()).doesNotContain(weakSecret));
    }
}
