import React, { useState, useEffect } from 'react';
import { IncidentSummaryResponse, CategoryResponse, LocationResponse } from '../types';
import { incidentApi, referenceApi, workflowApi, notificationApi, parseApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { IncidentDeepDiveModal } from '../components/incidents/IncidentDeepDiveModal';
import { CitizenNotificationDrawer } from '../components/citizen/CitizenNotificationDrawer';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { StateBanner } from '../components/common/StateBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  RefreshCw, Cpu, Server, Lock, Filter, Eye, ChevronLeft, ChevronRight, Search, Copy, Check, User, Shield, Play, CheckCircle2, Activity, AlertTriangle, Clock, ShieldAlert, Bell
} from 'lucide-react';
import { formatIncidentId } from '../utils/formatters';
import { evaluateIncidentSla } from '../utils/slaEngine';

export const OperatorIncidentView: React.FC = () => {
  const { user, currentRole } = useAuth();
  const [incidents, setIncidents] = useState<IncidentSummaryResponse[]>([]);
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
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [slaFilter, setSlaFilter] = useState<string>('ALL');
  const [page, setPage] = useState(0);
  const pageSize = 10;

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [incRes, catResult, locResult] = await Promise.allSettled([
        incidentApi.getIncidents({ page: 0, size: 100 }),
        referenceApi.getCategories(),
        referenceApi.getLocations()
      ]);

      if (incRes.status === 'fulfilled') {
        const raw = incRes.value?.data;
        setIncidents(Array.isArray(raw) ? raw : []);
      } else {
        setError(parseApiError(incRes.reason));
      }

      if (catResult.status === 'fulfilled' && Array.isArray(catResult.value)) {
        setCategories(catResult.value);
      }
      if (locResult.status === 'fulfilled' && Array.isArray(locResult.value)) {
        setLocations(locResult.value);
      }
      notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const pollInterval = setInterval(() => {
      notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    }, 60000);
    return () => clearInterval(pollInterval);
  }, []);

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

  // Operational KPI Metric Calculations
  const totalIncidents = incidents.length;
  const criticalHighCount = incidents.filter(i => i.priorityLevel === 'CRITICAL' || i.priorityLevel === 'HIGH').length;
  const myAssignedCount = incidents.filter(i => isAssignedToCurrentUser(i)).length;
  const inProgressCount = incidents.filter(i => i.currentStatus === 'IN_PROGRESS').length;
  const resolvedCount = incidents.filter(i => i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED').length;

  // Active SLA Tracking across assigned/open incidents
  const myOverdueCount = incidents.filter(i => {
    if (i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED') return false;
    const sla = evaluateIncidentSla(i.createdAt || i.firstReportedAt, i.priorityLevel, i.currentStatus, i.resolvedAt);
    return sla.isOverdue && isAssignedToCurrentUser(i);
  }).length;

  const myApproachingCount = incidents.filter(i => {
    if (i.currentStatus === 'RESOLVED' || i.currentStatus === 'CLOSED') return false;
    const sla = evaluateIncidentSla(i.createdAt || i.firstReportedAt, i.priorityLevel, i.currentStatus, i.resolvedAt);
    return sla.isApproachingDeadline && isAssignedToCurrentUser(i);
  }).length;

  const filteredIncidents = incidents.filter(inc => {
    const catName = inc.categoryName || (typeof inc.category === 'object' ? inc.category?.name : undefined) || '';
    const locName = inc.locationName || (typeof inc.location === 'object' ? inc.location?.name : undefined) || '';

    const matchesSearch = searchTerm === '' ||
      inc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inc.id.toString().toLowerCase().includes(searchTerm.toLowerCase()) ||
      locName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inc.citizenName && inc.citizenName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (inc.citizen?.fullName && inc.citizen.fullName.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesCategory = categoryFilter === 'ALL' || catName === categoryFilter;
    const matchesLocation = locationFilter === 'ALL' || locName === locationFilter;
    const matchesStatus = statusFilter === 'ALL' || inc.currentStatus === statusFilter;

    // SLA Filter
    const sla = evaluateIncidentSla(inc.createdAt || inc.firstReportedAt, inc.priorityLevel, inc.currentStatus, inc.resolvedAt);
    let matchesSla = true;
    if (slaFilter === 'OVERDUE') matchesSla = sla.isOverdue;
    else if (slaFilter === 'APPROACHING') matchesSla = sla.isApproachingDeadline;
    else if (slaFilter === 'OVERDUE_OR_APPROACHING') matchesSla = sla.isOverdue || sla.isApproachingDeadline;
    else if (slaFilter === 'WITHIN_SLA') matchesSla = sla.status === 'WITHIN_SLA';
    else if (slaFilter === 'RESOLVED') matchesSla = sla.status === 'RESOLVED_MET_SLA' || sla.status === 'RESOLVED_POST_SLA';

    return matchesSearch && matchesCategory && matchesLocation && matchesStatus && matchesSla;
  });

  const totalPages = Math.max(1, Math.ceil(filteredIncidents.length / pageSize));
  const paginatedIncidents = filteredIncidents.slice(page * pageSize, (page + 1) * pageSize);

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
  const endCount = Math.min((page + 1) * pageSize, filteredIncidents.length);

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
                <option key={String(c.id)} value={c.name}>{c.name}</option>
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
                <option key={String(l.id)} value={l.name}>{l.name}</option>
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
              color: 'var(--text-muted)'
            }}>
              <div>
                <span>Showing <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{startCount}</strong> to <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{endCount}</strong> of <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{filteredIncidents.length}</strong> incidents</span>
              </div>
              {totalPages > 1 && (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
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
