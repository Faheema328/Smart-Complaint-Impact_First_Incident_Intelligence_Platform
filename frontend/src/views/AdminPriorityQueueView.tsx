import React, { useState, useEffect, useCallback } from 'react';
import {
  IncidentSummaryResponse,
  CategoryResponse,
  LocationResponse,
  OperationsAnalyticsResponse,
  PageMetadata,
  SortDirection
} from '../types';
import { incidentApi, analyticsApi, referenceApi, notificationApi, parseApiError } from '../api/client';
import { AdminIncidentDetailDrawer } from '../components/admin/AdminIncidentDetailDrawer';
import { AssignStaffModal } from '../components/admin/AssignStaffModal';
import { CampusIncidentVisualizer } from '../components/admin/CampusIncidentVisualizer';
import { CitizenNotificationDrawer } from '../components/citizen/CitizenNotificationDrawer';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { StateBanner } from '../components/common/StateBanner';
import { RefreshCw, Cpu, Lock, Server, Eye, ChevronLeft, ChevronRight, Copy, Check, User, Shield, UserCheck, Activity, AlertTriangle, Clock, CheckCircle2, ShieldAlert, Bell, ArrowUpDown } from 'lucide-react';
import { formatIncidentId } from '../utils/formatters';
import { evaluateIncidentSla } from '../utils/slaEngine';
import { clampPageIndex } from '../utils/pagination';

