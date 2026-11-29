package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.PriorityBreakdownResponse;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.PriorityAssessment;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.PriorityAssessmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class PriorityApplicationService {

    private final IncidentRepository incidentRepository;
    private final PriorityAssessmentRepository priorityAssessmentRepository;
    private final EntityMapper mapper;

    public PriorityApplicationService(IncidentRepository incidentRepository,
                                      PriorityAssessmentRepository priorityAssessmentRepository,
                                      EntityMapper mapper) {
        this.incidentRepository = incidentRepository;
        this.priorityAssessmentRepository = priorityAssessmentRepository;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public PriorityBreakdownResponse getIncidentPriority(UUID incidentId) {
        Incident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new ResourceNotFoundException("Incident not found with ID: " + incidentId));

        return priorityAssessmentRepository.findTopByIncidentIdOrderByEvaluatedAtDesc(incidentId)
            .map(mapper::toPriorityBreakdownResponse)
            .orElseGet(() -> new PriorityBreakdownResponse(
                incident.getId(),
                incident.getCurrentPriorityScore(),
                incident.getPriorityLevel(),
                50.0, 50.0, 50.0, 50.0, 0.0, 50.0,
                Map.of("severity", 50.0),
                java.time.Instant.now(),
                "1.0-ENGINE"
            ));
    }

    @Transactional(readOnly = true)
    public List<PriorityBreakdownResponse> getIncidentPriorityHistory(UUID incidentId) {
        if (!incidentRepository.existsById(incidentId)) {
            throw new ResourceNotFoundException("Incident not found with ID: " + incidentId);
        }

        List<PriorityAssessment> assessments = priorityAssessmentRepository.findByIncidentIdOrderByEvaluatedAtDesc(incidentId);
        return assessments.stream()
            .map(mapper::toPriorityBreakdownResponse)
            .collect(Collectors.toList());
    }
}
