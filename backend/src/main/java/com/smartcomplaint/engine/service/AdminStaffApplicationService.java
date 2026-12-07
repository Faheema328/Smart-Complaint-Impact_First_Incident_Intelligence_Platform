package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.request.CreateStaffRequest;
import com.smartcomplaint.engine.dto.response.StaffResponse;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.CurrentUserService;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AdminStaffApplicationService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final CurrentUserService currentUserService;

    public AdminStaffApplicationService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            CurrentUserService currentUserService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.currentUserService = currentUserService;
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
        return userRepository.findByRoleIn(List.of(Role.ROLE_OPERATOR, Role.ROLE_ADMIN)).stream()
            .map(this::toStaffResponse)
            .collect(Collectors.toList());
    }

    @Transactional
    public StaffResponse updateStaffStatus(UUID staffId, boolean active) {
        User target = userRepository.findById(staffId)
            .orElseThrow(() -> new ResourceNotFoundException("Staff account not found with ID: " + staffId));

        if (target.getRole() != Role.ROLE_OPERATOR && target.getRole() != Role.ROLE_ADMIN) {
            throw new InvalidRequestException("Only staff accounts (ROLE_OPERATOR or ROLE_ADMIN) can be modified here");
        }

        UUID currentUserId = currentUserService.getCurrentUserId();
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String currentPrincipalName = authentication != null ? authentication.getName() : null;
        boolean isSelfTarget = (currentUserId != null && currentUserId.equals(target.getId()))
            || (currentPrincipalName != null && target.getEmail() != null
                && currentPrincipalName.trim().equalsIgnoreCase(target.getEmail().trim()));
        if (!active && isSelfTarget) {
            throw new InvalidRequestException("Administrators cannot deactivate their own active account");
        }

        target.setActive(active);
        User saved = userRepository.save(target);
        return toStaffResponse(saved);
    }

    private StaffResponse toStaffResponse(User u) {
        return new StaffResponse(
            u.getId(),
            u.getFullName(),
            u.getEmail(),
            u.getRole(),
            u.isActive(),
            u.getCreatedAt()
        );
    }
}
