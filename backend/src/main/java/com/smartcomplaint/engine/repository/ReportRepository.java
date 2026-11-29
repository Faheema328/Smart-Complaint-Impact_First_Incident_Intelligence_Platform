package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.enums.ReportStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ReportRepository extends JpaRepository<Report, UUID> {
    List<Report> findByIncidentId(UUID incidentId);
    List<Report> findByReporterId(UUID reporterId);
    List<Report> findByIncidentIsNull();
    List<Report> findByCategoryIdAndLocationId(UUID categoryId, UUID locationId);
    List<Report> findByStatus(ReportStatus status);
    long countByIncidentId(UUID incidentId);
}
