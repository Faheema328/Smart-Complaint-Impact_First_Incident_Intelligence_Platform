package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.IncidentAttachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface IncidentAttachmentRepository extends JpaRepository<IncidentAttachment, UUID> {
    List<IncidentAttachment> findByIncidentIdOrderByCreatedAtDesc(UUID incidentId);
    Optional<IncidentAttachment> findByIdAndIncidentId(UUID id, UUID incidentId);
}
