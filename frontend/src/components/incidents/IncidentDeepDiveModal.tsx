import React, { useState, useEffect, useMemo } from 'react';
import { IncidentSummaryResponse, IncidentDetailResponse, StatusHistoryResponse, AuditLogResponse } from '../../types';
import { incidentApi, workflowApi, attachmentApi, parseApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { StateBanner } from '../common/StateBanner';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { StatusBadge } from '../common/StatusBadge';
import { StaffEvidenceAndCommunicationPanel, ResolutionProofBadge } from './StaffEvidenceAndCommunicationPanel';
import {
  X, Copy, Check, User, Shield, MapPin, Tag, Users, AlertTriangle,
  Play, CheckCircle2, RefreshCw, History, ArrowRight, Activity, ChevronDown, ChevronUp, Lock,
  Sparkles, Clock, CheckSquare, Wrench, AlertOctagon, UploadCloud
} from 'lucide-react';
import { formatIncidentId } from '../../utils/formatters';
import { evaluateIncidentSla, SlaEvaluationResult } from '../../utils/slaEngine';
import { generateResponseRecommendation, ResponseRecommendation } from '../../utils/recommendationEngine';

interface Props {
  incident?: IncidentSummaryResponse | null;
  incidentId?: number | string | null;
  onClose: () => void;
  onIncidentUpdated?: () => void;
  initialShowResolveForm?: boolean;
}

export const IncidentDeepDiveModal: React.FC<Props> = ({
  incident: initialIncident,
  incidentId,
  onClose,
  onIncidentUpdated,
  initialShowResolveForm = false
}) => {
  const { user, currentRole } = useAuth();
  const [detail, setDetail] = useState<IncidentDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [isAuditTrailOpen, setIsAuditTrailOpen] = useState<boolean>(false);

  // Workflow transition states
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [statusActionError, setStatusActionError] = useState<string | null>(null);
  const [statusActionSuccess, setStatusActionSuccess] = useState<string | null>(null);

  // Resolution form state
  const [showResolveForm, setShowResolveForm] = useState<boolean>(initialShowResolveForm);
  const [resolutionSummary, setResolutionSummary] = useState<string>('');
  const [rootCause, setRootCause] = useState<string>('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofImageUrlInput, setProofImageUrlInput] = useState<string>('');

  const activeId = initialIncident?.id || incidentId;

  const loadDetail = () => {
    if (!activeId) return;
    setIsLoading(true);
    setError(null);

    incidentApi.getIncidentById(activeId)
      .then((res) => {
        setDetail(res);
      })
      .catch((err) => {
        setError(parseApiError(err));
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  // Prevent background-page scrolling while modal is open
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Listen for Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!activeId) return;
    loadDetail();
  }, [activeId]);

  useEffect(() => {
    if (initialShowResolveForm) {
      setShowResolveForm(true);
    }
  }, [initialShowResolveForm, activeId]);

  if (!activeId) return null;

  const currentIncident = detail || initialIncident;
  const formattedId = formatIncidentId(currentIncident || activeId);

  const handleCopyId = () => {
    navigator.clipboard.writeText(formattedId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const formatTimestamp = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const citizenUser = currentIncident?.citizen || (detail?.reports && detail.reports.length > 0 ? detail.reports[0].reporter : null);
  const citizenName = citizenUser?.fullName || currentIncident?.citizenName || 'Anonymous Reporter';
  const citizenEmail = citizenUser?.email;

  const resolverUser = currentIncident?.assignedUser;
  const resolverName = resolverUser?.fullName || currentIncident?.assignedOperatorName;
  const isAssigned = Boolean(resolverName);

  const priorityScore = currentIncident?.currentPriorityScore ?? currentIncident?.priorityScore ?? 0;
  const priorityLevel = currentIncident?.priorityLevel || 'LOW';
  const currentStatus = currentIncident?.currentStatus || currentIncident?.status || 'REPORTED';

  const statusHistory: StatusHistoryResponse[] = detail?.statusHistory || (currentIncident as any)?.statusHistory || [];
  const auditLogs: AuditLogResponse[] = detail?.auditLogs || (currentIncident as any)?.auditLogs || [];

  const resolutionRecord = detail?.resolutionRecord || (currentIncident as any)?.resolutionRecord;
  const resolutionSummaryDisplay = resolutionRecord?.resolutionSummary || detail?.resolutionSummary || (currentIncident as any)?.resolutionSummary;
  const rootCauseDisplay = resolutionRecord?.rootCause || detail?.rootCause || (currentIncident as any)?.rootCause;
  const resolvedAt = resolutionRecord?.resolvedAt || currentIncident?.resolvedAt;
  const resolvedAtDisplay = resolvedAt ? new Date(resolvedAt).toLocaleString() : null;
  const resolvedByName = resolutionRecord?.resolvedBy?.fullName || resolverName;

  // SLA Evaluation from real timestamps
  const slaResult: SlaEvaluationResult = useMemo(() => {
    const created = currentIncident?.createdAt || currentIncident?.firstReportedAt;
    return evaluateIncidentSla(created, priorityLevel, currentStatus, resolvedAt);
  }, [currentIncident, priorityLevel, currentStatus, resolvedAt]);

  // Smart Response Recommendations
  const recommendation: ResponseRecommendation = useMemo(() => {
    const catName = currentIncident?.categoryName || (typeof currentIncident?.category === 'object' ? currentIncident?.category?.name : currentIncident?.category);
    const locName = currentIncident?.locationName || (typeof currentIncident?.location === 'object' ? currentIncident?.location?.name : currentIncident?.location);
    return generateResponseRecommendation(catName, priorityLevel, locName, currentIncident?.title, currentIncident?.description);
  }, [currentIncident, priorityLevel]);

  // Authorization check: Operator must be assigned to this complaint (or user must be Admin)
  const isAssignedToCurrentUser = Boolean(
    user && (
      (resolverUser?.id != null && user.id != null && String(resolverUser.id) === String(user.id)) ||
      (resolverUser?.email && user.email && resolverUser.email.trim().toLowerCase() === user.email.trim().toLowerCase()) ||
      (resolverUser?.fullName && user.fullName && resolverUser.fullName.trim().toLowerCase() === user.fullName.trim().toLowerCase()) ||
      (currentIncident?.assignedOperatorName && user.fullName && currentIncident.assignedOperatorName.trim().toLowerCase() === user.fullName.trim().toLowerCase())
    )
  );

  const canManageStatus = currentRole === 'ROLE_ADMIN' || (currentRole === 'ROLE_OPERATOR' && isAssignedToCurrentUser);

  const handleCloseComplaint = async () => {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setStatusActionError(null);
    setStatusActionSuccess(null);

    try {
      await workflowApi.updateStatus({
        incidentId: activeId,
        status: 'CLOSED',
        reason: 'Administrator confirmed resolution and permanently closed ticket.'
      });
      setStatusActionSuccess('Complaint verified and marked CLOSED.');
      loadDetail();
      onIncidentUpdated?.();
    } catch (err) {
      setStatusActionError(parseApiError(err));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleStartWork = async () => {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setStatusActionError(null);
    setStatusActionSuccess(null);

    try {
      await workflowApi.updateStatus({
        incidentId: activeId,
        status: 'IN_PROGRESS',
        reason: 'Operator initiated investigation and active resolution work.'
      });
      setStatusActionSuccess('Work started. Complaint status is now IN_PROGRESS.');
      loadDetail();
      onIncidentUpdated?.();
    } catch (err) {
      setStatusActionError(parseApiError(err));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || isUpdatingStatus) return;

    if (!resolutionSummary.trim()) {
      setStatusActionError('Please provide a resolution summary describing the fix.');
      return;
    }
    if (!rootCause.trim()) {
      setStatusActionError('Root cause classification is mandatory when resolving an incident.');
      return;
    }

    setIsUpdatingStatus(true);
    setStatusActionError(null);
    setStatusActionSuccess(null);

    try {
      let resolvedProofUrl = proofImageUrlInput.trim() || undefined;
      if (proofFile) {
        const uploadedProof = await attachmentApi.uploadAttachment(activeId, proofFile, 'Resolution proof');
        resolvedProofUrl = uploadedProof.downloadUrl || `/api/v1/attachments/${uploadedProof.id}/download`;
      }

      await workflowApi.updateStatus({
        incidentId: activeId,
        status: 'RESOLVED',
        reason: 'Incident resolved by operator',
        resolutionSummary: resolutionSummary.trim(),
        rootCause: rootCause.trim(),
        proofImageUrl: resolvedProofUrl
      });
      setStatusActionSuccess('Complaint successfully marked as RESOLVED.');
      setShowResolveForm(false);
      setProofFile(null);
      setProofImageUrlInput('');
      loadDetail();
      onIncidentUpdated?.();
    } catch (err) {
      setStatusActionError(parseApiError(err));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 7, 18, 0.8)',
        backdropFilter: 'blur(6px)',
        zIndex: 1100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        overflow: 'hidden',
        boxSizing: 'border-box'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          maxWidth: '640px',
          width: '100%',
          maxHeight: 'calc(100vh - 2rem)',
          display: 'flex',
          flexDirection: 'column',
          color: 'var(--text-main)',
          boxShadow: 'var(--shadow-modal)',
          position: 'relative',
          overflow: 'hidden',
          boxSizing: 'border-box'
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
      >
        {/* Pinned Header - Remains visible at top */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          backgroundColor: 'var(--bg-secondary)',
          gap: '1rem',
          flexShrink: 0,
          zIndex: 10
        }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
              <span className="th-badge th-badge-cyan" style={{ fontSize: '0.6875rem' }}>
                COMPLAINT {formattedId}
              </span>
              <button
                onClick={handleCopyId}
                title="Copy full Complaint ID"
                style={{
                  background: 'none',
                  border: '1px solid var(--border-color)',
                  borderRadius: '4px',
                  padding: '2px 6px',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.6875rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                {copiedId ? <Check size={11} style={{ color: 'var(--accent-emerald)' }} /> : <Copy size={11} />}
                {copiedId ? 'Copied' : 'Copy ID'}
              </button>
            </div>
            <h3 id="modal-heading" style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', lineHeight: 1.4, wordBreak: 'break-word' }}>
              {currentIncident?.title || `Complaint ${formattedId}`}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '6px',
              flexShrink: 0
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Dedicated Single Scroll Container - Bounded by flexbox */}
        <div
          id="incident-deep-dive-scroll-container"
          style={{
            flex: '1 1 0%',
            height: 0,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            boxSizing: 'border-box'
          }}
        >
          {/* Inner Content Stack with generous bottom padding ensuring full reachability */}
          <div
            style={{
              padding: '1.5rem',
              paddingBottom: '3.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              boxSizing: 'border-box'
            }}
          >
            {isLoading && !currentIncident ? (
              <LoadingSkeleton count={4} />
            ) : (
              <>
                {error && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: '6px', backgroundColor: 'var(--accent-red-bg)', border: '1px solid var(--accent-red-border)', color: 'var(--accent-critical)', fontSize: '0.8125rem' }}>
                    {error}
                  </div>
                )}

                {/* Priority & Status Bar */}
                <div style={{
                  padding: '1rem',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem'
                }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Priority Score</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: priorityScore > 70 ? 'var(--accent-critical)' : 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                      {priorityScore.toFixed(1)} <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-muted)' }}>({priorityLevel})</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Current Status</div>
                    <StatusBadge status={currentStatus} />
                  </div>
                </div>

                {/* Incident SLA Intelligence & Escalation Card */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  border: slaResult.isOverdue
                    ? '1px solid rgba(251, 113, 133, 0.45)'
                    : slaResult.isApproachingDeadline
                      ? '1px solid rgba(251, 146, 60, 0.4)'
                      : '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: '#7DD3FC', letterSpacing: '0.04em' }}>
                      <Clock size={14} style={{ color: 'var(--accent-cyan)' }} />
                      INCIDENT SLA & RESPONSE DEADLINE TRACKER
                    </div>
                    <span style={{
                      padding: '0.15rem 0.5rem',
                      borderRadius: '4px',
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      backgroundColor: slaResult.badgeBg,
                      color: slaResult.badgeColor,
                      border: `1px solid ${slaResult.badgeBorder}`,
                      fontFamily: 'var(--font-mono)'
                    }}>
                      {slaResult.badgeLabel}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '0.5rem 0.75rem', borderRadius: '6px', fontSize: '0.75rem' }}>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.65rem' }}>COMPLAINT AGE</div>
                      <div style={{ fontWeight: 700, color: '#C4B5FD', fontFamily: 'var(--font-mono)' }}>{slaResult.ageFormatted}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.65rem' }}>RESOLUTION SLA</div>
                      <div style={{ fontWeight: 700, color: '#7DD3FC', fontFamily: 'var(--font-mono)' }}>{slaResult.resolutionSlaHours} hrs</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.65rem' }}>DEADLINE STATUS</div>
                      <div style={{ fontWeight: 700, color: slaResult.badgeColor, fontFamily: 'var(--font-mono)' }}>{slaResult.remainingFormatted}</div>
                    </div>
                  </div>

                  {/* Visual SLA Progress Bar */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.6875rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                      <span>SLA Window: {slaResult.elapsedPct}% elapsed</span>
                      <span>Target: {slaResult.resolutionSlaHours}h</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255, 255, 255, 0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{
                        width: `${Math.min(100, slaResult.elapsedPct)}%`,
                        height: '100%',
                        backgroundColor: slaResult.badgeColor,
                        borderRadius: '3px',
                        transition: 'width 0.4s ease'
                      }} />
                    </div>
                  </div>

                  {slaResult.escalationNotice && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      backgroundColor: slaResult.badgeBg,
                      border: `1px solid ${slaResult.badgeBorder}`,
                      color: slaResult.badgeColor,
                      fontSize: '0.72rem',
                      fontWeight: 600
                    }}>
                      <AlertOctagon size={14} style={{ flexShrink: 0 }} />
                      <span>{slaResult.escalationNotice}</span>
                    </div>
                  )}
                </div>

                {/* Smart Response Protocol & Operator Guidance */}
                <div style={{
                  backgroundColor: 'rgba(0, 210, 240, 0.04)',
                  border: '1px solid rgba(0, 210, 240, 0.3)',
                  borderRadius: '8px',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-cyan)', letterSpacing: '0.04em' }}>
                      <Sparkles size={14} />
                      SMART RESPONSE PROTOCOL & ACTION CHECKLIST
                    </div>
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '0.12rem 0.45rem',
                      borderRadius: '4px',
                      backgroundColor: recommendation.urgencyLevel === 'EMERGENCY_DISPATCH'
                        ? 'rgba(251, 113, 133, 0.16)'
                        : 'rgba(56, 189, 248, 0.12)',
                      color: recommendation.urgencyLevel === 'EMERGENCY_DISPATCH' ? '#FDA4AF' : '#7DD3FC',
                      border: `1px solid ${recommendation.urgencyLevel === 'EMERGENCY_DISPATCH' ? 'rgba(251, 113, 133, 0.4)' : 'rgba(56, 189, 248, 0.3)'}`,
                      fontWeight: 700,
                      fontFamily: 'var(--font-mono)'
                    }}>
                      {recommendation.urgencyLevel.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div style={{
                    padding: '0.45rem 0.65rem',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.75rem'
                  }}>
                    <span style={{ color: 'var(--text-muted)' }}>Assigned Operational Team:</span>
                    <strong style={{ color: '#F0F9FF' }}>{recommendation.responsibleTeam}</strong>
                  </div>

                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.35rem', fontWeight: 600 }}>
                      RECOMMENDED ACTION CHECKLIST:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {recommendation.recommendedSteps.map((step, idx) => (
                        <div key={idx} style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.45rem',
                          fontSize: '0.75rem',
                          color: 'var(--text-main)',
                          backgroundColor: 'var(--bg-surface)',
                          padding: '0.4rem 0.6rem',
                          borderRadius: '5px',
                          border: '1px solid rgba(255, 255, 255, 0.05)'
                        }}>
                          <CheckSquare size={13} style={{ color: 'var(--accent-cyan)', marginTop: '2px', flexShrink: 0 }} />
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.7rem' }}>
                    <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Wrench size={12} /> Required Gear:
                    </span>
                    {recommendation.requiredSafetyEquipment.map((gear, i) => (
                      <span key={i} style={{
                        padding: '0.1rem 0.4rem',
                        borderRadius: '4px',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        color: '#C4B5FD',
                        fontSize: '0.6875rem'
                      }}>
                        {gear}
                      </span>
                    ))}
                  </div>

                  <div style={{
                    fontSize: '0.7rem',
                    color: 'var(--text-muted)',
                    fontStyle: 'italic',
                    borderTop: '1px dashed rgba(0, 210, 240, 0.2)',
                    paddingTop: '0.45rem'
                  }}>
                    • Reasoning: {recommendation.justification}
                  </div>
                </div>

                {/* Citizen & Resolver Side-by-Side */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem' }}>
                  {/* Citizen Details */}
                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, marginBottom: '0.5rem' }}>
                      <User size={13} style={{ color: 'var(--accent-cyan)' }} /> Citizen Details
                    </div>
                    <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      {citizenName}
                    </div>
                    {citizenEmail && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {citizenEmail}
                      </div>
                    )}
                  </div>

                  {/* Resolver Details */}
                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, marginBottom: '0.5rem' }}>
                      <Shield size={13} style={{ color: 'var(--accent-emerald)' }} /> Assigned Resolver
                    </div>
                    {isAssigned ? (
                      <>
                        <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-main)' }}>
                          {resolverName}
                        </div>
                        {resolverUser?.role && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                            {resolverUser.role === 'ROLE_ADMIN' ? 'Administrator' : 'Operator'}
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-subtle)', fontStyle: 'italic', fontSize: '0.8125rem' }}>
                        <AlertTriangle size={13} style={{ color: 'var(--accent-amber)' }} /> Unassigned
                      </div>
                    )}
                  </div>
                </div>

                {/* Category & Location */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem' }}>
                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                      <Tag size={12} /> Category
                    </div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.875rem' }}>
                      {currentIncident?.categoryName || (typeof currentIncident?.category === 'object' && currentIncident?.category !== null ? (currentIncident?.category as any).name : currentIncident?.category) || 'Uncategorized'}
                    </div>
                  </div>

                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                      <MapPin size={12} /> Location
                    </div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.875rem' }}>
                      {currentIncident?.locationName || 'Campus Location'}
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Description</div>
                  <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                    {currentIncident?.description || 'No detailed description provided.'}
                  </p>
                </div>

                {/* Population / Impact */}
                <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.75rem 1rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Users size={16} style={{ color: 'var(--accent-cyan)' }} />
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Estimated Affected Population:</span>
                  </div>
                  <strong style={{ fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    {currentIncident?.totalAffectedPopulation ?? 1} People
                  </strong>
                </div>

                {/* Incident Lifecycle Timeline */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid var(--border-color)',
                    paddingBottom: '0.5rem'
                  }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--accent-purple)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}>
                      <History size={15} /> Incident Lifecycle Timeline
                    </div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      {statusHistory.length} transition{statusHistory.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {statusHistory.length === 0 ? (
                    <div style={{
                      padding: '0.85rem',
                      backgroundColor: 'var(--bg-surface)',
                      borderRadius: '6px',
                      border: '1px dashed var(--border-color)',
                      color: 'var(--text-muted)',
                      fontSize: '0.8125rem',
                      textAlign: 'center',
                      fontStyle: 'italic'
                    }}>
                      No status transitions recorded yet. Incident is in its initial reported state.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {statusHistory.map((entry, index) => {
                        const actorName = entry.changedBy?.fullName || entry.changedBy?.email || 'System';
                        const actorRole = entry.changedBy?.role;
                        const formattedDate = formatTimestamp(entry.createdAt);

                        return (
                          <div
                            key={entry.id || index}
                            style={{
                              display: 'flex',
                              gap: '0.75rem',
                              position: 'relative'
                            }}
                          >
                            {/* Timeline connector dot and line */}
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                              <div style={{
                                width: '10px',
                                height: '10px',
                                borderRadius: '50%',
                                backgroundColor: 'var(--accent-purple)',
                                marginTop: '6px',
                                flexShrink: 0,
                                boxShadow: '0 0 6px rgba(168, 85, 247, 0.4)'
                              }} />
                              {index < statusHistory.length - 1 && (
                                <div style={{
                                  width: '2px',
                                  flexGrow: 1,
                                  backgroundColor: 'var(--border-color)',
                                  margin: '4px 0'
                                }} />
                              )}
                            </div>

                            {/* Content Card */}
                            <div style={{
                              flex: 1,
                              backgroundColor: 'var(--bg-surface)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              padding: '0.65rem 0.85rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.4rem'
                            }}>
                              {/* Transition badges & timestamp */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  <StatusBadge status={entry.previousStatus} />
                                  <ArrowRight size={12} style={{ color: 'var(--text-muted)' }} />
                                  <StatusBadge status={entry.newStatus} />
                                </div>
                                <span
                                  title={entry.createdAt}
                                  style={{
                                    fontSize: '0.7rem',
                                    color: 'var(--text-muted)',
                                    fontFamily: 'var(--font-mono)'
                                  }}
                                >
                                  {formattedDate}
                                </span>
                              </div>

                              {/* Actor & Role */}
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Updated by: </span>
                                <strong style={{ color: 'var(--text-main)' }}>{actorName}</strong>
                                {actorRole && (
                                  <span style={{ color: 'var(--text-muted)', marginLeft: '0.35rem', fontSize: '0.72rem' }}>
                                    ({actorRole === 'ROLE_ADMIN' ? 'Administrator' : actorRole === 'ROLE_OPERATOR' ? 'Operator' : 'User'})
                                  </span>
                                )}
                              </div>

                              {/* Reason */}
                              {entry.reason && (
                                <div style={{
                                  fontSize: '0.78rem',
                                  color: 'var(--text-main)',
                                  backgroundColor: 'var(--bg-primary)',
                                  padding: '0.4rem 0.6rem',
                                  borderRadius: '4px',
                                  border: '1px solid var(--border-color)',
                                  lineHeight: 1.4
                                }}>
                                  {entry.reason}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Audit Trail Section */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: isAuditTrailOpen ? '1px solid var(--border-color)' : 'none',
                    paddingBottom: isAuditTrailOpen ? '0.5rem' : '0'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--accent-cyan)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}>
                        <Activity size={15} /> Audit Trail
                      </div>
                      <span style={{
                        fontSize: '0.7rem',
                        color: 'var(--text-muted)',
                        fontFamily: 'var(--font-mono)',
                        backgroundColor: 'var(--bg-surface)',
                        padding: '0.15rem 0.45rem',
                        borderRadius: '4px',
                        border: '1px solid var(--border-color)'
                      }}>
                        {auditLogs.length} event{auditLogs.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsAuditTrailOpen(!isAuditTrailOpen)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.3rem 0.65rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: 'var(--text-main)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '5px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>{isAuditTrailOpen ? 'Hide' : 'Show details'}</span>
                      {isAuditTrailOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>

                  {isAuditTrailOpen && (
                    <div>
                      {auditLogs.length === 0 ? (
                        <div style={{
                          padding: '0.85rem',
                          backgroundColor: 'var(--bg-surface)',
                          borderRadius: '6px',
                          border: '1px dashed var(--border-color)',
                          color: 'var(--text-muted)',
                          fontSize: '0.8125rem',
                          textAlign: 'center',
                          fontStyle: 'italic'
                        }}>
                          No audit log events recorded for this incident.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {auditLogs.map((log, index) => {
                            const actorName = log.actor?.fullName || log.actorUsername || log.actor?.email || 'System';
                            const logTimestamp = log.createdAt || log.timestamp;
                            const formattedDate = formatTimestamp(logTimestamp);

                            return (
                              <div
                                key={log.id || index}
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px solid var(--border-color)',
                                  borderRadius: '6px',
                                  padding: '0.65rem 0.85rem',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.35rem',
                                  fontSize: '0.8125rem'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                                  <span className="badge badge-tech" style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}>
                                    {log.action}
                                  </span>
                                  <span
                                    title={logTimestamp}
                                    style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                                  >
                                    {formattedDate}
                                  </span>
                                </div>

                                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                  <span style={{ color: 'var(--text-muted)' }}>Actor: </span>
                                  <strong style={{ color: 'var(--text-main)' }}>{actorName}</strong>
                                  {log.actor?.role && (
                                    <span style={{ color: 'var(--text-muted)', marginLeft: '0.35rem', fontSize: '0.72rem' }}>
                                      ({log.actor.role === 'ROLE_ADMIN' ? 'Administrator' : log.actor.role === 'ROLE_OPERATOR' ? 'Operator' : 'User'})
                                    </span>
                                  )}
                                </div>

                                {log.reason && (
                                  <div style={{ fontSize: '0.78rem', color: 'var(--text-main)' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Reason: </span>
                                    {log.reason}
                                  </div>
                                )}

                                {log.metadata && (
                                  <div style={{
                                    fontSize: '0.72rem',
                                    color: 'var(--text-muted)',
                                    fontFamily: 'var(--font-mono)',
                                    backgroundColor: 'var(--bg-primary)',
                                    padding: '0.3rem 0.5rem',
                                    borderRadius: '4px',
                                    border: '1px solid var(--border-color)'
                                  }}>
                                    {log.metadata}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Evidence Attachments & Citizen Communication Thread */}
                {activeId && Boolean(detail || initialIncident) && (
                  canManageStatus ? (
                    <StaffEvidenceAndCommunicationPanel incidentId={activeId} />
                  ) : (
                    <div style={{
                      padding: '0.9rem 1rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-secondary)',
                      fontSize: '0.8rem',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem'
                    }}>
                      <Lock size={14} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
                      <span>Evidence attachments and internal communications are restricted to the assigned operator or administrators.</span>
                    </div>
                  )
                )}

                {/* Workflow & Operational Controls Section - Always Rendered in Content Stack */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: 'var(--accent-cyan)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    borderBottom: '1px solid var(--border-color)',
                    paddingBottom: '0.5rem'
                  }}>
                    <Play size={15} /> Workflow & Operational Actions
                  </div>

                  {statusActionError && (
                    <StateBanner type="error" title="Workflow Action Failed" message={statusActionError} />
                  )}
                  {statusActionSuccess && (
                    <StateBanner type="success" title="Status Updated" message={statusActionSuccess} />
                  )}

                  {/* 1. REPORTED or TRIAGED Status */}
                  {(currentStatus === 'REPORTED' || currentStatus === 'TRIAGED') && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        This complaint is currently in <strong style={{ color: 'var(--text-main)' }}>{currentStatus}</strong> status and pending staff assignment.
                      </div>
                      <div style={{
                        padding: '0.75rem 0.85rem',
                        backgroundColor: 'var(--bg-surface)',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}>
                        <Lock size={14} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
                        <span>
                          {currentRole === 'ROLE_ADMIN'
                            ? 'Administrators can assign an operator to this incident in the Operations Command Center to initiate on-site triage and resolution.'
                            : 'Once an administrator assigns this incident to your operator queue, you will be able to initiate work and record resolution.'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 2. ASSIGNED Status */}
                  {currentStatus === 'ASSIGNED' && (
                    <div>
                      {canManageStatus ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                            Assigned to you. Ready to initiate investigation and on-site resolution:
                          </div>
                          <button
                            onClick={handleStartWork}
                            disabled={isUpdatingStatus}
                            className="btn btn-primary"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              padding: '0.55rem 1.25rem',
                              fontWeight: 600,
                              fontSize: '0.875rem'
                            }}
                          >
                            {isUpdatingStatus ? (
                              <>
                                <RefreshCw size={15} className="spin" /> Starting Work...
                              </>
                            ) : (
                              <>
                                <Play size={15} fill="currentColor" /> Start Work
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                          Assigned to <strong style={{ color: 'var(--text-main)' }}>{resolverName || 'Operator'}</strong>. Investigation and work initiation can be performed by the assigned resolver or administrator.
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. IN_PROGRESS Status */}
                  {currentStatus === 'IN_PROGRESS' && (
                    <div>
                      {canManageStatus ? (
                        <div>
                          {!showResolveForm ? (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                              <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                                Active work in progress. When the issue is resolved, complete the operational record:
                              </div>
                              <button
                                onClick={() => setShowResolveForm(true)}
                                disabled={isUpdatingStatus}
                                className="btn btn-primary"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                  padding: '0.55rem 1.25rem',
                                  fontWeight: 600,
                                  fontSize: '0.875rem',
                                  backgroundColor: 'var(--accent-emerald)',
                                  borderColor: 'var(--accent-emerald)'
                                }}
                              >
                                <CheckCircle2 size={16} /> Mark Resolved
                              </button>
                            </div>
                          ) : (
                            <form onSubmit={handleResolve} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                              <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} /> Complete Incident Resolution
                              </div>
                              <div>
                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                                  Resolution Summary <span style={{ color: 'var(--accent-rose)' }}>*</span>
                                </label>
                                <textarea
                                  className="input"
                                  rows={3}
                                  required
                                  disabled={isUpdatingStatus}
                                  placeholder="Detail the steps taken, parts replaced, or actions to resolve the issue..."
                                  value={resolutionSummary}
                                  onChange={(e) => setResolutionSummary(e.target.value)}
                                  style={{
                                    width: '100%',
                                    padding: '0.5rem 0.75rem',
                                    fontSize: '0.8125rem',
                                    backgroundColor: 'var(--bg-input)',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    color: 'var(--text-main)',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>
                              <div>
                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                                  Root Cause <span style={{ color: 'var(--accent-critical)' }}>*</span>
                                </label>
                                <input
                                  type="text"
                                  className="input"
                                  required
                                  disabled={isUpdatingStatus}
                                  placeholder="Identified root cause (e.g. pipe joint corrosion, electrical fuse blown)..."
                                  value={rootCause}
                                  onChange={(e) => setRootCause(e.target.value)}
                                  style={{
                                    width: '100%',
                                    padding: '0.5rem 0.75rem',
                                    fontSize: '0.8125rem',
                                    backgroundColor: 'var(--bg-input)',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    color: 'var(--text-main)',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>
                              <div>
                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                                  Resolution Proof Attachment <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(Optional)</span>
                                </label>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                  <label
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      fontSize: '0.75rem',
                                      color: '#BAE6FD',
                                      backgroundColor: 'var(--bg-surface)',
                                      border: '1px dashed var(--border-color)',
                                      borderRadius: '6px',
                                      padding: '0.45rem 0.7rem',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    <UploadCloud size={14} style={{ color: 'var(--accent-cyan)' }} />
                                    <span>{proofFile ? `${proofFile.name} (${Math.round(proofFile.size / 1024)} KB)` : 'Upload resolution photo/document (.png, .jpg, .pdf, .txt)'}</span>
                                    <input
                                      type="file"
                                      accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.txt"
                                      disabled={isUpdatingStatus}
                                      onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                                      style={{ display: 'none' }}
                                    />
                                  </label>
                                  {!proofFile && (
                                    <input
                                      type="text"
                                      className="input"
                                      disabled={isUpdatingStatus}
                                      placeholder="Or enter proof URL (https://... or /api/v1/attachments/...)"
                                      value={proofImageUrlInput}
                                      onChange={(e) => setProofImageUrlInput(e.target.value)}
                                      style={{
                                        width: '100%',
                                        padding: '0.45rem 0.75rem',
                                        fontSize: '0.78rem',
                                        backgroundColor: 'var(--bg-input)',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: '6px',
                                        color: 'var(--text-main)',
                                        outline: 'none',
                                        boxSizing: 'border-box'
                                      }}
                                    />
                                  )}
                                </div>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.25rem' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowResolveForm(false);
                                    setStatusActionError(null);
                                    setProofFile(null);
                                    setProofImageUrlInput('');
                                  }}
                                  disabled={isUpdatingStatus}
                                  className="btn btn-secondary btn-sm"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={isUpdatingStatus || !resolutionSummary.trim() || !rootCause.trim()}
                                  className="btn btn-primary btn-sm"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    backgroundColor: 'var(--accent-emerald)',
                                    borderColor: 'var(--accent-emerald)',
                                    opacity: (!resolutionSummary.trim() || isUpdatingStatus) ? 0.6 : 1,
                                    cursor: (!resolutionSummary.trim() || isUpdatingStatus) ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  {isUpdatingStatus ? (
                                    <>
                                      <RefreshCw size={13} className="spin" /> Resolving...
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 size={13} /> Confirm Resolution
                                    </>
                                  )}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                          Active resolution in progress by <strong style={{ color: 'var(--text-main)' }}>{resolverName || 'Operator'}</strong>.
                        </div>
                      )}
                    </div>
                  )}

                  {/* 4. RESOLVED Status */}
                  {currentStatus === 'RESOLVED' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: 'var(--accent-emerald)', fontWeight: 600 }}>
                          <CheckCircle2 size={16} />
                          <span>Operational Resolution Completed</span>
                        </div>
                        {resolvedAtDisplay && (
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {resolvedAtDisplay}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.5rem', fontSize: '0.8125rem' }}>
                        <div>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block', marginBottom: '0.15rem' }}>
                            Resolution Summary
                          </span>
                          <div style={{
                            color: resolutionSummaryDisplay ? 'var(--text-main)' : 'var(--text-subtle)',
                            fontStyle: resolutionSummaryDisplay ? 'normal' : 'italic',
                            backgroundColor: 'var(--bg-surface)',
                            padding: '0.5rem 0.75rem',
                            borderRadius: '6px',
                            border: '1px solid var(--border-color)',
                            lineHeight: 1.5
                          }}>
                            {resolutionSummaryDisplay || 'Not provided'}
                          </div>
                        </div>

                        <div>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block', marginBottom: '0.15rem' }}>
                            Root Cause
                          </span>
                          <div style={{
                            color: rootCauseDisplay ? 'var(--text-main)' : 'var(--text-subtle)',
                            fontStyle: rootCauseDisplay ? 'normal' : 'italic',
                            backgroundColor: 'var(--bg-surface)',
                            padding: '0.5rem 0.75rem',
                            borderRadius: '6px',
                            border: '1px solid var(--border-color)',
                            lineHeight: 1.5
                          }}>
                            {rootCauseDisplay || 'Not provided'}
                          </div>
                        </div>

                        {canManageStatus && resolutionRecord?.proofImageUrl && (
                          <div>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block', marginBottom: '0.15rem' }}>
                              Resolution Proof
                            </span>
                            <ResolutionProofBadge proofImageUrl={resolutionRecord.proofImageUrl} />
                          </div>
                        )}

                        {resolvedByName && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                            <span>Resolved by:</span>
                            <strong style={{ color: 'var(--text-main)' }}>{resolvedByName}</strong>
                          </div>
                        )}

                        {currentRole === 'ROLE_ADMIN' && (
                          <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              onClick={handleCloseComplaint}
                              disabled={isUpdatingStatus}
                              className="btn btn-primary btn-sm"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                backgroundColor: 'var(--accent-emerald)',
                                borderColor: 'var(--accent-emerald)'
                              }}
                            >
                              <Lock size={14} /> Close Complaint (Confirm Resolution)
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 5. CLOSED Status */}
                  {currentStatus === 'CLOSED' && (
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} />
                      <span>Complaint is verified and closed. No further operational actions required.</span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default IncidentDeepDiveModal;
