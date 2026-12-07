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
import java.time.Instant;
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
        long totalIncidents = incidentRepository.count();
        long resolvedIncidents = incidentRepository.countByCurrentStatus(IncidentStatus.RESOLVED);
        long closedIncidents = incidentRepository.countByCurrentStatus(IncidentStatus.CLOSED);
        long activeIncidents = Math.max(0L, totalIncidents - resolvedIncidents - closedIncidents);

        long criticalIncidents = incidentRepository.countByPriorityLevel(PriorityLevel.CRITICAL);
        long highPriorityIncidents = incidentRepository.countByPriorityLevel(PriorityLevel.HIGH);
        long safetyIncidents = reportRepository.countDistinctSafetyIncidents();

        long totalReports = reportRepository.count();
        long duplicateReports = Math.max(0, totalReports - totalIncidents);
        double avgReports = totalIncidents > 0 ? (double) totalReports / totalIncidents : 0.0;
        long totalAffected = incidentRepository.sumTotalAffectedPopulation();

        return new AnalyticsOverviewResponse(
            totalIncidents, activeIncidents, resolvedIncidents, closedIncidents,
            criticalIncidents, highPriorityIncidents, safetyIncidents,
            totalReports, duplicateReports, avgReports, totalAffected
        );
    }

    @Transactional(readOnly = true)
    public PriorityDistributionResponse getPriorityDistribution() {
        long critical = incidentRepository.countByPriorityLevel(PriorityLevel.CRITICAL);
        long high = incidentRepository.countByPriorityLevel(PriorityLevel.HIGH);
        long medium = incidentRepository.countByPriorityLevel(PriorityLevel.MEDIUM);
        long low = incidentRepository.countByPriorityLevel(PriorityLevel.LOW);

        List<Object[]> rows = incidentRepository.fetchPriorityScoreSummary();
        long count = 0L;
        double avgScore = 0.0;
        double maxScore = 0.0;
        double minScore = 0.0;
        if (!rows.isEmpty() && rows.get(0) != null) {
            Object[] row = rows.get(0);
            count = toLong(row[0]);
            if (count > 0) {
                avgScore = toDouble(row[1]);
                maxScore = toDouble(row[2]);
                minScore = toDouble(row[3]);
            }
        }

        return new PriorityDistributionResponse(critical, high, medium, low, avgScore, maxScore, minScore);
    }

    @Transactional(readOnly = true)
    public StatusDistributionResponse getStatusDistribution() {
        Map<IncidentStatus, Long> counts = new EnumMap<>(IncidentStatus.class);
        for (Object[] row : incidentRepository.countGroupedByStatus()) {
            if (row[0] instanceof IncidentStatus status) {
                counts.put(status, toLong(row[1]));
            }
        }

        long reported = counts.getOrDefault(IncidentStatus.REPORTED, 0L);
        long triaged = counts.getOrDefault(IncidentStatus.TRIAGED, 0L);
        long assigned = counts.getOrDefault(IncidentStatus.ASSIGNED, 0L);
        long inProgress = counts.getOrDefault(IncidentStatus.IN_PROGRESS, 0L);
        long resolved = counts.getOrDefault(IncidentStatus.RESOLVED, 0L);
        long closed = counts.getOrDefault(IncidentStatus.CLOSED, 0L);

        return new StatusDistributionResponse(reported, triaged, assigned, inProgress, resolved, closed);
    }

    @Transactional(readOnly = true)
    public List<CategoryAnalyticsResponse> getCategoryAnalytics() {
        List<Category> categories = categoryRepository.findAll();

        Map<UUID, Object[]> incidentMetricsByCategory = new HashMap<>();
        for (Object[] row : incidentRepository.aggregateCategoryMetrics()) {
            if (row[0] instanceof UUID categoryId) {
                incidentMetricsByCategory.put(categoryId, row);
            }
        }

        Map<UUID, Long> reportCountsByCategory = new HashMap<>();
        for (Object[] row : reportRepository.countReportsGroupedByCategory()) {
            if (row[0] instanceof UUID categoryId) {
                reportCountsByCategory.put(categoryId, toLong(row[1]));
            }
        }

        List<CategoryAnalyticsResponse> result = new ArrayList<>();
        for (Category cat : categories) {
            Object[] metrics = incidentMetricsByCategory.get(cat.getId());
            long incidentCount = metrics != null ? toLong(metrics[1]) : 0L;
            long affectedPop = metrics != null ? toLong(metrics[2]) : 0L;
            long critical = metrics != null ? toLong(metrics[3]) : 0L;
            long high = metrics != null ? toLong(metrics[4]) : 0L;
            long reportCount = reportCountsByCategory.getOrDefault(cat.getId(), 0L);

            result.add(new CategoryAnalyticsResponse(
                cat.getId(), cat.getCode(), cat.getName(),
                incidentCount, reportCount, affectedPop, critical, high
            ));
        }

        result.sort(Comparator.comparingLong(CategoryAnalyticsResponse::getIncidentCount)
            .thenComparingLong(CategoryAnalyticsResponse::getAffectedPopulation).reversed());

        return result;
    }

    @Transactional(readOnly = true)
    public List<LocationAnalyticsResponse> getLocationAnalytics() {
        List<Location> locations = locationRepository.findAll();

        Map<UUID, Object[]> incidentMetricsByLocation = new HashMap<>();
        for (Object[] row : incidentRepository.aggregateLocationMetrics()) {
            if (row[0] instanceof UUID locationId) {
                incidentMetricsByLocation.put(locationId, row);
            }
        }

        List<LocationAnalyticsResponse> result = new ArrayList<>();
        for (Location loc : locations) {
            Object[] metrics = incidentMetricsByLocation.get(loc.getId());
            long incidentCount = metrics != null ? toLong(metrics[1]) : 0L;
            long activeCount = metrics != null ? toLong(metrics[2]) : 0L;
            long criticalCount = metrics != null ? toLong(metrics[3]) : 0L;
            long totalAffected = metrics != null ? toLong(metrics[4]) : 0L;

            result.add(new LocationAnalyticsResponse(
                loc.getId(), loc.getCode(), loc.getName(), loc.getBuilding(),
                incidentCount, activeCount, criticalCount, totalAffected
            ));
        }

        result.sort(Comparator.comparingLong(LocationAnalyticsResponse::getActiveIncidentCount)
            .thenComparingLong(LocationAnalyticsResponse::getTotalAffectedPopulation).reversed());

        return result;
    }

    @Transactional(readOnly = true)
    public ResolutionAnalyticsResponse getResolutionAnalytics() {
        long resolvedCount = incidentRepository.countByCurrentStatus(IncidentStatus.RESOLVED);
        long closedCount = incidentRepository.countByCurrentStatus(IncidentStatus.CLOSED);

        List<Double> resolutionDurationsSeconds = new ArrayList<>();
        for (Object[] pair : resolutionRecordRepository.findResolutionTimingPairs()) {
            if (pair[0] instanceof Instant firstReportedAt && pair[1] instanceof Instant resolvedAt) {
                double seconds = Duration.between(firstReportedAt, resolvedAt).toSeconds();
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
        List<User> operators = userRepository.findByRoleAndIsActiveTrue(Role.ROLE_OPERATOR);
        Map<UUID, List<Incident>> incidentsByOperator = incidentRepository.findByAssignedUserIsNotNull().stream()
            .filter(i -> i.getAssignedUser() != null)
            .collect(Collectors.groupingBy(i -> i.getAssignedUser().getId()));

        List<OperatorAnalyticsResponse> result = new ArrayList<>();
        for (User op : operators) {
            List<Incident> assigned = incidentsByOperator.getOrDefault(op.getId(), List.of());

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
        List<Object[]> metrics = reportRepository.findDistinctSafetyHazardIncidentMetrics();

        long safetyIncidentCount = 0L;
        long activeSafetyIncidentCount = 0L;
        long criticalSafetyCount = 0L;
        long safetyAffectedPop = 0L;

        for (Object[] row : metrics) {
            safetyIncidentCount++;
            IncidentStatus status = row[1] instanceof IncidentStatus s ? s : null;
            PriorityLevel level = row[2] instanceof PriorityLevel p ? p : null;
            if (status != IncidentStatus.RESOLVED && status != IncidentStatus.CLOSED) {
                activeSafetyIncidentCount++;
            }
            if (level == PriorityLevel.CRITICAL) {
                criticalSafetyCount++;
            }
            safetyAffectedPop += toLong(row[3]);
        }

        return new SafetyAnalyticsResponse(safetyIncidentCount, activeSafetyIncidentCount, criticalSafetyCount, safetyAffectedPop);
    }

    @Transactional(readOnly = true)
    public ClusteringAnalyticsResponse getClusteringAnalytics() {
        long totalReports = reportRepository.count();

        Map<ClusterDecisionType, Long> decisionCounts = new EnumMap<>(ClusterDecisionType.class);
        for (Object[] row : clusteringDecisionRepository.countGroupedByDecision()) {
            if (row[0] instanceof ClusterDecisionType decision) {
                decisionCounts.put(decision, toLong(row[1]));
            }
        }

        long merged = decisionCounts.getOrDefault(ClusterDecisionType.MERGE, 0L);
        long possible = decisionCounts.getOrDefault(ClusterDecisionType.POSSIBLE_MATCH, 0L);
        long newInc = decisionCounts.getOrDefault(ClusterDecisionType.CREATE_NEW, 0L);

        double mergeRate = totalReports > 0 ? (double) merged / totalReports : 0.0;
        double possibleMatchRate = totalReports > 0 ? (double) possible / totalReports : 0.0;

        return new ClusteringAnalyticsResponse(totalReports, merged, possible, newInc, mergeRate, possibleMatchRate);
    }

    @Transactional(readOnly = true)
    public TrendAnalyticsResponse getTrendAnalytics() {
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(ZoneId.systemDefault());
        Map<String, TrendAnalyticsResponse.DailyTrendPoint> dailyMap = new TreeMap<>();

        for (Instant createdAt : reportRepository.findAllCreatedAt()) {
            String date = formatter.format(createdAt);
            dailyMap.computeIfAbsent(date, d -> new TrendAnalyticsResponse.DailyTrendPoint(d, 0, 0, 0, 0));
            dailyMap.get(date).setReportCount(dailyMap.get(date).getReportCount() + 1);
        }

        for (Object[] row : incidentRepository.findIncidentTrendFields()) {
            if (row[0] instanceof Instant firstReportedAt) {
                String date = formatter.format(firstReportedAt);
                dailyMap.computeIfAbsent(date, d -> new TrendAnalyticsResponse.DailyTrendPoint(d, 0, 0, 0, 0));
                dailyMap.get(date).setIncidentCount(dailyMap.get(date).getIncidentCount() + 1);
                if (row[1] == PriorityLevel.CRITICAL) {
                    dailyMap.get(date).setCriticalCount(dailyMap.get(date).getCriticalCount() + 1);
                }
                if (row[2] == IncidentStatus.RESOLVED || row[2] == IncidentStatus.CLOSED) {
                    dailyMap.get(date).setResolvedCount(dailyMap.get(date).getResolvedCount() + 1);
                }
            }
        }

        boolean hasSufficientHistoricalData = dailyMap.size() > 1;
        String timeframe = hasSufficientHistoricalData ? "MULTI_DAY" : "SINGLE_DAY";

        return new TrendAnalyticsResponse(timeframe, hasSufficientHistoricalData, new ArrayList<>(dailyMap.values()));
    }

    private long toLong(Object value) {
        return value instanceof Number n ? n.longValue() : 0L;
    }

    private double toDouble(Object value) {
        return value instanceof Number n ? n.doubleValue() : 0.0;
    }
}
