import React, { useState, useEffect, useCallback } from 'react';
import {
  IncidentSummaryResponse,
  CitizenTrackedReport,
  CategoryResponse,
  LocationResponse,
  ImpactRippleResponse,
  PageMetadata,
  SortDirection
} from '../types';
import { reportApi, incidentApi, referenceApi, notificationApi, parseApiError } from '../api/client';

import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { StateBanner } from '../components/common/StateBanner';
import { PriorityBadge } from '../components/common/PriorityBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import { ReportDetailDrawer } from '../components/citizen/ReportDetailDrawer';
import { CitizenNotificationDrawer } from '../components/citizen/CitizenNotificationDrawer';
import { CitizenMetricsStrip } from '../components/citizen/CitizenMetricsStrip';
import { CitizenImpactPreview } from '../components/citizen/CitizenImpactPreview';
import { useAuth } from '../context/AuthContext';
import { Send, RefreshCw, Cpu, Lock, Server, PlusCircle, Eye, ChevronLeft, ChevronRight, ShieldAlert, Sparkles, Layers, MapPin, Inbox, X, AlertTriangle, FileText, Activity, Filter, Bell, ArrowUpDown } from 'lucide-react';
import { formatIncidentId } from '../utils/formatters';
import { clampPageIndex } from '../utils/pagination';