export const AdminPriorityQueueView: React.FC = () => {
  const [incidents, setIncidents] = useState<IncidentSummaryResponse[]>([]);
  const [allIncidents, setAllIncidents] = useState<IncidentSummaryResponse[]>([]);
  const [analyticsSummary, setAnalyticsSummary] = useState<OperationsAnalyticsResponse | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [locations, setLocations] = useState<LocationResponse[]>([]);

  const [isLoadingIncidents, setIsLoadingIncidents] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<number | string | null>(null);
  const [assigningIncident, setAssigningIncident] = useState<IncidentSummaryResponse | null>(null);
  const [drawerRefreshTrigger, setDrawerRefreshTrigger] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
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
      const [analyticsRes, allPagesRes] = await Promise.allSettled([
        analyticsApi.getOperationsAnalytics(),
        incidentApi.fetchAllIncidentPages({}, 50)
      ]);
      if (analyticsRes.status === 'fulfilled') {
        setAnalyticsSummary(analyticsRes.value);
      }
      if (allPagesRes.status === 'fulfilled' && Array.isArray(allPagesRes.value)) {
        setAllIncidents(allPagesRes.value);
      }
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
    setIsLoadingIncidents(true);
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
      setIsLoadingIncidents(false);
    }
  }, [page, pageSize, sortBy, direction, statusFilter, priorityFilter, categoryFilter, locationFilter, slaFilter, debouncedSearch, refreshTick]);

  const fetchIncidents = async () => {
    setRefreshTick((t) => t + 1);
    await loadSummaryTelemetry();
  };

  const fetchReferences = async () => {
    try {
      const [catResult, locResult] = await Promise.allSettled([
        referenceApi.getCategories(),
        referenceApi.getLocations()
      ]);
      if (catResult.status === 'fulfilled' && Array.isArray(catResult.value)) {
        setCategories(catResult.value);
      }
      if (locResult.status === 'fulfilled' && Array.isArray(locResult.value)) {
        setLocations(locResult.value);
      }
    } catch (err) {
      console.error('Failed to fetch reference data:', err);
    }
  };

  useEffect(() => {
    fetchReferences();
    loadSummaryTelemetry();
    notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    const pollInterval = setInterval(() => {
      notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    }, 60000);
    return () => clearInterval(pollInterval);
  }, [loadSummaryTelemetry]);

  useEffect(() => {
    fetchPagedIncidents();
  }, [fetchPagedIncidents]);

  const kpiDataset = allIncidents.length > 0 ? allIncidents : incidents;

  const totalIncidents = analyticsSummary?.totalIncidents ?? (kpiDataset.length || pageMeta.totalElements);
  const criticalHighCount = analyticsSummary
    ? (analyticsSummary.incidentsByPriority.CRITICAL ?? 0) + (analyticsSummary.incidentsByPriority.HIGH ?? 0)
    : kpiDataset.filter(i => i.priorityLevel === 'CRITICAL' || i.priorityLevel === 'HIGH').length;
  const openCount = analyticsSummary
    ? (analyticsSummary.incidentsByStatus.REPORTED ?? 0)
      + (analyticsSummary.incidentsByStatus.TRIAGED ?? 0)
      + (analyticsSummary.incidentsByStatus.ASSIGNED ?? 0)
      + (analyticsSummary.incidentsByStatus.IN_PROGRESS ?? 0)
    : kpiDataset.filter(i => i.currentStatus !== 'RESOLVED' && i.currentStatus !== 'CLOSED').length;
  const resolvedCount = analyticsSummary
    ? (analyticsSummary.incidentsByStatus.RESOLVED ?? 0) + (analyticsSummary.incidentsByStatus.CLOSED ?? 0)
    : kpiDataset.filter(i => i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED').length;
  const safetyAlertsCount = typeof analyticsSummary?.safetyData?.safetyIncidentCount === 'number'
    ? analyticsSummary.safetyData.safetyIncidentCount
    : kpiDataset.filter(i => {
      const catName = i.categoryName || (typeof i.category === 'object' ? i.category?.name : undefined) || '';
      return catName.toLowerCase().includes('safety') || catName.toLowerCase().includes('road');
    }).length;

  // Real-time SLA Aggregation counts across all active incidents
  const overdueIncidentsCount = kpiDataset.filter(i => {
    if (i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED') return false;
    const sla = evaluateIncidentSla(i.createdAt || i.firstReportedAt, i.priorityLevel, i.currentStatus, i.resolvedAt);
    return sla.isOverdue;
  }).length;

  const approachingIncidentsCount = kpiDataset.filter(i => {
    if (i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED') return false;
    const sla = evaluateIncidentSla(i.createdAt || i.firstReportedAt, i.priorityLevel, i.currentStatus, i.resolvedAt);
    return sla.isApproachingDeadline;
  }).length;

  const paginatedIncidents = incidents;
  const totalPages = Math.max(1, pageMeta.totalPages);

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

  const getStatusBadge = (status: string) => {
    const normalized = (status || '').toUpperCase();
    switch (normalized) {
      case 'RESOLVED':
      case 'CLOSED':
        return (
          <span className="ops-badge ops-badge-resolved">
            <span className="ops-status-dot dot-resolved" />
            {normalized}
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="ops-badge ops-badge-in-progress">
            <span className="ops-status-dot dot-in-progress" />
            IN_PROGRESS
          </span>
        );
      case 'ASSIGNED':
      case 'TRIAGED':
        return (
          <span className="ops-badge ops-badge-assigned">
            <span className="ops-status-dot dot-assigned" />
            {normalized}
          </span>
        );
      case 'REPORTED':
      case 'NEW':
        return (
          <span className="ops-badge ops-badge-reported">
            <span className="ops-status-dot dot-reported" />
            {normalized}
          </span>
        );
      case 'DUPLICATE':
        return (
          <span className="ops-badge ops-badge-duplicate">
            <span className="ops-status-dot dot-duplicate" />
            DUPLICATE
          </span>
        );
      default:
        return (
          <span className="ops-badge ops-badge-default">
            <span className="ops-status-dot dot-default" />
            {normalized || 'UNKNOWN'}
          </span>
        );
    }
  };

  const startCount = paginatedIncidents.length > 0 ? page * pageSize + 1 : 0;
  const endCount = Math.min(page * pageSize + paginatedIncidents.length, pageMeta.totalElements);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {/* Operations Command Center Header with Integrated System Telemetry */}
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
              Operations Command Center
            </h1>
            <span className="badge badge-success" style={{ fontSize: '0.6875rem', padding: '0.15rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="pulse-dot" style={{ width: '6px', height: '6px' }} />
              SYSTEM OPERATIONAL
            </span>
          </div>
          <p className="ops-page-subtitle">
            MONITOR • PRIORITIZE • INVESTIGATE • RESPOND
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
              <Cpu size={13} style={{ color: 'var(--accent-cyan)' }} /> ONLINE
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Lock size={13} style={{ color: 'var(--priority-medium-accent)' }} /> ACTIVE
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Server size={13} style={{ color: 'var(--accent-emerald)' }} /> READY
            </span>
          </div>

          <button
            onClick={() => setShowNotifications(true)}
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem', position: 'relative' }}
            title="Open Admin Notification Center"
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
            onClick={fetchIncidents}
            disabled={isLoadingIncidents}
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
          >
            <RefreshCw size={13} className={isLoadingIncidents ? 'animate-spin' : ''} />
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
        <div className="card metric-card card-accent-amber" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-amber">
            <Clock size={13} /> OPEN INCIDENTS
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{openCount}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>Active operational queue</div>
        </div>
        <div className="card metric-card card-accent-emerald" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-emerald">
            <CheckCircle2 size={13} /> RESOLVED
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{resolvedCount}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>Successfully resolved</div>
        </div>
        <div className="card metric-card card-accent-purple" style={{ padding: '0.875rem 1rem' }}>
          <div className="metric-label analytics-metric-badge analytics-metric-badge-violet">
            <ShieldAlert size={13} /> SAFETY ALERTS
          </div>
          <div className="metric-value" style={{ fontSize: '1.375rem', marginTop: '0.25rem' }}>{safetyAlertsCount}</div>
          <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>Safety &amp; Infrastructure</div>
        </div>
      </div>

      {/* State Banner */}
      {error && (
        <StateBanner
          type="error"
          title="Command Center System Notice"
          message={error}
          actionLabel="Retry"
          onAction={fetchIncidents}
        />
      )}

      {/* Campus Spatial Intelligence Visualizer */}
      <CampusIncidentVisualizer
        incidents={kpiDataset}
        isLoading={isLoadingIncidents && kpiDataset.length === 0}
        error={error}
        onSelectIncident={(id) => setSelectedIncidentId(id)}
      />

      {/* Main Operational Incidents Queue Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 200px' }}>
            <input
              type="text"
              placeholder="Search by Title, ID, Location, or Citizen..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
              className="form-control"
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Filter by category"
            >
              <option value="ALL">All Categories</option>
              {categories.map(c => <option key={String(c.id)} value={String(c.id)}>{c.name}</option>)}
            </select>

            <select
              value={locationFilter}
              onChange={(e) => { setLocationFilter(e.target.value); setPage(0); }}
              className="form-control"
              style={{ width: 'auto' }}
              aria-label="Filter by location"
            >
              <option value="ALL">All Locations</option>
              {locations.map(l => <option key={String(l.id)} value={String(l.id)}>{l.name}</option>)}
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

        {/* SLA Escalation Urgent Banner */}
        {(overdueIncidentsCount > 0 || approachingIncidentsCount > 0) && (
          <div style={{
            margin: '0 1rem 1rem 1rem',
            padding: '0.65rem 1rem',
            borderRadius: '8px',
            backgroundColor: overdueIncidentsCount > 0 ? 'rgba(251, 113, 133, 0.12)' : 'rgba(251, 146, 60, 0.12)',
            border: `1px solid ${overdueIncidentsCount > 0 ? 'rgba(251, 113, 133, 0.4)' : 'rgba(251, 146, 60, 0.4)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: overdueIncidentsCount > 0 ? '#FDA4AF' : '#FDBA74', fontWeight: 600 }}>
              <ShieldAlert size={16} />
              <span>
                {overdueIncidentsCount > 0
                  ? `SLA ESCALATION ALERT: ${overdueIncidentsCount} active complaint(s) breached configured resolution SLA.`
                  : `SLA WARNING: ${approachingIncidentsCount} active complaint(s) approaching resolution deadline.`}
              </span>
            </div>
            <button
              onClick={() => { setSlaFilter('OVERDUE_OR_APPROACHING'); setPage(0); }}
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '0.72rem', padding: '0.25rem 0.65rem' }}
            >
              Filter Escalated Items
            </button>
          </div>
        )}

        {isLoadingIncidents ? (
          <div style={{ padding: '2rem' }}>
            <LoadingSkeleton count={5} />
          </div>
        ) : paginatedIncidents.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            No incidents matched your query.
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
                        <td style={{ color: 'var(--text-main)', fontSize: '0.8125rem', fontWeight: 500 }}>
                          {inc.categoryName || (typeof inc.category === 'object' ? inc.category?.name : inc.category) || 'General'}
                        </td>

                        {/* Location */}
                        <td style={{ color: '#7DD3FC', fontSize: '0.8125rem', fontWeight: 500 }}>
                          {inc.locationName || (typeof inc.location === 'object' ? inc.location?.name : inc.location) || 'Campus'}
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
                          {getStatusBadge(inc.currentStatus)}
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
                              onClick={() => setSelectedIncidentId(inc.id)}
                              className="btn btn-secondary btn-sm"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                              title="Investigate incident details"
                            >
                              <Eye size={13} /> Investigate
                            </button>
                            {inc.currentStatus !== 'CLOSED' && inc.currentStatus !== 'RESOLVED' && (
                              <button
                                onClick={() => setAssigningIncident(inc)}
                                className="btn btn-primary btn-sm"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                                title={resolverDisplay ? 'Reassign operator' : 'Assign operator'}
                              >
                                <UserCheck size={13} /> {resolverDisplay ? 'Reassign' : 'Assign'}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.875rem 1.25rem', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-subtle)', fontSize: '0.84rem', color: '#94A3B8', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <span>Showing <strong style={{ color: '#F0F9FF' }}>{startCount}</strong> to <strong style={{ color: '#F0F9FF' }}>{endCount}</strong> of <strong style={{ color: '#00D2F0' }}>{pageMeta.totalElements}</strong> incidents</span>
              </div>
              {totalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', marginRight: '0.25rem' }}>
                    Page {page + 1} of {totalPages}
                  </span>
                  <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="btn btn-secondary btn-sm">
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="btn btn-secondary btn-sm">
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Admin Incident Investigation Drawer */}
      {selectedIncidentId && (
        <AdminIncidentDetailDrawer
          incident={[...incidents, ...allIncidents].find(i => String(i.id) === String(selectedIncidentId))}
          incidentId={selectedIncidentId}
          onClose={() => setSelectedIncidentId(null)}
          onAssign={(id) => {
            const target = [...incidents, ...allIncidents].find(i => String(i.id) === String(id));
            setAssigningIncident(target || ({ id } as IncidentSummaryResponse));
          }}
          onIncidentUpdated={fetchIncidents}
          refreshTrigger={drawerRefreshTrigger}
        />
      )}

      {/* Staff Assignment Modal */}
      {assigningIncident && (
        <AssignStaffModal
          incidentId={assigningIncident.id}
          incidentTitle={assigningIncident.title}
          currentAssigneeName={assigningIncident.assignedUser?.fullName || assigningIncident.assignedOperatorName}
          incident={assigningIncident}
          allIncidents={allIncidents.length > 0 ? allIncidents : incidents}
          onClose={() => setAssigningIncident(null)}
          onAssigned={async () => {
            await fetchIncidents();
            setDrawerRefreshTrigger(k => k + 1);
          }}
        />
      )}

      {/* Admin Notification Drawer */}
      <CitizenNotificationDrawer
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        portalLabel="ADMIN TELEMETRY"
        onNotificationRead={() => {
          notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
        }}
        onSelectIncident={(incId) => {
          setSelectedIncidentId(incId);
        }}
      />
    </div>
  );
};

export default AdminPriorityQueueView;
