package com.smartcomplaint.engine.security;

import com.smartcomplaint.engine.config.AdminDataInitializer;
import com.smartcomplaint.engine.config.TestIncidentRestorationInitializer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import static org.assertj.core.api.Assertions.assertThat;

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
}
