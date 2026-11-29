package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.ClusterDecisionType;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AnalyticsApplicationService {

    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final CategoryRepository categoryRepository;
    private final LocationRepository locationRepository;
    private final ClusteringDecisionRepository clusteringDecisionRepository;
    private final ResolutionRecordRepository resolutionRecordRepository;
    private final UserRepository userRepository;
    private final EntityMapper entityMapper;

    public AnalyticsApplicationService(IncidentRepository incidentRepository,
                                       ReportRepository reportRepository,
                                       CategoryRepository categoryRepository,
                                       LocationRepository locationRepository,
                                       ClusteringDecisionRepository clusteringDecisionRepository,
                                       ResolutionRecordRepository resolutionRecordRepository,
                                       UserRepository userRepository,
                                       EntityMapper entityMapper) {
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.categoryRepository = categoryRepository;
        this.locationRepository = locationRepository;
        this.clusteringDecisionRepository = clusteringDecisionRepository;
        this.resolutionRecordRepository = resolutionRecordRepository;
        this.userRepository = userRepository;
        this.entityMapper = entityMapper;
    }

    @Transactional(readOnly = true)
    public AnalyticsOverviewResponse getOverview() {
        List<Incident> incidents = incidentRepository.findAll();
        List<Report> reports = reportRepository.findAll();

        long totalIncidents = incidents.size();
        long activeIncidents = incidents.stream()
            .filter(i -> i.getCurrentStatus() != IncidentStatus.RESOLVED && i.getCurrentStatus() != IncidentStatus.CLOSED)
            .count();
        long resolvedIncidents = incidents.stream()
            .filter(i -> i.getCurrentStatus() == IncidentStatus.RESOLVED)
            .count();
        long closedIncidents = incidents.stream()
            .filter(i -> i.getCurrentStatus() == IncidentStatus.CLOSED)
            .count();

        long criticalIncidents = incidents.stream()
            .filter(i -> i.getPriorityLevel() == PriorityLevel.CRITICAL)
            .count();
        long highPriorityIncidents = incidents.stream()
            .filter(i -> i.getPriorityLevel() == PriorityLevel.HIGH)
            .count();

        long safetyIncidents = reports.stream()
            .filter(Report::isSafetyHazard)
            .map(Report::getIncident)
            .filter(Objects::nonNull)
            .map(Incident::getId)
            .distinct()
            .count();

        long totalReports = reports.size();
        long duplicateReports = Math.max(0, totalReports - totalIncidents);
        double avgReports = totalIncidents > 0 ? (double) totalReports / totalIncidents : 0.0;
        long totalAffected = incidents.stream().mapToLong(Incident::getTotalAffectedPopulation).sum();

        return new AnalyticsOverviewResponse(
            totalIncidents, activeIncidents, resolvedIncidents, closedIncidents,
            criticalIncidents, highPriorityIncidents, safetyIncidents,
            totalReports, duplicateReports, avgReports, totalAffected
        );
    }

    @Transactional(readOnly = true)
    public PriorityDistributionResponse getPriorityDistribution() {
        List<Incident> incidents = incidentRepository.findAll();

        long critical = incidents.stream().filter(i -> i.getPriorityLevel() == PriorityLevel.CRITICAL).count();
        long high = incidents.stream().filter(i -> i.getPriorityLevel() == PriorityLevel.HIGH).count();
        long medium = incidents.stream().filter(i -> i.getPriorityLevel() == PriorityLevel.MEDIUM).count();
        long low = incidents.stream().filter(i -> i.getPriorityLevel() == PriorityLevel.LOW).count();

        DoubleSummaryStatistics stats = incidents.stream()
            .mapToDouble(Incident::getCurrentPriorityScore)
            .summaryStatistics();

        double avgScore = incidents.isEmpty() ? 0.0 : stats.getAverage();
        double maxScore = incidents.isEmpty() ? 0.0 : stats.getMax();
        double minScore = incidents.isEmpty() ? 0.0 : stats.getMin();

        return new PriorityDistributionResponse(critical, high, medium, low, avgScore, maxScore, minScore);
    }

    @Transactional(readOnly = true)
    public StatusDistributionResponse getStatusDistribution() {
        List<Incident> incidents = incidentRepository.findAll();

        long reported = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.REPORTED).count();
        long triaged = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.TRIAGED).count();
        long assigned = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.ASSIGNED).count();
        long inProgress = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.IN_PROGRESS).count();
        long resolved = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.RESOLVED).count();
        long closed = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.CLOSED).count();

        return new StatusDistributionResponse(reported, triaged, assigned, inProgress, resolved, closed);
    }

    @Transactional(readOnly = true)
    public List<CategoryAnalyticsResponse> getCategoryAnalytics() {
        List<Category> categories = categoryRepository.findAll();
        List<Incident> allIncidents = incidentRepository.findAll();
        List<Report> allReports = reportRepository.findAll();

        List<CategoryAnalyticsResponse> result = new ArrayList<>();

        for (Category cat : categories) {
            List<Incident> catIncidents = allIncidents.stream()
                .filter(i -> i.getCategory() != null && i.getCategory().getId().equals(cat.getId()))
                .collect(Collectors.toList());

            long reportCount = allReports.stream()
                .filter(r -> r.getCategory() != null && r.getCategory().getId().equals(cat.getId()))
                .count();

            long affectedPop = catIncidents.stream().mapToLong(Incident::getTotalAffectedPopulation).sum();
            long critical = catIncidents.stream().filter(i -> i.getPriorityLevel() == PriorityLevel.CRITICAL).count();
            long high = catIncidents.stream().filter(i -> i.getPriorityLevel() == PriorityLevel.HIGH).count();

            result.add(new CategoryAnalyticsResponse(
                cat.getId(), cat.getCode(), cat.getName(),
                catIncidents.size(), reportCount, affectedPop, critical, high
            ));
        }

        result.sort(Comparator.comparingLong(CategoryAnalyticsResponse::getIncidentCount)
            .thenComparingLong(CategoryAnalyticsResponse::getAffectedPopulation).reversed());

        return result;
    }

    @Transactional(readOnly = true)
    public List<LocationAnalyticsResponse> getLocationAnalytics() {
        List<Location> locations = locationRepository.findAll();
        List<Incident> allIncidents = incidentRepository.findAll();

        List<LocationAnalyticsResponse> result = new ArrayList<>();

        for (Location loc : locations) {
            List<Incident> locIncidents = allIncidents.stream()
                .filter(i -> i.getLocation() != null && i.getLocation().getId().equals(loc.getId()))
                .collect(Collectors.toList());

            long activeCount = locIncidents.stream()
                .filter(i -> i.getCurrentStatus() != IncidentStatus.RESOLVED && i.getCurrentStatus() != IncidentStatus.CLOSED)
                .count();

            long criticalCount = locIncidents.stream()
                .filter(i -> i.getPriorityLevel() == PriorityLevel.CRITICAL)
                .count();

            long totalAffected = locIncidents.stream().mapToLong(Incident::getTotalAffectedPopulation).sum();

            result.add(new LocationAnalyticsResponse(
                loc.getId(), loc.getCode(), loc.getName(), loc.getBuilding(),
                locIncidents.size(), activeCount, criticalCount, totalAffected
            ));
        }

        result.sort(Comparator.comparingLong(LocationAnalyticsResponse::getActiveIncidentCount)
            .thenComparingLong(LocationAnalyticsResponse::getTotalAffectedPopulation).reversed());

        return result;
    }

    @Transactional(readOnly = true)
    public ResolutionAnalyticsResponse getResolutionAnalytics() {
        List<ResolutionRecord> records = resolutionRecordRepository.findAll();
        List<Incident> incidents = incidentRepository.findAll();

        long resolvedCount = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.RESOLVED).count();
        long closedCount = incidents.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.CLOSED).count();

        List<Double> resolutionDurationsSeconds = new ArrayList<>();

        for (ResolutionRecord record : records) {
            Incident incident = record.getIncident();
            if (incident != null && incident.getFirstReportedAt() != null && record.getResolvedAt() != null) {
                double seconds = Duration.between(incident.getFirstReportedAt(), record.getResolvedAt()).toSeconds();
                if (seconds >= 0) {
                    resolutionDurationsSeconds.add(seconds);
                }
            }
        }

        boolean hasData = !resolutionDurationsSeconds.isEmpty();
        Double avgTime = hasData ? resolutionDurationsSeconds.stream().mapToDouble(Double::doubleValue).average().orElse(0.0) : null;
        Double minTime = hasData ? resolutionDurationsSeconds.stream().mapToDouble(Double::doubleValue).min().orElse(0.0) : null;
        Double maxTime = hasData ? resolutionDurationsSeconds.stream().mapToDouble(Double::doubleValue).max().orElse(0.0) : null;
        Double avgClosureTime = null; // No separate closure record entity

        return new ResolutionAnalyticsResponse(resolvedCount, closedCount, avgTime, minTime, maxTime, avgClosureTime, hasData);
    }

    @Transactional(readOnly = true)
    public List<OperatorAnalyticsResponse> getOperatorAnalytics() {
        List<User> operators = userRepository.findAll().stream()
            .filter(u -> u.getRole() == Role.ROLE_OPERATOR && u.isActive())
            .collect(Collectors.toList());

        List<Incident> allIncidents = incidentRepository.findAll();

        List<OperatorAnalyticsResponse> result = new ArrayList<>();

        for (User op : operators) {
            List<Incident> assigned = allIncidents.stream()
                .filter(i -> i.getAssignedUser() != null && i.getAssignedUser().getId().equals(op.getId()))
                .collect(Collectors.toList());

            long assignedCount = assigned.size();
            long inProgress = assigned.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.IN_PROGRESS).count();
            long resolved = assigned.stream().filter(i -> i.getCurrentStatus() == IncidentStatus.RESOLVED || i.getCurrentStatus() == IncidentStatus.CLOSED).count();
            long criticalHigh = assigned.stream().filter(i -> i.getPriorityLevel() == PriorityLevel.CRITICAL || i.getPriorityLevel() == PriorityLevel.HIGH).count();

            result.add(new OperatorAnalyticsResponse(
                entityMapper.toUserSummaryResponse(op),
                assignedCount, inProgress, resolved, criticalHigh
            ));
        }

        return result;
    }

    @Transactional(readOnly = true)
    public SafetyAnalyticsResponse getSafetyAnalytics() {
        List<Report> safetyReports = reportRepository.findAll().stream()
            .filter(Report::isSafetyHazard)
            .collect(Collectors.toList());

        Set<Incident> safetyIncidents = safetyReports.stream()
            .map(Report::getIncident)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());

        long safetyIncidentCount = safetyIncidents.size();
        long activeSafetyIncidentCount = safetyIncidents.stream()
            .filter(i -> i.getCurrentStatus() != IncidentStatus.RESOLVED && i.getCurrentStatus() != IncidentStatus.CLOSED)
            .count();
        long criticalSafetyCount = safetyIncidents.stream()
            .filter(i -> i.getPriorityLevel() == PriorityLevel.CRITICAL)
            .count();
        long safetyAffectedPop = safetyIncidents.stream().mapToLong(Incident::getTotalAffectedPopulation).sum();

        return new SafetyAnalyticsResponse(safetyIncidentCount, activeSafetyIncidentCount, criticalSafetyCount, safetyAffectedPop);
    }

    @Transactional(readOnly = true)
    public ClusteringAnalyticsResponse getClusteringAnalytics() {
        List<ClusteringDecision> decisions = clusteringDecisionRepository.findAll();
        List<Report> reports = reportRepository.findAll();

        long totalReports = reports.size();
        long merged = decisions.stream().filter(d -> d.getDecision() == ClusterDecisionType.MERGE).count();
        long possible = decisions.stream().filter(d -> d.getDecision() == ClusterDecisionType.POSSIBLE_MATCH).count();
        long newInc = decisions.stream().filter(d -> d.getDecision() == ClusterDecisionType.CREATE_NEW).count();

        double mergeRate = totalReports > 0 ? (double) merged / totalReports : 0.0;
        double possibleMatchRate = totalReports > 0 ? (double) possible / totalReports : 0.0;

        return new ClusteringAnalyticsResponse(totalReports, merged, possible, newInc, mergeRate, possibleMatchRate);
    }

    @Transactional(readOnly = true)
    public TrendAnalyticsResponse getTrendAnalytics() {
        List<Report> reports = reportRepository.findAll();
        List<Incident> incidents = incidentRepository.findAll();

        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(ZoneId.systemDefault());

        Map<String, TrendAnalyticsResponse.DailyTrendPoint> dailyMap = new TreeMap<>();

        for (Report r : reports) {
            if (r.getCreatedAt() != null) {
                String date = formatter.format(r.getCreatedAt());
                dailyMap.computeIfAbsent(date, d -> new TrendAnalyticsResponse.DailyTrendPoint(d, 0, 0, 0, 0));
                dailyMap.get(date).setReportCount(dailyMap.get(date).getReportCount() + 1);
            }
        }

        for (Incident i : incidents) {
            if (i.getFirstReportedAt() != null) {
                String date = formatter.format(i.getFirstReportedAt());
                dailyMap.computeIfAbsent(date, d -> new TrendAnalyticsResponse.DailyTrendPoint(d, 0, 0, 0, 0));
                dailyMap.get(date).setIncidentCount(dailyMap.get(date).getIncidentCount() + 1);
                if (i.getPriorityLevel() == PriorityLevel.CRITICAL) {
                    dailyMap.get(date).setCriticalCount(dailyMap.get(date).getCriticalCount() + 1);
                }
                if (i.getCurrentStatus() == IncidentStatus.RESOLVED || i.getCurrentStatus() == IncidentStatus.CLOSED) {
                    dailyMap.get(date).setResolvedCount(dailyMap.get(date).getResolvedCount() + 1);
                }
            }
        }

        boolean hasSufficientHistoricalData = dailyMap.size() > 1;
        String timeframe = hasSufficientHistoricalData ? "MULTI_DAY" : "SINGLE_DAY";

        return new TrendAnalyticsResponse(timeframe, hasSufficientHistoricalData, new ArrayList<>(dailyMap.values()));
    }
}
