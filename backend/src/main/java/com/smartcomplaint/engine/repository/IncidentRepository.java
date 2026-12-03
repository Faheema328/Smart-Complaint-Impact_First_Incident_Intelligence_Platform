package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface IncidentRepository extends JpaRepository<Incident, UUID> {
    List<Incident> findByCurrentStatus(IncidentStatus status);
    @EntityGraph(attributePaths = {"category"})
    List<Incident> findByCurrentStatusIn(Collection<IncidentStatus> statuses);
    List<Incident> findByPriorityLevel(PriorityLevel priorityLevel);
    List<Incident> findAllByOrderByCurrentPriorityScoreDesc();
    List<Incident> findByCategoryId(UUID categoryId);
    List<Incident> findByLocationId(UUID locationId);
    List<Incident> findByAssignedUserId(UUID assignedUserId);
    long countByCurrentStatus(IncidentStatus status);
}
