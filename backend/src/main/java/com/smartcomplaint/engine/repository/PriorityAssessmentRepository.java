package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.PriorityAssessment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PriorityAssessmentRepository extends JpaRepository<PriorityAssessment, UUID> {
    List<PriorityAssessment> findByIncidentIdOrderByEvaluatedAtDesc(UUID incidentId);
    Optional<PriorityAssessment> findTopByIncidentIdOrderByEvaluatedAtDesc(UUID incidentId);
}
