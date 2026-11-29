package com.smartcomplaint.engine.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.env.Environment;

import static org.assertj.core.api.Assertions.assertThat;

class ProductionDatabaseConfigurationTests {

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withInitializer(new org.springframework.boot.test.context.ConfigDataApplicationContextInitializer())
            .withPropertyValues("spring.profiles.active=prod");

    @Test
    @DisplayName("Production Profile — Binds PostgreSQL driver, validation DDL, and disables H2 console")
    void testProductionConfigurationDefaults() {
        contextRunner
                .withPropertyValues(
                        "SPRING_DATASOURCE_URL=jdbc:postgresql://db.prod.internal:5432/smartcomplaint",
                        "SPRING_DATASOURCE_USERNAME=prod_app_user",
                        "SPRING_DATASOURCE_PASSWORD=strong_prod_password_987",
                        "JWT_SECRET=404E635266556A586E3272357538782F413F4428472B4B6250655368566D5971"
                )
                .run(context -> {
                    assertThat(context).hasNotFailed();

                    Environment env = context.getEnvironment();
                    assertThat(env.getProperty("spring.datasource.driver-class-name"))
                            .isEqualTo("org.postgresql.Driver");
                    assertThat(env.getProperty("spring.datasource.url"))
                            .isEqualTo("jdbc:postgresql://db.prod.internal:5432/smartcomplaint");
                    assertThat(env.getProperty("spring.datasource.username"))
                            .isEqualTo("prod_app_user");
                    assertThat(env.getProperty("spring.datasource.password"))
                            .isEqualTo("strong_prod_password_987");

                    assertThat(env.getProperty("spring.jpa.hibernate.ddl-auto"))
                            .isEqualTo("validate");
                    assertThat(env.getProperty("spring.jpa.open-in-view"))
                            .isEqualTo("false");
                    assertThat(env.getProperty("spring.jpa.database-platform"))
                            .isEqualTo("org.hibernate.dialect.PostgreSQLDialect");

                    assertThat(env.getProperty("spring.flyway.enabled"))
                            .isEqualTo("true");
                    assertThat(env.getProperty("spring.flyway.validate-on-migrate"))
                            .isEqualTo("true");

                    assertThat(env.getProperty("spring.h2.console.enabled"))
                            .isEqualTo("false");
                });
    }

    @Test
    @DisplayName("Production Profile — Fallback to standard DATABASE_URL, DATABASE_USERNAME, and DATABASE_PASSWORD")
    void testProductionAlternativeEnvironmentVariables() {
        contextRunner
                .withPropertyValues(
                        "DATABASE_URL=jdbc:postgresql://cluster.prod:5432/smartcomplaint_db",
                        "DATABASE_USERNAME=cluster_admin",
                        "DATABASE_PASSWORD=cluster_secret_pwd",
                        "JWT_SECRET=404E635266556A586E3272357538782F413F4428472B4B6250655368566D5971"
                )
                .run(context -> {
                    assertThat(context).hasNotFailed();

                    Environment env = context.getEnvironment();
                    assertThat(env.getProperty("spring.datasource.url"))
                            .isEqualTo("jdbc:postgresql://cluster.prod:5432/smartcomplaint_db");
                    assertThat(env.getProperty("spring.datasource.username"))
                            .isEqualTo("cluster_admin");
                    assertThat(env.getProperty("spring.datasource.password"))
                            .isEqualTo("cluster_secret_pwd");
                });
    }

    @Test
    @DisplayName("Production Profile — Development initializers are strictly absent in prod")
    void testInitializersAbsentInProd() {
        contextRunner
                .withUserConfiguration(AdminDataInitializer.class, TestIncidentRestorationInitializer.class)
                .withPropertyValues(
                        "SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/smartcomplaint",
                        "SPRING_DATASOURCE_USERNAME=test",
                        "SPRING_DATASOURCE_PASSWORD=test",
                        "JWT_SECRET=404E635266556A586E3272357538782F413F4428472B4B6250655368566D5971"
                )
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).doesNotHaveBean(AdminDataInitializer.class);
                    assertThat(context).doesNotHaveBean(TestIncidentRestorationInitializer.class);
                });
    }
}
