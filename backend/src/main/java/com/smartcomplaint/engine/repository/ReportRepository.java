package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.enums.ReportStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface ReportRepository extends JpaRepository<Report, UUID>, JpaSpecificationExecutor<Report> {
    List<Report> findByIncidentId(UUID incidentId);
    List<Report> findByReporterId(UUID reporterId);
    Page<Report> findByReporterId(UUID reporterId, Pageable pageable);
    List<Report> findByIncidentIsNull();
    List<Report> findByCategoryIdAndLocationId(UUID categoryId, UUID locationId);
    List<Report> findByStatus(ReportStatus status);
    long countByIncidentId(UUID incidentId);

    @Query("SELECT COUNT(DISTINCT r.incident.id) FROM Report r WHERE r.isSafetyHazard = true AND r.incident IS NOT NULL")
    long countDistinctSafetyIncidents();

    @Query("SELECT DISTINCT i.id, i.currentStatus, i.priorityLevel, i.totalAffectedPopulation " +
           "FROM Report r JOIN r.incident i WHERE r.isSafetyHazard = true")
    List<Object[]> findDistinctSafetyHazardIncidentMetrics();

    @Query("SELECT r.category.id, COUNT(r) FROM Report r WHERE r.category IS NOT NULL GROUP BY r.category.id")
    List<Object[]> countReportsGroupedByCategory();

    @Query("SELECT r.createdAt FROM Report r WHERE r.createdAt IS NOT NULL")
    List<Instant> findAllCreatedAt();
}
