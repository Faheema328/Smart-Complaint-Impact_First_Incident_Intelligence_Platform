package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.request.LoginRequest;
import com.smartcomplaint.engine.dto.request.RegisterRequest;
import com.smartcomplaint.engine.dto.response.AuthResponse;
import com.smartcomplaint.engine.dto.response.UserSummaryResponse;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthApplicationService {

    private static final Logger log = LoggerFactory.getLogger(AuthApplicationService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthApplicationService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (request == null || request.getEmail() == null || request.getPassword() == null) {
            throw new InvalidRequestException("Email and password are required for registration");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new InvalidRequestException("A user with this email address already exists");
        }

        String normalizedFullName = request.getFullName() != null ? request.getFullName().trim() : "";
        if (normalizedFullName.length() < 2 || normalizedFullName.length() > 100) {
            throw new InvalidRequestException("Full name must be between 2 and 100 characters");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setFullName(normalizedFullName);
        // Crucial security rule: Force ROLE_USER. Public registration CANNOT self-assign ADMIN or OPERATOR.
        user.setRole(Role.ROLE_USER);
        user.setActive(true);

        User savedUser = userRepository.save(user);

        String token = jwtService.generateToken(savedUser);
        UserSummaryResponse userSummary = new UserSummaryResponse(
            savedUser.getId(),
            savedUser.getEmail(),
            savedUser.getFullName(),
            savedUser.getRole()
        );

        return new AuthResponse(token, jwtService.getJwtExpirationMs() / 1000, userSummary);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        if (request == null || request.getEmail() == null || request.getPassword() == null) {
            throw new InvalidRequestException("Email and password are required for login");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        log.info("Processing login attempt for email: '{}'", normalizedEmail);

        User user = userRepository.findByEmail(normalizedEmail)
            .orElseThrow(() -> {
                log.warn("Login failed: User not found for email '{}'", normalizedEmail);
                return new InvalidRequestException("Invalid email or password");
            });

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            log.warn("Login failed: Password mismatch for user '{}'", normalizedEmail);
            throw new InvalidRequestException("Invalid email or password");
        }

        if (!user.isActive()) {
            log.warn("Login failed: Inactive user account for '{}'", normalizedEmail);
            throw new InvalidRequestException("User account is inactive. Please contact support.");
        }

        String token = jwtService.generateToken(user);
        UserSummaryResponse userSummary = new UserSummaryResponse(
            user.getId(),
            user.getEmail(),
            user.getFullName(),
            user.getRole()
        );

        return new AuthResponse(token, jwtService.getJwtExpirationMs() / 1000, userSummary);
    }
}
