package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface IncidentRepository extends JpaRepository<Incident, UUID>, JpaSpecificationExecutor<Incident> {
    List<Incident> findByCurrentStatus(IncidentStatus status);
    @EntityGraph(attributePaths = {"category"})
    List<Incident> findByCurrentStatusIn(Collection<IncidentStatus> statuses);
    List<Incident> findByPriorityLevel(PriorityLevel priorityLevel);
    List<Incident> findAllByOrderByCurrentPriorityScoreDesc();
    List<Incident> findByCategoryId(UUID categoryId);
    List<Incident> findByLocationId(UUID locationId);
    List<Incident> findByAssignedUserId(UUID assignedUserId);
    long countByCurrentStatus(IncidentStatus status);
    long countByCurrentStatusIn(Collection<IncidentStatus> statuses);
    long countByPriorityLevel(PriorityLevel priorityLevel);

    @EntityGraph(attributePaths = {"assignedUser"})
    List<Incident> findByAssignedUserIsNotNull();

    @Query("SELECT COALESCE(SUM(i.totalAffectedPopulation), 0) FROM Incident i")
    long sumTotalAffectedPopulation();

    @Query("SELECT COUNT(i), COALESCE(AVG(i.currentPriorityScore), 0.0), COALESCE(MAX(i.currentPriorityScore), 0.0), COALESCE(MIN(i.currentPriorityScore), 0.0) FROM Incident i")
    List<Object[]> fetchPriorityScoreSummary();

    @Query("SELECT i.currentStatus, COUNT(i) FROM Incident i GROUP BY i.currentStatus")
    List<Object[]> countGroupedByStatus();

    @Query("SELECT i.category.id, COUNT(i), COALESCE(SUM(i.totalAffectedPopulation), 0), " +
           "SUM(CASE WHEN i.priorityLevel = com.smartcomplaint.engine.model.enums.PriorityLevel.CRITICAL THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN i.priorityLevel = com.smartcomplaint.engine.model.enums.PriorityLevel.HIGH THEN 1 ELSE 0 END) " +
           "FROM Incident i WHERE i.category IS NOT NULL GROUP BY i.category.id")
    List<Object[]> aggregateCategoryMetrics();

    @Query("SELECT i.location.id, COUNT(i), " +
           "SUM(CASE WHEN i.currentStatus NOT IN (com.smartcomplaint.engine.model.enums.IncidentStatus.RESOLVED, com.smartcomplaint.engine.model.enums.IncidentStatus.CLOSED) THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN i.priorityLevel = com.smartcomplaint.engine.model.enums.PriorityLevel.CRITICAL THEN 1 ELSE 0 END), " +
           "COALESCE(SUM(i.totalAffectedPopulation), 0) " +
           "FROM Incident i WHERE i.location IS NOT NULL GROUP BY i.location.id")
    List<Object[]> aggregateLocationMetrics();

    @Query("SELECT i.firstReportedAt, i.priorityLevel, i.currentStatus FROM Incident i WHERE i.firstReportedAt IS NOT NULL")
    List<Object[]> findIncidentTrendFields();
}
