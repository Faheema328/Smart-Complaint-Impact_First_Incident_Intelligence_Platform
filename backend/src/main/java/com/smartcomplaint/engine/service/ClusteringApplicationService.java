package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.ClusteringDecisionResponse;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.ClusteringDecision;
import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.ClusteringDecisionRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import com.smartcomplaint.engine.security.CurrentUserService;
import org.springframework.security.access.AccessDeniedException;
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
    private final CurrentUserService currentUserService;

    public ClusteringApplicationService(ClusteringDecisionRepository clusteringDecisionRepository,
                                        ReportRepository reportRepository,
                                        IncidentRepository incidentRepository,
                                        EntityMapper mapper,
                                        CurrentUserService currentUserService) {
        this.clusteringDecisionRepository = clusteringDecisionRepository;
        this.reportRepository = reportRepository;
        this.incidentRepository = incidentRepository;
        this.mapper = mapper;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public ClusteringDecisionResponse getReportClustering(UUID reportId) {
        Report report = reportRepository.findById(reportId)
            .orElseThrow(() -> new ResourceNotFoundException("Report not found with ID: " + reportId));

        User currentUser = currentUserService.getCurrentUser().orElse(null);
        if (currentUser != null && currentUser.getRole() == Role.ROLE_USER) {
            UUID reporterId = report.getReporter() != null ? report.getReporter().getId() : null;
            if (!currentUser.getId().equals(reporterId)) {
                throw new AccessDeniedException("Access denied: Citizens may only view clustering details for their own reports");
            }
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