export const CitizenReportView: React.FC = () => {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<CitizenTrackedReport[]>([]);
  const [metricsReports, setMetricsReports] = useState<CitizenTrackedReport[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [locations, setLocations] = useState<LocationResponse[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<CitizenTrackedReport | IncidentSummaryResponse | null>(null);
  const [latestRipple, setLatestRipple] = useState<ImpactRippleResponse | null>(null);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Separate loading state for reference data (categories + locations)
  // This is intentionally decoupled from the reports load so a reports failure
  // never leaves the selects in a stuck/empty state.
  const [isLoadingRefs, setIsLoadingRefs] = useState(true);
  const [refsError, setRefsError] = useState<string | null>(null);

  // Form State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  // UUID strings — NOT numbers. Backend CategoryResponse.id and LocationResponse.id are UUIDs.
  // Using Number() on a UUID string produces NaN, which is falsy, breaking form validation.
  const [categoryId, setCategoryId] = useState<string>('');
  const [locationId, setLocationId] = useState<string>('');
  const [estimatedPopulation, setEstimatedPopulation] = useState<number>(5);
  const [severity, setSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [urgency, setUrgency] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [isSafetyHazard, setIsSafetyHazard] = useState(false);

  // Queue table filters
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('createdAt');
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

  const loadMetricsReports = useCallback(async () => {
    try {
      const allMyReports = await reportApi.fetchAllMyReports({}, 50);
      setMetricsReports(Array.isArray(allMyReports) ? allMyReports : []);
    } catch {
      // Metrics fallback uses currently loaded page if background fetch fails
    }
  }, []);

  // Load citizen's own paginated/filtered reports from server
  const fetchPagedReports = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await reportApi.getMyReports({
        page,
        size: pageSize,
        sortBy,
        direction,
        status: statusFilter,
        categoryId: categoryFilter,
        locationId: locationFilter,
        search: debouncedSearch
      });
      setIncidents(Array.isArray(res.data) ? res.data : []);
      setPageMeta(res.page);
      if (res.page.totalPages > 0 && page >= res.page.totalPages) {
        setPage(clampPageIndex(page, res.page.totalPages));
      }
      notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, sortBy, direction, statusFilter, categoryFilter, locationFilter, debouncedSearch, refreshTick]);

  const loadData = async () => {
    setRefreshTick((t) => t + 1);
    await loadMetricsReports();
  };

  // Load categories and locations independently.
  const loadReferenceData = async () => {
    setIsLoadingRefs(true);
    setRefsError(null);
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
      if (catResult.status === 'rejected' && locResult.status === 'rejected') {
        setRefsError('Failed to load categories and campus locations.');
      }
    } catch (err) {
      setRefsError(parseApiError(err));
    } finally {
      setIsLoadingRefs(false);
    }
  };

  useEffect(() => {
    loadReferenceData(); // independent
    loadMetricsReports();
    const pollInterval = setInterval(() => {
      notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
    }, 60000);
    return () => clearInterval(pollInterval);
  }, [loadMetricsReports]);

  useEffect(() => {
    fetchPagedReports();
  }, [fetchPagedReports]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();

    if (!trimmedTitle) {
      setFormError('Incident title is required.');
      return;
    }
    if (trimmedTitle.length < 3 || trimmedTitle.length > 150) {
      setFormError('Title must be between 3 and 150 characters.');
      return;
    }
    if (!trimmedDesc) {
      setFormError('Description is required.');
      return;
    }
    if (trimmedDesc.length < 5 || trimmedDesc.length > 2000) {
      setFormError('Description must be between 5 and 2000 characters.');
      return;
    }
    if (!categoryId) {
      setFormError('Please select a complaint category.');
      return;
    }
    if (!locationId) {
      setFormError('Please select a campus location.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    setFormSuccess(null);

    try {
      const rippleResponse = await incidentApi.createIncident({
        title: trimmedTitle,
        description: trimmedDesc,
        categoryId: categoryId,
        locationId: locationId,
        estimatedAffectedPopulation: Math.max(1, Number(estimatedPopulation) || 1),
        userReportedSeverity: severity === 'HIGH' ? 8 : severity === 'LOW' ? 2 : 5,
        userReportedUrgency: urgency === 'HIGH' ? 8 : urgency === 'LOW' ? 2 : 5,
        isSafetyHazard: isSafetyHazard
      });
      setLatestRipple(rippleResponse);
      setFormSuccess('Incident report submitted and evaluated successfully!');
      setTitle('');
      setDescription('');
      setCategoryId('');
      setLocationId('');
      setEstimatedPopulation(5);
      setSeverity('MEDIUM');
      setUrgency('MEDIUM');
      setIsSafetyHazard(false);
      setShowCreateModal(false);
      loadData();
    } catch (err) {
      setFormError(parseApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveFilters =
    debouncedSearch !== ''
    || categoryFilter !== 'ALL'
    || locationFilter !== 'ALL'
    || statusFilter !== 'ALL';

  const paginatedIncidents = incidents;
  const totalPages = Math.max(1, pageMeta.totalPages);
  const startCount = paginatedIncidents.length > 0 ? page * pageSize + 1 : 0;
  const endCount = Math.min(page * pageSize + paginatedIncidents.length, pageMeta.totalElements);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      {/* Top Engineering Telemetry Bar */}
      <div style={{
        backgroundColor: 'rgba(16, 23, 38, 0.65)',
        backdropFilter: 'blur(12px)',
        color: 'var(--text-muted)',
        padding: '0.625rem 1.25rem',
        borderRadius: '10px',
        fontSize: '0.75rem',
        fontWeight: 600,
        letterSpacing: '0.05em',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        border: '1px solid var(--border-color)',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-emerald)' }}>
          <span style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: 'var(--accent-emerald)',
            boxShadow: '0 0 10px var(--accent-emerald-glow)',
            display: 'inline-block'
          }}></span>
          ENGINE STATUS: OPERATIONAL
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Cpu size={14} style={{ color: 'var(--accent-cyan)' }} /> SYSTEM ONLINE
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Lock size={14} style={{ color: 'var(--accent-amber)' }} /> REPORTS ACTIVE
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Server size={14} style={{ color: 'var(--accent-emerald)' }} /> SUPPORT AVAILABLE
          </span>
        </div>
      </div>

      {/* Citizen Workspace Hero Card */}
      <div className="card citizen-workspace-hero" style={{
        position: 'relative',
        padding: '1.75rem 2rem',
        backgroundColor: 'var(--bg-surface)',
        backgroundImage: 'radial-gradient(460px 240px at 12% 20%, rgba(34, 211, 238, 0.08) 0%, rgba(59, 130, 246, 0.03) 50%, transparent 85%)',
        border: '1px solid rgba(34, 211, 238, 0.20)',
        borderTop: '3px solid var(--accent-cyan)',
        borderRadius: '14px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.02)',
        overflow: 'hidden',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1.5rem'
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxWidth: '680px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span className="badge badge-tech" style={{ fontSize: '0.6875rem' }}>
              <Sparkles size={12} /> CITIZEN WORKSPACE
            </span>
            <span className="badge badge-secondary" style={{ fontSize: '0.6875rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent-emerald)', display: 'inline-block' }}></span>
              AUTHENTICATED ACTIVE
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="icon-pod icon-pod-cyan" style={{ width: '42px', height: '42px', borderRadius: '10px' }}>
              <ShieldAlert size={22} />
            </div>
            <h1 style={{
              fontSize: '1.65rem',
              fontWeight: 800,
              margin: 0,
              color: 'var(--text-main)',
              letterSpacing: '-0.02em',
              lineHeight: 1.2
            }}>
              {user?.fullName ? `Welcome back, ${user.fullName}` : 'Citizen Incident Portal'}
            </h1>
          </div>

          <p style={{
            fontSize: '0.875rem',
            color: 'var(--text-muted)',
            margin: 0,
            lineHeight: 1.55
          }}>
            Report campus issues, monitor real-time Smart Priority Routing, and track resolution lifecycle updates across Dhaanish Chennai College of Engineering (DACE) facilities.
          </p>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setShowNotifications(true)}
            className="btn btn-secondary btn-sm"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              position: 'relative'
            }}
            title="Open Citizen Notification Center"
          >
            <Bell size={14} style={{ color: unreadCount > 0 ? 'var(--accent-cyan)' : 'var(--text-muted)' }} />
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
                  boxShadow: '0 0 10px rgba(34, 211, 238, 0.6)',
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
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <PlusCircle size={16} />
            Report New Incident
          </button>
        </div>
      </div>

      {/* Citizen Personal Metrics Strip */}
      <CitizenMetricsStrip incidents={metricsReports.length > 0 ? metricsReports : incidents} />

      {/* Impact Ripple Intelligence Panel */}
      {latestRipple && (
        <CitizenImpactPreview
          ripple={latestRipple}
          onDismiss={() => setLatestRipple(null)}
          onViewDetails={(inc) => setSelectedIncident(inc)}
        />
      )}

      {/* Success Notification Banner (fallback when preview dismissed) */}
      {formSuccess && !latestRipple && (
        <StateBanner
          type="success"
          title="Incident Submitted"
          message={formSuccess}
        />
      )}

      {/* Error State Banner */}
      {error && (
        <StateBanner
          type="error"
          title="Unable to Load Campus Incidents"
          message={error}
          actionLabel="Retry"
          onAction={loadData}
        />
      )}

      {/* Reported Campus Incidents */}
      <div className="card my-reports-card" style={{
        padding: 0,
        overflow: 'hidden',
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderTop: '2px solid rgba(34, 211, 238, 0.4)',
        borderRadius: '14px',
        boxShadow: 'var(--shadow-md), 0 0 0 1px rgba(255, 255, 255, 0.02)',
        position: 'relative'
      }}>
        {/* Section Header */}
        <div style={{
          padding: '1.125rem 1.5rem',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          backgroundColor: 'rgba(255, 255, 255, 0.015)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="icon-pod icon-pod-cyan" style={{ width: '34px', height: '34px', borderRadius: '8px' }}>
              <Layers size={17} />
            </div>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.01em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="th-badge th-badge-cyan" style={{ fontSize: '0.8125rem', padding: '0.25rem 0.65rem' }}>MY SUBMITTED INCIDENTS QUEUE</span>
                <span className="th-badge th-badge-cyan" style={{ fontSize: '0.6875rem', padding: '0.15rem 0.5rem' }}>
                  {pageMeta.totalElements} {pageMeta.totalElements === 1 ? 'REPORT' : 'REPORTS'}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                Real-time incident dispatch queue &amp; lifecycle tracker
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              onClick={loadData}
              disabled={isLoading}
              className="btn btn-secondary btn-sm"
              title="Refresh queue"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
            >
              <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div style={{ padding: '2rem 1.5rem' }}>
            <LoadingSkeleton count={5} />
          </div>
        ) : !hasActiveFilters && pageMeta.totalElements === 0 && incidents.length === 0 ? (
          <div style={{
            padding: '3.75rem 1.5rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.85rem'
          }}>
            <div className="icon-pod icon-pod-cyan icon-pod-lg" style={{ marginBottom: '0.25rem', width: '52px', height: '52px', borderRadius: '12px' }}>
              <Inbox size={26} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="ops-badge ops-badge-reported" style={{ fontSize: '0.6875rem' }}>
                <span className="ops-status-dot dot-reported" />
                INTAKE STANDBY • 0 ACTIVE ISSUES
              </span>
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#F0F9FF', margin: 0, letterSpacing: '-0.01em' }}>
              No Campus Incidents Reported Yet
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#C4B5FD', maxWidth: '440px', margin: 0, lineHeight: 1.55 }}>
              You haven't filed any campus reports. When you submit an issue, live prioritization, cluster tracking, and resolution milestones will appear here.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn btn-primary"
              style={{
                marginTop: '0.75rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.625rem 1.25rem',
                fontWeight: 700,
                fontSize: '0.875rem',
                boxShadow: '0 0 16px rgba(0, 210, 240, 0.35)'
              }}
            >
              <PlusCircle size={16} /> Report Your First Incident
            </button>
          </div>
        ) : (
          <>
            {/* Queue Filter Toolbar */}
            <div style={{
              padding: '0.875rem 1.25rem',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'rgba(255, 255, 255, 0.01)'
            }}>
              <div style={{ flex: '1 1 200px' }}>
                <input
                  type="text"
                  placeholder="Search reports by Title, ID, or Location..."
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
                  className="form-control"
                  id="citizen-filter-search"
                />
              </div>

              <div style={{ display: 'flex', gap: '0.625rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="th-badge th-badge-sky" style={{ fontSize: '0.6875rem' }}>
                  <Filter size={11} /> FILTERS
                </span>
                <select
                  value={categoryFilter}
                  onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
                  className="form-control"
                  style={{ width: 'auto' }}
                  id="citizen-filter-category"
                  aria-label="Filter queue by category"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map(c => <option key={String(c.id)} value={String(c.id)}>{c.name}</option>)}
                </select>

                <select
                  value={locationFilter}
                  onChange={(e) => { setLocationFilter(e.target.value); setPage(0); }}
                  className="form-control"
                  style={{ width: 'auto' }}
                  id="citizen-filter-location"
                  aria-label="Filter queue by location"
                >
                  <option value="ALL">All Locations</option>
                  {locations.map(l => <option key={String(l.id)} value={String(l.id)}>{l.name}</option>)}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
                  className="form-control"
                  style={{ width: 'auto' }}
                  id="citizen-filter-status"
                  aria-label="Filter queue by report status"
                >
                  <option value="ALL">All Report States</option>
                  <option value="SUBMITTED">SUBMITTED</option>
                  <option value="LINKED">LINKED</option>
                  <option value="DISMISSED">DISMISSED</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => { setSortBy(e.target.value); setPage(0); }}
                  className="form-control"
                  style={{ width: 'auto' }}
                  id="citizen-sort-by"
                  aria-label="Sort reports by"
                >
                  <option value="createdAt">Sort: Date Filed</option>
                  <option value="userReportedSeverity">Sort: Severity</option>
                  <option value="estimatedAffectedPeople">Sort: Affected People</option>
                  <option value="title">Sort: Title</option>
                  <option value="status">Sort: Report State</option>
                </select>

                <button
                  type="button"
                  onClick={() => { setDirection(d => (d === 'DESC' ? 'ASC' : 'DESC')); setPage(0); }}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.65rem', fontSize: '0.78rem' }}
                  aria-label="Toggle report sort direction"
                  title={`Sort direction: ${direction}`}
                >
                  <ArrowUpDown size={13} />
                  {direction}
                </button>
              </div>
            </div>

            {paginatedIncidents.length === 0 ? (
              <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  No Matching Reports Found
                </div>
                <p style={{ fontSize: '0.8125rem', margin: '0 0 1rem 0' }}>
                  No reports match the active search or category/location filters.
                </p>
                <button
                  onClick={() => { setSearchTerm(''); setCategoryFilter('ALL'); setLocationFilter('ALL'); setStatusFilter('ALL'); setPage(0); }}
                  className="btn btn-secondary btn-sm"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                <div className="ops-table-wrapper">
                  <table className="ops-command-table">
                    <thead>
                      <tr>
                        <th className="th-complaint-id" style={{ width: '130px' }}>
                          <span className="th-badge th-badge-sky">COMPLAINT ID</span>
                        </th>
                        <th className="th-complaint-title">
                          <span className="th-badge th-badge-cyan">INCIDENT TITLE</span>
                        </th>
                        <th className="th-category">
                          <span className="th-badge th-badge-periwinkle">CATEGORY</span>
                        </th>
                        <th className="th-location">
                          <span className="th-badge th-badge-sky">LOCATION</span>
                        </th>
                        <th className="th-assigned-resolver">
                          <span className="th-badge th-badge-violet">AFFECTED</span>
                        </th>
                        <th className="th-priority">
                          <span className="th-badge th-badge-amber">PRIORITY</span>
                        </th>
                        <th className="th-status">
                          <span className="th-badge th-badge-rose">STATUS</span>
                        </th>
                        <th className="th-action">
                          <span className="th-badge th-badge-cyan">ACTION</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedIncidents.map((inc) => {
                        const formattedId = formatIncidentId(inc);
                        const catDisplay = inc.categoryName || (typeof inc.category === 'object' && inc.category !== null ? (inc.category as any).name : inc.category) || 'General';
                        const locDisplay = inc.locationName || 'Campus Main';

                        return (
                          <tr
                            key={inc.reportId || inc.id}
                            className="ops-table-row incident-table-row"
                            onClick={() => setSelectedIncident(inc)}
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedIncident(inc);
                              }
                            }}
                          >
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <span className="ops-id-badge">
                                {formattedId}
                              </span>
                            </td>
                            <td style={{ fontWeight: 600, color: 'var(--text-main)', maxWidth: '240px' }}>
                              <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={inc.title}>
                                {inc.title}
                              </div>
                            </td>
                            <td>
                              <span className="category-badge">
                                {catDisplay}
                              </span>
                            </td>
                            <td>
                              <span className="location-badge">
                                {locDisplay}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                <span style={{ color: 'var(--text-main)', fontWeight: 600, fontSize: '0.8125rem' }}>
                                  {inc.totalAffectedPopulation ?? 1} People
                                </span>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                                  {inc.reportCount || 1} {inc.reportCount === 1 ? 'Report' : 'Reports'}
                                </span>
                              </div>
                            </td>
                            <td>
                              <PriorityBadge
                                level={inc.priorityLevel}
                                score={inc.priorityScore}
                                pending={inc.hasLinkedIncident === false || inc.priorityLevel === null}
                              />
                            </td>
                            <td>
                              <StatusBadge status={inc.currentStatus} />
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', gap: '0.4rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedIncident(inc);
                                  }}
                                  className="btn btn-secondary btn-sm"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                                  title="Inspect incident report details"
                                >
                                  <Eye size={13} /> View Details
                                </button>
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
              padding: '0.875rem 1.5rem',
              borderTop: '1px solid var(--border-color)',
              fontSize: '0.8125rem',
              color: 'var(--text-muted)',
              backgroundColor: 'rgba(255, 255, 255, 0.01)',
              flexWrap: 'wrap',
              gap: '0.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>Showing <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{startCount}</strong> to <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{endCount}</strong> of <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{pageMeta.totalElements}</strong> reports</span>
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
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.35rem 0.65rem',
                      fontSize: '0.75rem',
                      opacity: page === 0 ? 0.45 : 1,
                      cursor: page === 0 ? 'not-allowed' : 'pointer'
                    }}
                    aria-label="Previous Page"
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                    className="btn btn-secondary btn-sm"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.35rem 0.65rem',
                      fontSize: '0.75rem',
                      opacity: page >= totalPages - 1 ? 0.45 : 1,
                      cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer'
                    }}
                    aria-label="Next Page"
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </>
    )}
  </div>

      {/* Create Incident Modal */}
      {showCreateModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowCreateModal(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowCreateModal(false);
          }}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-report-title"
        >
          <div
            className="card modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '580px',
              maxHeight: 'min(90vh, calc(100vh - 2rem))',
              overflowY: 'auto',
              padding: '1.75rem 2rem',
              position: 'relative',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid rgba(34, 211, 238, 0.22)',
              borderTop: '3px solid var(--accent-cyan)',
              borderRadius: '16px',
              backgroundImage: 'radial-gradient(460px 240px at 15% 10%, rgba(34, 211, 238, 0.07) 0%, rgba(139, 92, 246, 0.03) 50%, transparent 85%)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.03)'
            }}
          >
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '1rem',
              marginBottom: '1.25rem',
              paddingBottom: '1rem',
              borderBottom: '1px solid var(--border-color)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div className="icon-pod icon-pod-cyan" style={{ width: '40px', height: '40px', borderRadius: '10px' }}>
                  <ShieldAlert size={20} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                    <h2 id="modal-report-title" style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-main)', letterSpacing: '-0.01em' }}>
                      Report New Incident
                    </h2>
                    <span className="badge badge-tech" style={{ fontSize: '0.65rem', padding: '0.1rem 0.45rem' }}>
                      <Sparkles size={10} /> INGRESS
                    </span>
                  </div>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
                    Describe the issue and route it through Smart Priority Routing.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="modal-close-btn"
                title="Close modal (Esc)"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            {formError && (
              <div style={{ marginBottom: '1.25rem' }}>
                <StateBanner type="error" title="Submission Error" message={formError} />
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* SECTION 1: ISSUE DETAILS */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ paddingBottom: '0.4rem', borderBottom: '1px solid var(--border-light)' }}>
                  <span className="th-badge th-badge-cyan" style={{ fontSize: '0.6875rem' }}>
                    <FileText size={12} /> ISSUE DETAILS
                  </span>
                </div>

                <div>
                  <label htmlFor="report-title-input" className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <span>Incident Title <span style={{ color: 'var(--accent-cyan)' }}>*</span></span>
                    <span className="th-badge th-badge-sky" style={{ fontSize: '0.6rem', padding: '0.08rem 0.35rem' }}>REQUIRED</span>
                  </label>
                  <input
                    id="report-title-input"
                    type="text"
                    placeholder="e.g. Water Pipeline Leakage in Hostel B"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="form-control"
                    required
                    minLength={3}
                    maxLength={150}
                  />
                </div>

                <div>
                  <label htmlFor="report-desc-input" className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <span>Description &amp; Details <span style={{ color: 'var(--accent-cyan)' }}>*</span></span>
                    <span className="th-badge th-badge-sky" style={{ fontSize: '0.6rem', padding: '0.08rem 0.35rem' }}>REQUIRED</span>
                  </label>
                  <textarea
                    id="report-desc-input"
                    rows={3}
                    placeholder="Provide specific floor/room details, observable impact, or urgency clues..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="form-control"
                    required
                    minLength={5}
                    maxLength={2000}
                  />
                </div>
              </div>

              {/* SECTION 2: CLASSIFICATION & LOCATION */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ paddingBottom: '0.4rem', borderBottom: '1px solid var(--border-light)' }}>
                  <span className="th-badge th-badge-periwinkle" style={{ fontSize: '0.6875rem' }}>
                    <MapPin size={12} /> CLASSIFICATION &amp; LOCATION
                  </span>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '0.85rem'
                }}>
                  <div>
                    <label htmlFor="report-category-select" className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span>Category <span style={{ color: 'var(--accent-violet)' }}>*</span></span>
                      <span className="category-badge" style={{ fontSize: '0.6rem', padding: '0.08rem 0.35rem' }}>CLASSIFICATION</span>
                    </label>
                    {isLoadingRefs ? (
                      <select id="report-category-select" className="form-control" disabled>
                        <option>Loading categories…</option>
                      </select>
                    ) : refsError ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <select id="report-category-select" className="form-control" disabled>
                          <option>Failed to load categories</option>
                        </select>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={loadReferenceData} style={{ alignSelf: 'flex-start' }}>
                          Retry
                        </button>
                      </div>
                    ) : (
                      <select
                        id="report-category-select"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="form-control"
                        required
                        style={{
                          borderColor: categoryId ? 'rgba(139, 124, 255, 0.45)' : undefined
                        }}
                      >
                        {categories.length === 0 ? (
                          <option value="">No categories available</option>
                        ) : (
                          <>
                            <option value="">Select Category</option>
                            {categories.map(c => <option key={String(c.id)} value={String(c.id)}>{c.name}</option>)}
                          </>
                        )}
                      </select>
                    )}
                  </div>

                  <div>
                    <label htmlFor="report-location-select" className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span>Campus Location <span style={{ color: 'var(--accent-cyan)' }}>*</span></span>
                      <span className="location-badge" style={{ fontSize: '0.6rem', padding: '0.08rem 0.35rem' }}>LOCATION</span>
                    </label>
                    {isLoadingRefs ? (
                      <select id="report-location-select" className="form-control" disabled>
                        <option>Loading locations…</option>
                      </select>
                    ) : refsError ? (
                      <select id="report-location-select" className="form-control" disabled>
                        <option>Failed to load locations</option>
                      </select>
                    ) : (
                      <select
                        id="report-location-select"
                        value={locationId}
                        onChange={(e) => setLocationId(e.target.value)}
                        className="form-control"
                        required
                        style={{
                          borderColor: locationId ? 'rgba(56, 189, 248, 0.45)' : undefined
                        }}
                      >
                        {locations.length === 0 ? (
                          <option value="">No locations available</option>
                        ) : (
                          <>
                            <option value="">Select Campus Location</option>
                            {locations.map(l => <option key={String(l.id)} value={String(l.id)}>{l.name}</option>)}
                          </>
                        )}
                      </select>
                    )}
                  </div>
                </div>
              </div>

              {/* SECTION 3: IMPACT & PRIORITY CONTEXT */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ paddingBottom: '0.4rem', borderBottom: '1px solid var(--border-light)' }}>
                  <span className="th-badge th-badge-amber" style={{ fontSize: '0.6875rem' }}>
                    <Activity size={12} /> IMPACT &amp; PRIORITY CONTEXT
                  </span>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ margin: 0 }}>
                      Estimated Affected People
                    </label>
                    <span className="th-badge th-badge-cyan" style={{ fontSize: '0.6rem', padding: '0.08rem 0.35rem' }}>
                      PRIORITY MULTIPLIER
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={estimatedPopulation}
                    onChange={(e) => setEstimatedPopulation(Number(e.target.value))}
                    className="form-control"
                  />
                </div>

                {/* Severity Choice */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ margin: 0 }}>
                      Reported Severity
                    </label>
                    <span className="category-badge" style={{ fontSize: '0.6rem', padding: '0.08rem 0.35rem' }}>
                      LEVEL: {severity}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {(['LOW', 'MEDIUM', 'HIGH'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSeverity(lvl)}
                        className={`priority-pill ${
                          severity === lvl
                            ? lvl === 'LOW'
                              ? 'selected-cyan'
                              : lvl === 'MEDIUM'
                              ? 'selected-violet'
                              : 'selected-red'
                            : ''
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Urgency Choice */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ margin: 0 }}>
                      Reported Urgency
                    </label>
                    <span className="th-badge th-badge-amber" style={{ fontSize: '0.6rem', padding: '0.08rem 0.35rem' }}>
                      TEMPO: {urgency}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {(['LOW', 'MEDIUM', 'HIGH'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setUrgency(lvl)}
                        className={`priority-pill ${
                          urgency === lvl
                            ? lvl === 'LOW'
                              ? 'selected-cyan'
                              : lvl === 'MEDIUM'
                              ? 'selected-violet'
                              : 'selected-amber'
                            : ''
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Safety Hazard Toggle Card */}
                <div
                  onClick={() => setIsSafetyHazard(!isSafetyHazard)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    border: `1px solid ${isSafetyHazard ? 'rgba(251, 113, 133, 0.45)' : 'var(--border-color)'}`,
                    backgroundColor: isSafetyHazard ? 'rgba(251, 113, 133, 0.10)' : 'var(--bg-tertiary)',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease'
                  }}
                >
                  <div className={`icon-pod ${isSafetyHazard ? 'icon-pod-red' : ''}`} style={{ width: '32px', height: '32px', borderRadius: '8px' }}>
                    <AlertTriangle size={15} style={{ color: isSafetyHazard ? '#FB7185' : 'var(--text-muted)' }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: isSafetyHazard ? '#FDA4AF' : 'var(--text-main)' }}>
                        Active Safety Hazard
                      </span>
                      {isSafetyHazard ? (
                        <span className="th-badge th-badge-rose" style={{ fontSize: '0.62rem', padding: '0.08rem 0.35rem' }}>
                          CRITICAL WARNING
                        </span>
                      ) : (
                        <span className="th-badge th-badge-sky" style={{ fontSize: '0.62rem', padding: '0.08rem 0.35rem' }}>
                          STANDARD
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: isSafetyHazard ? '#FDA4AF' : 'var(--text-muted)', marginTop: '0.15rem' }}>
                      {isSafetyHazard
                        ? 'Flagged for immediate high-priority emergency triage'
                        : 'No immediate physical, electrical, or structural hazard'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isSafetyHazard}
                    onChange={(e) => setIsSafetyHazard(e.target.checked)}
                    style={{ accentColor: '#FB7185', width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                </div>
              </div>

              {/* Real-time Max-Heap Priority Context Notice */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.625rem 0.85rem',
                borderRadius: '8px',
                backgroundColor: 'rgba(34, 211, 238, 0.05)',
                border: '1px solid rgba(34, 211, 238, 0.22)',
                fontSize: '0.75rem',
                color: '#7DD3FC'
              }}>
                <Cpu size={14} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
                <span>Submissions are dynamically evaluated by the Smart Priority Routing Engine upon receipt.</span>
              </div>

              {/* Form Action Buttons */}
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn btn-secondary"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  id="report-submit-btn"
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmitting}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.625rem 1.25rem',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                    boxShadow: '0 0 16px rgba(0, 210, 240, 0.35)'
                  }}
                >
                  {isSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                  <span>Submit Incident Report</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Detail Drawer */}
      {selectedIncident && (
        <ReportDetailDrawer
          report={selectedIncident}
          onClose={() => setSelectedIncident(null)}
        />
      )}

      {/* Citizen Notification Drawer */}
      <CitizenNotificationDrawer
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        onNotificationRead={() => {
          notificationApi.getUnreadCount().then(setUnreadCount).catch(() => {});
        }}
        onSelectIncident={(incidentId) => {
          const found = incidents.find(i => String(i.incidentId ?? i.id) === String(incidentId));
          if (found) {
            setSelectedIncident(found);
          } else {
            incidentApi.getIncidentById(incidentId)
              .then(setSelectedIncident)
              .catch(() => {});
          }
        }}
      />
    </div>
  );
};

export default CitizenReportView;
