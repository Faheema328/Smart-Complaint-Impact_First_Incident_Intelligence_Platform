package com.smartcomplaint.engine.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.security.AuthRateLimitFilter;
import com.smartcomplaint.engine.security.CustomAccessDeniedHandler;
import com.smartcomplaint.engine.security.CustomAuthenticationEntryPoint;
import com.smartcomplaint.engine.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final CustomAuthenticationEntryPoint authenticationEntryPoint;
    private final CustomAccessDeniedHandler accessDeniedHandler;
    private final ObjectMapper objectMapper;
    private final String corsAllowedOrigins;
    private final Environment environment;
    private final int configuredAuthRateLimit;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            CustomAuthenticationEntryPoint authenticationEntryPoint,
            CustomAccessDeniedHandler accessDeniedHandler,
            ObjectMapper objectMapper,
            @Value("${cors.allowed-origins:}") String corsAllowedOrigins,
            Environment environment,
            @Value("${app.auth.rate-limit-per-minute:-1}") int configuredAuthRateLimit) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.authenticationEntryPoint = authenticationEntryPoint;
        this.accessDeniedHandler = accessDeniedHandler;
        this.objectMapper = objectMapper;
        this.corsAllowedOrigins = corsAllowedOrigins;
        this.environment = environment;
        this.configuredAuthRateLimit = configuredAuthRateLimit;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .headers(headers -> headers.frameOptions(HeadersConfigurer.FrameOptionsConfig::sameOrigin))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(exception -> exception
                .authenticationEntryPoint(authenticationEntryPoint)
                .accessDeniedHandler(accessDeniedHandler)
            )
            .authorizeHttpRequests(auth -> auth
                // Public endpoints
                .requestMatchers("/api/v1/auth/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/categories/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/locations/**").permitAll()

                // Notifications (all authenticated)
                .requestMatchers("/api/v1/notifications/**").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")

                // Communication & Attachments
                .requestMatchers(HttpMethod.GET, "/api/v1/incidents/*/comments").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.POST, "/api/v1/incidents/*/comments").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.GET, "/api/v1/incidents/*/attachments").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.POST, "/api/v1/incidents/*/attachments").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.GET, "/api/v1/attachments/**").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")

                // Incident queue and listing (Admin/Operator only)
                .requestMatchers(HttpMethod.GET, "/api/v1/incidents/queue").hasAnyAuthority("ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.GET, "/api/v1/incidents").hasAnyAuthority("ROLE_ADMIN", "ROLE_OPERATOR")

                // Incident assignment (Admin only)
                .requestMatchers(HttpMethod.POST, "/api/v1/incidents/*/assign").hasAuthority("ROLE_ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/v1/incidents/*/reassign").hasAuthority("ROLE_ADMIN")

                // Incident detail and timeline tracking (Ownership check in service layer for citizens)
                .requestMatchers(HttpMethod.GET, "/api/v1/incidents/*/status-history").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.GET, "/api/v1/incidents/*").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")

                // Admin only endpoints
                .requestMatchers("/api/v1/admin/**").hasAuthority("ROLE_ADMIN")
                .requestMatchers("/api/v1/analytics/operators").hasAuthority("ROLE_ADMIN")

                // Technician/Operator & Admin incident endpoints
                .requestMatchers("/api/v1/operator/**").hasAnyAuthority("ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers("/api/v1/analytics/**").hasAnyAuthority("ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.GET, "/api/v1/incidents/**").hasAnyAuthority("ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.POST, "/api/v1/incidents/**").hasAnyAuthority("ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/incidents/**").hasAnyAuthority("ROLE_ADMIN", "ROLE_OPERATOR")

                // Citizen / User report endpoints
                .requestMatchers(HttpMethod.POST, "/api/v1/reports").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")
                .requestMatchers(HttpMethod.GET, "/api/v1/reports/**").hasAnyAuthority("ROLE_USER", "ROLE_ADMIN", "ROLE_OPERATOR")

                // Any other request must be authenticated
                .anyRequest().authenticated()
            )
            .addFilterBefore(
                new AuthRateLimitFilter(
                    objectMapper,
                    configuredAuthRateLimit >= 0
                        ? configuredAuthRateLimit
                        : (environment.matchesProfiles("prod") ? 30 : 300)
                ),
                UsernamePasswordAuthenticationFilter.class
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(10);
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        List<String> rawOrigins = (corsAllowedOrigins == null || corsAllowedOrigins.trim().isEmpty())
                ? Collections.emptyList()
                : Arrays.stream(corsAllowedOrigins.split(","))
                        .map(String::trim)
                        .filter(s -> !s.isEmpty())
                        .collect(Collectors.toList());

        boolean isProd = environment.matchesProfiles("prod");

        if (isProd) {
            // In production: allow only explicitly configured trusted origins.
            // Do not use wildcard origins with credentials.
            List<String> trustedOrigins = rawOrigins.stream()
                    .filter(origin -> !origin.equals("*") && !origin.contains("*"))
                    .collect(Collectors.toList());

            if (!trustedOrigins.isEmpty()) {
                configuration.setAllowedOrigins(trustedOrigins);
                configuration.setAllowCredentials(true);
            } else {
                configuration.setAllowedOrigins(Collections.emptyList());
                configuration.setAllowCredentials(false);
            }
        } else {
            // Local development: use configured origins or development defaults
            List<String> origins = rawOrigins.isEmpty()
                    ? List.of("http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173", "http://127.0.0.1:3000", "http://localhost:*", "http://127.0.0.1:*")
                    : rawOrigins;

            List<String> patterns = new ArrayList<>();
            List<String> exactOrigins = new ArrayList<>();
            for (String origin : origins) {
                if (origin.contains("*")) {
                    patterns.add(origin);
                } else {
                    exactOrigins.add(origin);
                }
            }

            if (!patterns.isEmpty()) {
                patterns.addAll(exactOrigins);
                configuration.setAllowedOriginPatterns(patterns);
            } else {
                configuration.setAllowedOrigins(exactOrigins);
            }
            configuration.setAllowCredentials(true);
        }

        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Requested-With", "Origin", "Accept"));
        configuration.setExposedHeaders(List.of("Authorization", "Content-Disposition"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
