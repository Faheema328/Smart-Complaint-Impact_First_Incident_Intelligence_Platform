package com.smartcomplaint.engine.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.config.AdminDataInitializer;
import com.smartcomplaint.engine.config.ProductionAdminInitializer;
import com.smartcomplaint.engine.config.TestIncidentRestorationInitializer;
import com.smartcomplaint.engine.controller.HealthCheckController;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class StartupProtectionIntegrationTests {

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withUserConfiguration(JwtService.class);

    @Test
    @DisplayName("Startup Protection — Missing JWT secret fails startup with safe error message")
    void startupFailsWhenJwtSecretMissing() {
        contextRunner
                .run(context -> {
                    assertThat(context).hasFailed();
                    assertThat(context.getStartupFailure())
                            .hasRootCauseInstanceOf(IllegalStateException.class);
                    Throwable rootCause = org.springframework.core.NestedExceptionUtils.getRootCause(context.getStartupFailure());
                    assertThat(rootCause).isNotNull();
                    assertThat(rootCause.getMessage()).contains("not configured");
                });
    }

    @Test
    @DisplayName("Startup Protection — Weak JWT secret (<32 bytes) fails startup safely without leaking secret")
    void startupFailsWhenJwtSecretTooShort() {
        String weakSecret = "short-secret";
        contextRunner
                .withPropertyValues("jwt.secret=" + weakSecret)
                .run(context -> {
                    assertThat(context).hasFailed();
                    assertThat(context.getStartupFailure())
                            .hasRootCauseInstanceOf(IllegalStateException.class);
                    Throwable rootCause = org.springframework.core.NestedExceptionUtils.getRootCause(context.getStartupFailure());
                    assertThat(rootCause).isNotNull();
                    assertThat(rootCause.getMessage())
                            .contains("insufficient in strength")
                            .doesNotContain(weakSecret);
                });
    }

    @Test
    @DisplayName("Startup Protection — Valid JWT secret starts JwtService bean successfully")
    void startupSucceedsWithValidSecret() {
        String validSecret = "404E635266556A586E3272357538782F413F4428472B4B6250655368566D5971";
        contextRunner
                .withPropertyValues("jwt.secret=" + validSecret)
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).hasSingleBean(JwtService.class);
                });
    }

    @Test
    @DisplayName("Startup Protection — AdminDataInitializer and TestIncidentRestorationInitializer are disabled in production")
    void initializersDisabledInProduction() {
        new ApplicationContextRunner()
                .withUserConfiguration(AdminDataInitializer.class, TestIncidentRestorationInitializer.class)
                .withPropertyValues("spring.profiles.active=prod")
                .run(context -> {
                    assertThat(context).doesNotHaveBean(AdminDataInitializer.class);
                    assertThat(context).doesNotHaveBean(TestIncidentRestorationInitializer.class);
                });
    }

    @Test
    @DisplayName("Startup Protection — AdminDataInitializer and TestIncidentRestorationInitializer are excluded when prod active even if dev specified")
    void initializersDisabledIfBothDevAndProdActive() {
        new ApplicationContextRunner()
                .withUserConfiguration(TestIncidentRestorationInitializer.class)
                .withPropertyValues("spring.profiles.active=dev,prod")
                .run(context -> {
                    assertThat(context).doesNotHaveBean(TestIncidentRestorationInitializer.class);
                });
    }

    @Test
    @DisplayName("Startup Protection — ProductionAdminInitializer preserves existing admin record without overwriting")
    void productionAdminInitializerPreservesExistingAdmin() {
        UserRepository mockRepo = Mockito.mock(UserRepository.class);
        PasswordEncoder mockEncoder = Mockito.mock(PasswordEncoder.class);
        User existing = new User("admin@smartcomplaint.internal", "existingHash", "Existing Admin", Role.ROLE_ADMIN);
        when(mockRepo.findByEmail("admin@smartcomplaint.internal")).thenReturn(Optional.of(existing));

        ProductionAdminInitializer initializer = new ProductionAdminInitializer(mockRepo, mockEncoder);
        ReflectionTestUtils.setField(initializer, "adminEmail", "ADMIN@smartcomplaint.internal");
        ReflectionTestUtils.setField(initializer, "adminPassword", "NewSecretPass123!");

        initializer.run();

        verify(mockRepo, never()).save(any(User.class));
        assertThat(existing.getPasswordHash()).isEqualTo("existingHash");
    }

    @Test
    @DisplayName("Startup Protection — ProductionAdminInitializer provisions initial admin on clean database")
    void productionAdminInitializerProvisionsFirstAdmin() {
        UserRepository mockRepo = Mockito.mock(UserRepository.class);
        PasswordEncoder mockEncoder = Mockito.mock(PasswordEncoder.class);
        when(mockRepo.findByEmail("admin@smartcomplaint.internal")).thenReturn(Optional.empty());
        when(mockEncoder.encode("InitialPass123!")).thenReturn("encodedInitialHash");

        ProductionAdminInitializer initializer = new ProductionAdminInitializer(mockRepo, mockEncoder);
        ReflectionTestUtils.setField(initializer, "adminEmail", "  ADMIN@smartcomplaint.internal ");
        ReflectionTestUtils.setField(initializer, "adminPassword", " InitialPass123! ");

        initializer.run();

        verify(mockRepo).save(argThat(saved ->
            "admin@smartcomplaint.internal".equals(saved.getEmail())
                && "encodedInitialHash".equals(saved.getPasswordHash())
                && Role.ROLE_ADMIN == saved.getRole()
                && saved.isActive()
                && "System Administrator".equals(saved.getFullName())
        ));
    }

    @Test
    @DisplayName("Auth Rate Limiting — AuthRateLimitFilter enforces per-IP threshold with HTTP 429")
    void authRateLimitFilterEnforcesPerIpThreshold() throws Exception {
        AuthRateLimitFilter filter = new AuthRateLimitFilter(new ObjectMapper().findAndRegisterModules(), 2, 60_000L);

        for (int i = 0; i < 2; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/auth/login");
            req.setServletPath("/api/v1/auth/login");
            req.setRemoteAddr("198.51.100.10");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, new MockFilterChain());
            assertThat(res.getStatus()).isEqualTo(200);
        }

        // 3rd request from same IP exceeds limit=2 -> 429 Too Many Requests
        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        blockedReq.setServletPath("/api/v1/auth/login");
        blockedReq.setRemoteAddr("198.51.100.10");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, new MockFilterChain());

        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getHeader("Retry-After")).isNotBlank();
        assertThat(blockedRes.getContentAsString()).contains("RATE_LIMIT_EXCEEDED");

        // Separate client IP still gets allowed
        MockHttpServletRequest otherIpReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        otherIpReq.setServletPath("/api/v1/auth/login");
        otherIpReq.setRemoteAddr("198.51.100.11");
        MockHttpServletResponse otherIpRes = new MockHttpServletResponse();
        filter.doFilter(otherIpReq, otherIpRes, new MockFilterChain());
        assertThat(otherIpRes.getStatus()).isEqualTo(200);
    }

    @Test
    @DisplayName("Auth Rate Limiting — Render proxy headers isolate real clients sharing downstream proxies")
    void authRateLimitFilterHandlesRenderReverseProxyHeaders() throws Exception {
        AuthRateLimitFilter filter = new AuthRateLimitFilter(new ObjectMapper().findAndRegisterModules(), 1, 60_000L);

        // Client A behind Render/Cloudflare multi-hop X-Forwarded-For
        MockHttpServletRequest clientAReq1 = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        clientAReq1.setServletPath("/api/v1/auth/login");
        clientAReq1.setRemoteAddr("10.0.0.5");
        clientAReq1.addHeader("X-Forwarded-For", "203.0.113.50, 172.68.10.2, 10.220.4.8");
        MockHttpServletResponse clientARes1 = new MockHttpServletResponse();
        filter.doFilter(clientAReq1, clientARes1, new MockFilterChain());
        assertThat(clientARes1.getStatus()).isEqualTo(200);

        // Client A second request exceeds limit -> 429
        MockHttpServletRequest clientAReq2 = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        clientAReq2.setServletPath("/api/v1/auth/login");
        clientAReq2.setRemoteAddr("10.0.0.5");
        clientAReq2.addHeader("X-Forwarded-For", "203.0.113.50, 172.68.10.2, 10.220.4.8");
        MockHttpServletResponse clientARes2 = new MockHttpServletResponse();
        filter.doFilter(clientAReq2, clientARes2, new MockFilterChain());
        assertThat(clientARes2.getStatus()).isEqualTo(429);

        // Client B sharing the exact same Render rightmost proxies still gets 200
        MockHttpServletRequest clientBReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        clientBReq.setServletPath("/api/v1/auth/login");
        clientBReq.setRemoteAddr("10.0.0.5");
        clientBReq.addHeader("X-Forwarded-For", "203.0.113.51, 172.68.10.2, 10.220.4.8");
        MockHttpServletResponse clientBRes = new MockHttpServletResponse();
        filter.doFilter(clientBReq, clientBRes, new MockFilterChain());
        assertThat(clientBRes.getStatus()).isEqualTo(200);

        // Cloudflare CF-Connecting-IP overrides spoofed X-Forwarded-For prefix
        MockHttpServletRequest cfReq1 = new MockHttpServletRequest("POST", "/api/v1/auth/register");
        cfReq1.setServletPath("/api/v1/auth/register");
        cfReq1.addHeader("CF-Connecting-IP", "198.51.100.77");
        cfReq1.addHeader("X-Forwarded-For", "1.1.1.1, 198.51.100.77");
        MockHttpServletResponse cfRes1 = new MockHttpServletResponse();
        filter.doFilter(cfReq1, cfRes1, new MockFilterChain());
        assertThat(cfRes1.getStatus()).isEqualTo(200);

        MockHttpServletRequest cfReq2 = new MockHttpServletRequest("POST", "/api/v1/auth/register");
        cfReq2.setServletPath("/api/v1/auth/register");
        cfReq2.addHeader("CF-Connecting-IP", "198.51.100.77");
        cfReq2.addHeader("X-Forwarded-For", "2.2.2.2, 198.51.100.77");
        MockHttpServletResponse cfRes2 = new MockHttpServletResponse();
        filter.doFilter(cfReq2, cfRes2, new MockFilterChain());
        assertThat(cfRes2.getStatus()).isEqualTo(429);
    }

    @Test
    @DisplayName("Health Environment — HealthCheckController resolves Production vs Development from Spring Environment")
    void healthControllerResolvesEnvironmentProfile() {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");
        HealthCheckController prodController = new HealthCheckController(null, prodEnv);
        assertThat(prodController.checkHealth(null).getBody().environment()).isEqualTo("Production");

        MockEnvironment devEnv = new MockEnvironment();
        devEnv.setActiveProfiles("dev");
        HealthCheckController devController = new HealthCheckController(null, devEnv);
        assertThat(devController.checkHealth(null).getBody().environment()).isEqualTo("Development");
    }
}
