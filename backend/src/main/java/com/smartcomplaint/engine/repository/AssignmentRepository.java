package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Assignment;
import com.smartcomplaint.engine.model.enums.AssignmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AssignmentRepository extends JpaRepository<Assignment, UUID> {
    List<Assignment> findByIncidentIdOrderByAssignedAtDesc(UUID incidentId);
    List<Assignment> findByAssigneeIdAndStatus(UUID assigneeId, AssignmentStatus status);
    Optional<Assignment> findTopByIncidentIdOrderByAssignedAtDesc(UUID incidentId);
}
