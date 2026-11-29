package com.smartcomplaint.engine.security;

import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.UUID;

@Service
public class CurrentUserService {

    private final UserRepository userRepository;

    public CurrentUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public Optional<CustomUserDetails> getCurrentUserDetails() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof CustomUserDetails userDetails) {
            return Optional.of(userDetails);
        }
        return Optional.empty();
    }

    public Optional<User> getCurrentUser() {
        return getCurrentUserDetails().map(CustomUserDetails::getUser);
    }

    public UUID getCurrentUserId() {
        return getCurrentUserDetails()
            .map(CustomUserDetails::getId)
            .orElse(null);
    }

    public boolean isCurrentUserAdmin() {
        return getCurrentUser()
            .map(user -> user.getRole() == Role.ROLE_ADMIN)
            .orElse(false);
    }

    public boolean isCurrentUserOperator() {
        return getCurrentUser()
            .map(user -> user.getRole() == Role.ROLE_OPERATOR)
            .orElse(false);
    }

    public boolean isCurrentUserAdminOrOperator() {
        return getCurrentUser()
            .map(user -> user.getRole() == Role.ROLE_ADMIN || user.getRole() == Role.ROLE_OPERATOR)
            .orElse(false);
    }

    public boolean isOwnerOrAdminOrOperator(UUID ownerId) {
        if (ownerId == null) return false;
        if (isCurrentUserAdminOrOperator()) return true;
        UUID currentUserId = getCurrentUserId();
        return currentUserId != null && currentUserId.equals(ownerId);
    }
}
