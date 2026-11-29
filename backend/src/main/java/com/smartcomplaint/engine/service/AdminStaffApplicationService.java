package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.request.CreateStaffRequest;
import com.smartcomplaint.engine.dto.response.StaffResponse;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AdminStaffApplicationService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminStaffApplicationService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public StaffResponse createStaffAccount(CreateStaffRequest request) {
        if (request == null || request.getName() == null || request.getEmail() == null || request.getPassword() == null) {
            throw new InvalidRequestException("Name, email, and password are required for staff creation");
        }

        String normalizedName = request.getName().trim();
        if (normalizedName.isEmpty()) {
            throw new InvalidRequestException("Staff name cannot be blank");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new InvalidRequestException("A user with this email address already exists");
        }

        User user = new User();
        user.setFullName(normalizedName);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        // Force role to ROLE_OPERATOR. Role field from client is never accepted.
        user.setRole(Role.ROLE_OPERATOR);
        user.setActive(true);

        User saved = userRepository.save(user);

        return new StaffResponse(
            saved.getId(),
            saved.getFullName(),
            saved.getEmail(),
            saved.getRole(),
            saved.isActive(),
            saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> getStaffList() {
        return userRepository.findAll().stream()
            .filter(u -> u.getRole() == Role.ROLE_OPERATOR || u.getRole() == Role.ROLE_ADMIN)
            .map(u -> new StaffResponse(
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getRole(),
                u.isActive(),
                u.getCreatedAt()
            ))
            .collect(Collectors.toList());
    }
}
