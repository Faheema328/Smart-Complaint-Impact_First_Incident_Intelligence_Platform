package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.ResolutionRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ResolutionRecordRepository extends JpaRepository<ResolutionRecord, UUID> {
    Optional<ResolutionRecord> findByIncidentId(UUID incidentId);

    @Query("SELECT i.firstReportedAt, r.resolvedAt FROM ResolutionRecord r JOIN r.incident i " +
           "WHERE i.firstReportedAt IS NOT NULL AND r.resolvedAt IS NOT NULL")
    List<Object[]> findResolutionTimingPairs();
}
