package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.Role;
import java.time.Instant;
import java.util.UUID;

public class StaffResponse {
    private UUID id;
    private String name;
    private String email;
    private Role role;
    private boolean active;
    private Instant createdAt;

    public StaffResponse() {}

    public StaffResponse(UUID id, String name, String email, Role role, boolean active, Instant createdAt) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.role = role;
        this.active = active;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
