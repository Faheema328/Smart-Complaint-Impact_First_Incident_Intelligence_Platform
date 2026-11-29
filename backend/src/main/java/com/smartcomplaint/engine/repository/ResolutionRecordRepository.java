package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.ResolutionRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface ResolutionRecordRepository extends JpaRepository<ResolutionRecord, UUID> {
    Optional<ResolutionRecord> findByIncidentId(UUID incidentId);
}
