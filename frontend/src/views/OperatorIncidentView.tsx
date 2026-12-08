import React, { useState, useEffect, useCallback } from 'react';
import {
  IncidentSummaryResponse,
  CategoryResponse,
  LocationResponse,
  OperationsAnalyticsResponse,
  OperatorWorkloadResponse,
  PageMetadata,
  SortDirection
} from '../types';
import { incidentApi, analyticsApi, referenceApi, workflowApi, notificationApi, parseApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { IncidentDeepDiveModal } from '../components/incidents/IncidentDeepDiveModal';
import { CitizenNotificationDrawer } from '../components/citizen/CitizenNotificationDrawer';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { StateBanner } from '../components/common/StateBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  RefreshCw, Cpu, Server, Lock, Filter, Eye, ChevronLeft, ChevronRight, Search, Copy, Check, User, Shield, Play, CheckCircle2, Activity, AlertTriangle, Clock, ShieldAlert, Bell, ArrowUpDown
} from 'lucide-react';
import { formatIncidentId } from '../utils/formatters';
import { evaluateIncidentSla } from '../utils/slaEngine';
import { clampPageIndex } from '../utils/pagination';

export const OperatorIncidentView: React.FC = () => {
  const { user, currentRole } = useAuth();
  const [incidents, setIncidents] = useState<IncidentSummaryResponse[]>([]);
  const [allIncidents, setAllIncidents] = useState<IncidentSummaryResponse[]>([]);
  const [analyticsSummary, setAnalyticsSummary] = useState<OperationsAnalyticsResponse | null>(null);
  const [workloadSummary, setWorkloadSummary] = useState<OperatorWorkloadResponse | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [locations, setLocations] = useState<LocationResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<number | string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<number | string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [openWithResolve, setOpenWithResolve] = useState<boolean>(false);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [slaFilter, setSlaFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('currentPriorityScore');
  const [direction, setDirection] = useState<SortDirection>('DESC');
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const [pageMeta, setPageMeta] = useState<PageMetadata>({
    page: 0,
    size: pageSize,
    totalElements: 0,
    totalPages: 0
  });
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadSummaryTelemetry = useCallback(async () => {
    try {
      const [analyticsRes, workloadRes, allPagesRes, catResult, locResult] = await Promise.allSettled([
        analyticsApi.getOperationsAnalytics(),
        workflowApi.getOperatorWorkload(),
        incidentApi.fetchAllIncidentPages({}, 50),
        referenceApi.getCategories(),
        referenceApi.getLocations()
      ]);

      if (analyticsRes.status === 'fulfilled') {
        setAnalyticsSummary(analyticsRes.value);
      }
      if (workloadRes.status === 'fulfilled') {
        setWorkloadSummary(workloadRes.value);
      }
      if (allPagesRes.status === 'fulfilled' && Array.isArray(allPagesRes.value)) {
        setAllIncidents(allPagesRes.value);
      }
      if (catResult.status === 'fulfilled' && Array.isArray(catResult.value)) {
        setCategories(catResult.value);
      }
      if (locResult.status === 'fulfilled' && Array.isArray(locResult.value)) {
        setLocations(locResult.value);
      }
      notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    } catch {
      // Telemetry failures should not block queue rendering
    }
  }, []);

  const matchesSlaFilter = (inc: IncidentSummaryResponse, selectedSla: string): boolean => {
    if (selectedSla === 'ALL') return true;
    const sla = evaluateIncidentSla(inc.createdAt || inc.firstReportedAt, inc.priorityLevel, inc.currentStatus, inc.resolvedAt);
    if (selectedSla === 'OVERDUE') return sla.isOverdue;
    if (selectedSla === 'APPROACHING') return sla.isApproachingDeadline;
    if (selectedSla === 'OVERDUE_OR_APPROACHING') return sla.isOverdue || sla.isApproachingDeadline;
    if (selectedSla === 'WITHIN_SLA') return sla.status === 'WITHIN_SLA';
    if (selectedSla === 'RESOLVED') return sla.status === 'RESOLVED_MET_SLA' || sla.status === 'RESOLVED_POST_SLA';
    return true;
  };

  const fetchPagedIncidents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (slaFilter === 'ALL') {
        const res = await incidentApi.getIncidents({
          page,
          size: pageSize,
          sortBy,
          direction,
          status: statusFilter,
          priorityLevel: priorityFilter,
          categoryId: categoryFilter,
          locationId: locationFilter,
          search: debouncedSearch
        });
        setIncidents(res.data);
        setPageMeta(res.page);
        if (res.page.totalPages > 0 && page >= res.page.totalPages) {
          setPage(clampPageIndex(page, res.page.totalPages));
        }
      } else {
        const allServerFiltered = await incidentApi.fetchAllIncidentPages(
          {
            sortBy,
            direction,
            status: statusFilter,
            priorityLevel: priorityFilter,
            categoryId: categoryFilter,
            locationId: locationFilter,
            search: debouncedSearch
          },
          50
        );
        const slaFiltered = allServerFiltered.filter((inc) => matchesSlaFilter(inc, slaFilter));
        const computedTotalPages = slaFiltered.length > 0 ? Math.ceil(slaFiltered.length / pageSize) : 0;
        const safePage = clampPageIndex(page, computedTotalPages);
        if (safePage !== page) {
          setPage(safePage);
        }
        setIncidents(slaFiltered.slice(safePage * pageSize, (safePage + 1) * pageSize));
        setPageMeta({
          page: safePage,
          size: pageSize,
          totalElements: slaFiltered.length,
          totalPages: computedTotalPages
        });
      }
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, sortBy, direction, statusFilter, priorityFilter, categoryFilter, locationFilter, slaFilter, debouncedSearch, refreshTick]);

  const loadData = async () => {
    setRefreshTick((t) => t + 1);
    await loadSummaryTelemetry();
  };

  useEffect(() => {
    loadSummaryTelemetry();
    const pollInterval = setInterval(() => {
      notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    }, 60000);
    return () => clearInterval(pollInterval);
  }, [loadSummaryTelemetry]);

  useEffect(() => {
    fetchPagedIncidents();
  }, [fetchPagedIncidents]);

  const isAssignedToCurrentUser = (inc: IncidentSummaryResponse): boolean => {
    if (!user) return false;
    if (inc.assignedUser?.id != null && user.id != null) {
      if (String(inc.assignedUser.id) === String(user.id)) return true;
    }
    if (inc.assignedUser?.email && user.email) {
      if (inc.assignedUser.email.trim().toLowerCase() === user.email.trim().toLowerCase()) return true;
    }
    if (inc.assignedUser?.fullName && user.fullName) {
      if (inc.assignedUser.fullName.trim().toLowerCase() === user.fullName.trim().toLowerCase()) return true;
    }
    if (inc.assignedOperatorName && user.fullName) {
      if (inc.assignedOperatorName.trim().toLowerCase() === user.fullName.trim().toLowerCase()) return true;
    }
    return false;
  };

  const canPerformWorkflow = (inc: IncidentSummaryResponse): boolean => {
    return currentRole === 'ROLE_ADMIN' || (currentRole === 'ROLE_OPERATOR' && isAssignedToCurrentUser(inc));
  };

  const kpiDataset: IncidentSummaryResponse[] = allIncidents.length > 0 ? allIncidents : incidents;
  const assignedDataset: IncidentSummaryResponse[] =
    Array.isArray(workloadSummary?.assignedIncidents) && workloadSummary.assignedIncidents.length > 0
      ? workloadSummary.assignedIncidents
      : kpiDataset.filter((i: IncidentSummaryResponse) => isAssignedToCurrentUser(i));

  // Operational KPI Metric Calculations
  const totalIncidents = analyticsSummary?.totalIncidents ?? (kpiDataset.length || pageMeta.totalElements);
  const criticalHighCount = analyticsSummary
    ? (analyticsSummary.incidentsByPriority.CRITICAL ?? 0) + (analyticsSummary.incidentsByPriority.HIGH ?? 0)
    : kpiDataset.filter((i: IncidentSummaryResponse) => i.priorityLevel === 'CRITICAL' || i.priorityLevel === 'HIGH').length;
  const myAssignedCount = typeof workloadSummary?.myAssignedIncidentsCount === 'number'
    ? workloadSummary.myAssignedIncidentsCount
    : assignedDataset.length;
  const inProgressCount = analyticsSummary
    ? (analyticsSummary.incidentsByStatus.IN_PROGRESS ?? 0)
    : kpiDataset.filter((i: IncidentSummaryResponse) => i.currentStatus === 'IN_PROGRESS').length;
  const resolvedCount = analyticsSummary
    ? (analyticsSummary.incidentsByStatus.RESOLVED ?? 0) + (analyticsSummary.incidentsByStatus.CLOSED ?? 0)
    : kpiDataset.filter((i: IncidentSummaryResponse) => i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED').length;

  // Active SLA Tracking across assigned/open incidents
  const myOverdueCount = assignedDataset.filter((i: IncidentSummaryResponse) => {
    if (i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED') return false;
    const sla = evaluateIncidentSla(i.createdAt || i.firstReportedAt, i.priorityLevel, i.currentStatus, i.resolvedAt);
    return sla.isOverdue;
  }).length;

  const myApproachingCount = assignedDataset.filter((i: IncidentSummaryResponse) => {
    if (i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED') return false;
    const sla = evaluateIncidentSla(i.createdAt || i.firstReportedAt, i.priorityLevel, i.currentStatus, i.resolvedAt);
    return sla.isApproachingDeadline;
  }).length;

  const totalPages = Math.max(1, pageMeta.totalPages);
  const paginatedIncidents = incidents;

  const handleQuickStartWork = async (incidentId: number | string) => {
    setActionLoadingId(incidentId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await workflowApi.updateStatus({
        incidentId,
        status: 'IN_PROGRESS',
        reason: 'Operator initiated investigation and active resolution work.'
      });
      setActionSuccess('Work started on incident. Status transitioned to IN_PROGRESS.');
      await loadData();
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setActionLoadingId(null);
    }
  };

  const getPriorityBadge = (level: string, score: number) => {
    const formattedScore = (score ?? 0).toFixed(1);
    switch (level) {
      case 'CRITICAL':
        return <span className="badge badge-critical">CRITICAL ({formattedScore})</span>;
      case 'HIGH':
        return <span className="badge badge-high">HIGH ({formattedScore})</span>;
      case 'MEDIUM':
        return <span className="badge badge-medium">MEDIUM ({formattedScore})</span>;
      case 'LOW':
      default:
        return <span className="badge badge-low">LOW ({formattedScore})</span>;
    }
  };

  const startCount = paginatedIncidents.length > 0 ? page * pageSize + 1 : 0;
  const endCount = Math.min(page * pageSize + paginatedIncidents.length, pageMeta.totalElements);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {/* Operations Workspace Header with Integrated Telemetry Indicators */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem',
        paddingBottom: '0.25rem'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1 className="ops-page-heading">
              Operations Workspace
            </h1>
            <span className="badge badge-success" style={{ fontSize: '0.6875rem', padding: '0.15rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="pulse-dot" style={{ width: '6px', height: '6px' }} />
              OPERATOR ACTIVE
            </span>
          </div>
          <p className="ops-page-subtitle">
            MONITOR • TRIAGE • INVESTIGATE • RESOLVE
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Engineering Telemetry Indicators Strip */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '0.35rem 0.75rem',
            fontSize: '0.72rem',
            color: '#7DD3FC',
            fontWeight: 600,
            letterSpacing: '0.04em'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Cpu size={13} style={{ color: 'var(--accent-cyan)' }} /> SYSTEM ONLINE
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Lock size={13} style={{ color: 'var(--priority-medium-accent)' }} /> REPORTS ACTIVE
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Server size={13} style={{ color: 'var(--accent-emerald)' }} /> SUPPORT AVAILABLE
            </span>
          </div>

          <button
            onClick={() => setShowNotifications(true)}
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem', position: 'relative' }}
            title="Open Operator Notification Center"
          >
            <Bell size={13} style={{ color: unreadCount > 0 ? 'var(--accent-cyan)' : 'var(--text-muted)' }} />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span
                style={{
                  backgroundColor: 'var(--accent-cyan)',
                  color: '#020617',
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  padding: '0.1rem 0.45rem',
                  borderRadius: '9999px',
                  lineHeight: 1.2
                }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          <button
            onClick={loadData}
            disabled={isLoading}
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            Refresh Queue
          </button>
        </div>
      </div>

      {/* 5 Operational KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem' }}>
        <div className="card metric-card card-accent-cyan" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-cyan">
            <Activity size={13} /> TOTAL INCIDENTS
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{totalIncidents}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>Total reported incidents</div>
        </div>
        <div className="card metric-card card-accent-red" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-red">
            <AlertTriangle size={13} /> CRITICAL / HIGH
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{criticalHighCount}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>High priority cases</div>
        </div>
        <div className="card metric-card card-accent-purple" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-violet">
            <Shield size={13} /> MY ASSIGNED
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{myAssignedCount}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>Assigned to your queue</div>
        </div>
        <div className="card metric-card card-accent-amber" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-amber">
            <Clock size={13} /> IN PROGRESS
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{inProgressCount}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>Active investigation</div>
        </div>
        <div className="card metric-card card-accent-emerald" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-emerald">
            <CheckCircle2 size={13} /> RESOLVED
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{resolvedCount}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>Successfully resolved</div>
        </div>
      </div>

      {/* State Banners */}
      {error && (
        <StateBanner
          type="error"
          title="Failed to Load Incidents"
          message={error}
          actionLabel="Retry"
          onAction={loadData}
        />
      )}
      {actionError && (
        <StateBanner
          type="error"
          title="Workflow Action Failed"
          message={actionError}
          actionLabel="Dismiss"
          onAction={() => setActionError(null)}
        />
      )}
      {actionSuccess && (
        <StateBanner
          type="success"
          title="Status Updated"
          message={actionSuccess}
          actionLabel="Dismiss"
          onAction={() => setActionSuccess(null)}
        />
      )}

      {/* Main Operational Incidents Queue Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 200px', position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search by Title, ID, Location, or Citizen..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
              className="form-control"
              style={{ paddingLeft: '2.25rem' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="th-badge th-badge-sky" style={{ fontSize: '0.6875rem' }}>
              <Filter size={11} /> FILTERS
            </span>
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Filter by category"
            >
              <option value="ALL">All Categories</option>
              {categories.map(c => (
                <option key={String(c.id)} value={String(c.id)}>{c.name}</option>
              ))}
            </select>

            <select
              value={locationFilter}
              onChange={(e) => { setLocationFilter(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Filter by location"
            >
              <option value="ALL">All Locations</option>
              {locations.map(l => (
                <option key={String(l.id)} value={String(l.id)}>{l.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Filter by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="REPORTED">REPORTED</option>
              <option value="TRIAGED">TRIAGED</option>
              <option value="ASSIGNED">ASSIGNED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CLOSED">CLOSED</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => { setPriorityFilter(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Filter by priority"
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>

            <select
              value={slaFilter}
              onChange={(e) => { setSlaFilter(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Filter by SLA deadline status"
            >
              <option value="ALL">All SLA Deadlines</option>
              <option value="OVERDUE_OR_APPROACHING">⚠️ Escalation Risk (Overdue / Approaching)</option>
              <option value="OVERDUE">🚨 Breached / Overdue</option>
              <option value="APPROACHING">⏰ Approaching Deadline</option>
              <option value="WITHIN_SLA">✅ Within SLA Window</option>
              <option value="RESOLVED">🏁 Resolved SLA Performance</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => { setSortBy(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Sort incidents by"
            >
              <option value="currentPriorityScore">Sort: Priority Score</option>
              <option value="createdAt">Sort: Reported Date</option>
              <option value="lastUpdatedAt">Sort: Last Updated</option>
              <option value="reportCount">Sort: Reports Merged</option>
              <option value="totalAffectedPopulation">Sort: Affected Count</option>
              <option value="title">Sort: Title</option>
              <option value="currentStatus">Sort: Status</option>
            </select>

            <button
              type="button"
              onClick={() => { setDirection(d => (d === 'DESC' ? 'ASC' : 'DESC')); setPage(0); }}
              className="btn btn-secondary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.65rem', fontSize: '0.78rem' }}
              aria-label="Toggle sort direction"
              title={`Sort direction: ${direction}`}
            >
              <ArrowUpDown size={13} />
              {direction}
            </button>
          </div>
        </div>

        {/* Operator SLA Urgent Warning Banner */}
        {(myOverdueCount > 0 || myApproachingCount > 0) && (
          <div style={{
            margin: '0 1rem 1rem 1rem',
            padding: '0.65rem 1rem',
            borderRadius: '8px',
            backgroundColor: myOverdueCount > 0 ? 'rgba(251, 113, 133, 0.12)' : 'rgba(251, 146, 60, 0.12)',
            border: `1px solid ${myOverdueCount > 0 ? 'rgba(251, 113, 133, 0.4)' : 'rgba(251, 146, 60, 0.4)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: myOverdueCount > 0 ? '#FDA4AF' : '#FDBA74', fontWeight: 600 }}>
              <ShieldAlert size={16} />
              <span>
                {myOverdueCount > 0
                  ? `SLA DEADLINE ALERT: ${myOverdueCount} complaint(s) assigned to you breached target SLA.`
                  : `SLA REMINDER: ${myApproachingCount} complaint(s) assigned to you approaching resolution deadline.`}
              </span>
            </div>
            <button
              onClick={() => { setSlaFilter('OVERDUE_OR_APPROACHING'); setPage(0); }}
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '0.72rem', padding: '0.25rem 0.65rem' }}
            >
              View Urgent Queue
            </button>
          </div>
        )}

        {isLoading ? (
          <div style={{ padding: '2rem' }}>
            <LoadingSkeleton count={5} />
          </div>
        ) : paginatedIncidents.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <p style={{ margin: 0, fontSize: '1rem', fontWeight: 500 }}>No matching incidents found.</p>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.875rem' }}>Try adjusting your search terms or filters.</p>
          </div>
        ) : (
          <>
            <div className="ops-table-wrapper">
              <table className="ops-command-table">
                <thead>
                  <tr>
                    <th className="th-complaint-id">
                      <span className="th-badge th-badge-sky">COMPLAINT ID</span>
                    </th>
                    <th className="th-complaint-title">
                      <span className="th-badge th-badge-cyan">COMPLAINT TITLE</span>
                    </th>
                    <th className="th-citizen-name">
                      <span className="th-badge th-badge-violet">CITIZEN NAME</span>
                    </th>
                    <th className="th-category">
                      <span className="th-badge th-badge-periwinkle">CATEGORY</span>
                    </th>
                    <th className="th-location">
                      <span className="th-badge th-badge-sky">LOCATION</span>
                    </th>
                    <th className="th-priority">
                      <span className="th-badge th-badge-amber">PRIORITY</span>
                    </th>
                    <th className="th-assigned-resolver">
                      <span className="th-badge th-badge-violet">ASSIGNED RESOLVER</span>
                    </th>
                    <th className="th-status">
                      <span className="th-badge th-badge-rose">STATUS</span>
                    </th>
                    <th className="th-sla">
                      <span className="th-badge th-badge-amber">SLA DEADLINE</span>
                    </th>
                    <th className="th-action">
                      <span className="th-badge th-badge-cyan">ACTION</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedIncidents.map((inc) => {
                    const idStr = String(inc.id);
                    const formattedId = formatIncidentId(inc);
                    const citizenDisplay = inc.citizen?.fullName || inc.citizenName || 'Unassigned';
                    const resolverDisplay = inc.assignedUser?.fullName || inc.assignedOperatorName;
                    const catDisplay = inc.categoryName || (typeof inc.category === 'object' ? inc.category?.name : inc.category) || 'General';
                    const locDisplay = inc.locationName || (typeof inc.location === 'object' ? inc.location?.name : inc.location) || 'Campus';

                    return (
                      <tr key={inc.id} className="ops-table-row">
                        {/* Compact Complaint ID with Copy Option */}
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span className="ops-id-badge">
                              {formattedId}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(formattedId);
                                setCopiedId(idStr);
                                setTimeout(() => setCopiedId(null), 2000);
                              }}
                              title="Copy Incident ID"
                              className="ops-id-copy-btn"
                            >
                              {copiedId === idStr ? (
                                <Check size={12} style={{ color: 'var(--accent-emerald)' }} />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Title */}
                        <td style={{ fontWeight: 600, color: 'var(--text-main)', maxWidth: '220px' }}>
                          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={inc.title}>
                            {inc.title}
                          </div>
                        </td>

                        {/* Real Citizen Details */}
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <User size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                            <span style={{ color: 'var(--text-main)', fontWeight: 500, fontSize: '0.8125rem' }}>
                              {citizenDisplay}
                            </span>
                          </div>
                        </td>

                        {/* Category */}
                        <td>
                          <span className="category-badge">
                            {catDisplay}
                          </span>
                        </td>

                        {/* Location */}
                        <td>
                          <span className="location-badge">
                            {locDisplay}
                          </span>
                        </td>

                        {/* Priority Score & Level */}
                        <td>
                          {getPriorityBadge(inc.priorityLevel, (inc as any).currentPriorityScore ?? inc.priorityScore)}
                        </td>

                        {/* Assigned Resolver Details */}
                        <td>
                          {resolverDisplay ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Shield size={13} style={{ color: 'var(--accent-emerald)', flexShrink: 0 }} />
                              <span style={{ color: 'var(--text-main)', fontWeight: 500, fontSize: '0.8125rem' }}>
                                {resolverDisplay}
                              </span>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-subtle)', fontStyle: 'italic', fontSize: '0.8125rem' }}>
                              Unassigned
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td>
                          <StatusBadge status={inc.currentStatus} />
                        </td>

                        {/* SLA Deadline Badge */}
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {(() => {
                            const sla = evaluateIncidentSla(inc.createdAt || inc.firstReportedAt, inc.priorityLevel, inc.currentStatus, inc.resolvedAt);
                            return (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.2rem 0.5rem',
                                borderRadius: '4px',
                                fontSize: '0.6875rem',
                                fontWeight: 700,
                                fontFamily: 'var(--font-mono)',
                                backgroundColor: sla.badgeBg,
                                color: sla.badgeColor,
                                border: `1px solid ${sla.badgeBorder}`
                              }}>
                                <Clock size={11} /> {sla.badgeLabel}
                              </span>
                            );
                          })()}
                        </td>

                        {/* Action */}
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                            <button
                              onClick={() => {
                                setOpenWithResolve(false);
                                setSelectedIncidentId(inc.id);
                              }}
                              className="btn btn-secondary btn-sm"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                              title="Investigate incident details"
                            >
                              <Eye size={13} /> Investigate
                            </button>

                            {/* Workflow actions: Only for incidents assigned to the logged-in operator (or admin) */}
                            {canPerformWorkflow(inc) && inc.currentStatus === 'ASSIGNED' && (
                              <button
                                onClick={() => handleQuickStartWork(inc.id)}
                                disabled={actionLoadingId === inc.id}
                                className="btn btn-primary btn-sm"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                                title="Start work on this assigned incident"
                              >
                                {actionLoadingId === inc.id ? (
                                  <>
                                    <RefreshCw size={13} className="spin" /> Starting...
                                  </>
                                ) : (
                                  <>
                                    <Play size={13} fill="currentColor" /> Start Work
                                  </>
                                )}
                              </button>
                            )}

                            {canPerformWorkflow(inc) && inc.currentStatus === 'IN_PROGRESS' && (
                              <button
                                onClick={() => {
                                  setOpenWithResolve(true);
                                  setSelectedIncidentId(inc.id);
                                }}
                                className="btn btn-primary btn-sm"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.3rem 0.65rem',
                                  fontSize: '0.78rem',
                                  backgroundColor: 'var(--accent-emerald)',
                                  borderColor: 'var(--accent-emerald)'
                                }}
                                title="Mark incident as resolved"
                              >
                                <CheckCircle2 size={13} /> Mark Resolved
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '0.875rem 1.25rem',
              borderTop: '1px solid var(--border-color)',
              fontSize: '0.8125rem',
              color: 'var(--text-muted)',
              flexWrap: 'wrap',
              gap: '0.75rem'
            }}>
              <div>
                <span>Showing <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{startCount}</strong> to <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{endCount}</strong> of <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{pageMeta.totalElements}</strong> incidents</span>
              </div>
              {totalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', marginRight: '0.25rem' }}>
                    Page {page + 1} of {totalPages}
                  </span>
                  <button
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Deep Dive Investigation Modal */}
      {selectedIncidentId && (
        <IncidentDeepDiveModal
          incidentId={selectedIncidentId}
          onClose={() => {
            setSelectedIncidentId(null);
            setOpenWithResolve(false);
          }}
          onIncidentUpdated={loadData}
          initialShowResolveForm={openWithResolve}
        />
      )}

      {/* Operator Notification Drawer */}
      <CitizenNotificationDrawer
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        portalLabel="OPERATOR TELEMETRY"
        onNotificationRead={() => {
          notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
        }}
        onSelectIncident={(incId) => {
          setOpenWithResolve(false);
          setSelectedIncidentId(incId);
        }}
      />
    </div>
  );
};

export default OperatorIncidentView;
