package com.smartcomplaint.engine.config;

import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Secure administrator bootstrap runner for the production ("prod") profile.
 * Only provisions an admin user if explicitly configured via environment variables.
 * Never hardcodes default credentials or secrets into source control.
 */
@Component
@Profile("prod")
@Order(1)
public class ProductionAdminInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(ProductionAdminInitializer.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${INITIAL_ADMIN_EMAIL:}")
    private String adminEmail;

    @Value("${INITIAL_ADMIN_PASSWORD:}")
    private String adminPassword;

    public ProductionAdminInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            log.info("Production admin bootstrap: INITIAL_ADMIN_EMAIL or INITIAL_ADMIN_PASSWORD not set. Skipping admin creation.");
            return;
        }

        String normalizedEmail = adminEmail.trim().toLowerCase();
        var existingAdmin = userRepository.findByEmail(normalizedEmail);
        if (existingAdmin.isPresent()) {
            log.info("Production admin bootstrap: Administrator account already exists for {}; preserving existing record.", normalizedEmail);
            return;
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(adminPassword.trim()));
        user.setFullName("System Administrator");
        user.setRole(Role.ROLE_ADMIN);
        user.setActive(true);
        userRepository.save(user);
        log.info("Production admin bootstrap: Administrator account provisioned for {}", normalizedEmail);
    }
}
