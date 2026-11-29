package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.ClusteringDecisionResponse;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.ClusteringDecision;
import com.smartcomplaint.engine.repository.ClusteringDecisionRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ClusteringApplicationService {

    private final ClusteringDecisionRepository clusteringDecisionRepository;
    private final ReportRepository reportRepository;
    private final IncidentRepository incidentRepository;
    private final EntityMapper mapper;

    public ClusteringApplicationService(ClusteringDecisionRepository clusteringDecisionRepository,
                                        ReportRepository reportRepository,
                                        IncidentRepository incidentRepository,
                                        EntityMapper mapper) {
        this.clusteringDecisionRepository = clusteringDecisionRepository;
        this.reportRepository = reportRepository;
        this.incidentRepository = incidentRepository;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public ClusteringDecisionResponse getReportClustering(UUID reportId) {
        if (!reportRepository.existsById(reportId)) {
            throw new ResourceNotFoundException("Report not found with ID: " + reportId);
        }

        List<ClusteringDecision> decisions = clusteringDecisionRepository.findByCandidateReportId(reportId);
        if (decisions.isEmpty()) {
            throw new ResourceNotFoundException("No clustering decision record found for report ID: " + reportId);
        }

        return mapper.toClusteringDecisionResponse(decisions.get(decisions.size() - 1));
    }

    @Transactional(readOnly = true)
    public List<ClusteringDecisionResponse> getIncidentClusteringDecisions(UUID incidentId) {
        if (!incidentRepository.existsById(incidentId)) {
            throw new ResourceNotFoundException("Incident not found with ID: " + incidentId);
        }

        List<ClusteringDecision> decisions = clusteringDecisionRepository.findByCandidateIncidentId(incidentId);
        return decisions.stream()
            .map(mapper::toClusteringDecisionResponse)
            .collect(Collectors.toList());
    }
}
