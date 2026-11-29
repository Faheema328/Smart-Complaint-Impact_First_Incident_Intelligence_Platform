package com.smartcomplaint.engine.config;

import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("dev")
@org.springframework.core.annotation.Order(1)
public class AdminDataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminDataInitializer.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminDataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        createOrUpdateUser("admin@smartcomplaint.com", "password123", "System Administrator", Role.ROLE_ADMIN);
        createOrUpdateUser("admin@smartcomplaint.campus", "password123", "System Administrator", Role.ROLE_ADMIN);
        createOrUpdateUser("admin@campus.edu", "password123", "System Administrator", Role.ROLE_ADMIN);
        createOrUpdateUser("operator1@smartcomplaint.com", "password123", "Primary Operator", Role.ROLE_OPERATOR);
        createOrUpdateUser("faheemshaik@campus.edu", "password123", "Faheem Shaik", Role.ROLE_USER);
    }

    private void createOrUpdateUser(String email, String rawPassword, String name, Role role) {
        String normalizedEmail = email.trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail).orElseGet(User::new);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setFullName(name);
        user.setRole(role);
        user.setActive(true);
        userRepository.save(user);
        log.info("Provisioned user account: {} ({})", normalizedEmail, role);
    }
}
