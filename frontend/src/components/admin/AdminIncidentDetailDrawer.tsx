import React, { useState, useEffect, useMemo } from 'react';
import { IncidentSummaryResponse, IncidentDetailResponse, StatusHistoryResponse, AuditLogResponse } from '../../types';
import { incidentApi, workflowApi, attachmentApi, parseApiError } from '../../api/client';
import {
  X, UserCheck, Copy, Check, User, Shield, MapPin, Tag, Clock, Users, AlertTriangle,
  CheckCircle2, History, ArrowRight, Activity, ChevronDown, ChevronUp, Sparkles,
  AlertOctagon, CheckSquare, Wrench, Lock, Play, FileText, UploadCloud
} from 'lucide-react';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { StatusBadge } from '../common/StatusBadge';
import { StaffEvidenceAndCommunicationPanel, ResolutionProofBadge } from '../incidents/StaffEvidenceAndCommunicationPanel';
import { formatIncidentId } from '../../utils/formatters';
import { evaluateIncidentSla, SlaEvaluationResult } from '../../utils/slaEngine';
import { generateResponseRecommendation, ResponseRecommendation } from '../../utils/recommendationEngine';

interface Props {
  incident?: IncidentSummaryResponse | null;
  incidentId?: number | string | null;
  onClose: () => void;
  onAssign?: (id: number | string) => void;
  onIncidentUpdated?: () => void;
  refreshTrigger?: number;
}

export const AdminIncidentDetailDrawer: React.FC<Props> = ({
  incident: initialIncident,
  incidentId,
  onClose,
  onAssign,
  onIncidentUpdated,
  refreshTrigger = 0
}) => {
  const [detail, setDetail] = useState<IncidentDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [isAuditTrailOpen, setIsAuditTrailOpen] = useState<boolean>(true);

  // Workflow update states
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [statusActionError, setStatusActionError] = useState<string | null>(null);
  const [statusActionSuccess, setStatusActionSuccess] = useState<string | null>(null);
  const [showResolveForm, setShowResolveForm] = useState<boolean>(false);
  const [resolutionSummaryInput, setResolutionSummaryInput] = useState<string>('');
  const [rootCauseInput, setRootCauseInput] = useState<string>('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofImageUrlInput, setProofImageUrlInput] = useState<string>('');

  const activeId = initialIncident?.id || incidentId;

  // Prevent background-page scrolling while drawer is open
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

  useEffect(() => {
    loadDetail();
  }, [activeId, refreshTrigger]);

  if (!activeId) return null;

  const currentIncident = detail || initialIncident;
  const formattedId = formatIncidentId(currentIncident || activeId);

  const handleCopyId = () => {
    navigator.clipboard.writeText(formattedId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const citizenUser = currentIncident?.citizen || (detail?.reports && detail.reports.length > 0 ? detail.reports[0].reporter : null);
  const citizenName = citizenUser?.fullName || currentIncident?.citizenName || 'Anonymous Reporter';
  const citizenEmail = citizenUser?.email;
  const citizenRole = citizenUser?.role;

  const resolverUser = currentIncident?.assignedUser;
  const resolverName = resolverUser?.fullName || currentIncident?.assignedOperatorName;
  const isAssigned = Boolean(resolverName);

  const priorityScore = currentIncident?.currentPriorityScore ?? currentIncident?.priorityScore ?? 0;
  const priorityLevel = currentIncident?.priorityLevel || 'LOW';
  const currentStatus = currentIncident?.currentStatus || currentIncident?.status || 'REPORTED';
  const isResolved = currentStatus === 'RESOLVED';
  const isClosed = currentStatus === 'CLOSED';
  const isInProgress = currentStatus === 'IN_PROGRESS';
  const isAssignedState = currentStatus === 'ASSIGNED';

  const resolutionRecord = detail?.resolutionRecord || (currentIncident as any)?.resolutionRecord;
  const resolutionSummary = resolutionRecord?.resolutionSummary || detail?.resolutionSummary || (currentIncident as any)?.resolutionSummary;
  const rootCause = resolutionRecord?.rootCause || detail?.rootCause || (currentIncident as any)?.rootCause;
  const resolvedAt = resolutionRecord?.resolvedAt || currentIncident?.resolvedAt;
  const resolvedByName = resolutionRecord?.resolvedBy?.fullName || resolverName;
  const resolvedAtDisplay = resolvedAt ? new Date(resolvedAt).toLocaleString() : null;

  const statusHistory: StatusHistoryResponse[] = detail?.statusHistory || (currentIncident as any)?.statusHistory || [];
  const auditLogs: AuditLogResponse[] = detail?.auditLogs || (currentIncident as any)?.auditLogs || [];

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

  // Workflow Handlers for Admin
  const handleStartWork = async () => {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setStatusActionError(null);
    setStatusActionSuccess(null);

    try {
      await workflowApi.updateStatus({
        incidentId: activeId,
        status: 'IN_PROGRESS',
        reason: 'Administrator marked work initiated (IN_PROGRESS)'
      });
      setStatusActionSuccess('Work initiated. Complaint status updated to IN_PROGRESS.');
      loadDetail();
      onIncidentUpdated?.();
    } catch (err) {
      setStatusActionError(parseApiError(err));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleResolveComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || isUpdatingStatus) return;

    if (!resolutionSummaryInput.trim()) {
      setStatusActionError('Resolution summary is required to mark incident resolved.');
      return;
    }
    if (!rootCauseInput.trim()) {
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
        reason: 'Incident marked resolved by administrator',
        resolutionSummary: resolutionSummaryInput.trim(),
        rootCause: rootCauseInput.trim(),
        proofImageUrl: resolvedProofUrl
      });
      setStatusActionSuccess('Complaint marked as RESOLVED.');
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

  const formatTimestamp = (iso?: string | null): string => {
    if (!iso) return 'Unknown date';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 7, 18, 0.75)',
        backdropFilter: 'blur(6px)',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'flex-end',
        overflow: 'hidden'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '560px',
          backgroundColor: 'var(--bg-surface)',
          borderLeft: '1px solid var(--border-color)',
          height: '100%',
          maxHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--shadow-drawer)',
          color: 'var(--text-main)',
          position: 'relative',
          overflow: 'hidden'
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-heading"
      >
        {/* Header */}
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
            <h2 id="drawer-heading" style={{ fontSize: '1.125rem', fontWeight: 800, margin: 0, color: '#F0F9FF', lineHeight: 1.4, wordBreak: 'break-word' }}>
              {currentIncident?.title || `Complaint ${formattedId}`}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close incident drawer"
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

        {/* Content Body Scroll Container */}
        <div style={{
          flex: '1 1 0%',
          height: 0,
          minHeight: 0,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          WebkitOverflowScrolling: 'touch',
          padding: '1.25rem'
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}>
            {isLoading && !currentIncident ? (
              <LoadingSkeleton count={4} />
            ) : (
              <>
                {error && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: '6px', backgroundColor: 'var(--accent-red-bg)', border: '1px solid var(--accent-red-border)', color: 'var(--accent-critical)', fontSize: '0.8125rem' }}>
                    {error}
                  </div>
                )}

                {statusActionSuccess && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: '6px', backgroundColor: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.4)', color: '#6EE7B7', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <CheckCircle2 size={16} /> {statusActionSuccess}
                  </div>
                )}

                {statusActionError && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: '6px', backgroundColor: 'rgba(251, 113, 133, 0.15)', border: '1px solid rgba(251, 113, 133, 0.4)', color: '#FDA4AF', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <AlertTriangle size={16} /> {statusActionError}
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
                    <div style={{ fontSize: '0.72rem', color: '#7DD3FC', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>Priority Score</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: priorityScore > 70 ? 'var(--accent-critical)' : 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                      {priorityScore.toFixed(1)} <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-muted)' }}>({priorityLevel})</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem' }}>
                    <div style={{ fontSize: '0.72rem', color: '#7DD3FC', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>Current Status</div>
                    <StatusBadge status={currentStatus} />
                  </div>
                </div>

                {/* 1. Incident Priority & SLA Intelligence Card */}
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
                      INCIDENT SLA & LIFECYCLE INTELLIGENCE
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
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.65rem' }}>INCIDENT AGE</div>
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

                  {/* Escalation Warning */}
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

                {/* 2. Smart Incident Response Recommendations Card */}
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
                      SMART RESPONSE & RESOLUTION RECOMMENDATIONS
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

                  {/* Responsible Unit */}
                  <div style={{
                    padding: '0.5rem 0.75rem',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.78rem'
                  }}>
                    <span style={{ color: 'var(--text-muted)' }}>Recommended Unit:</span>
                    <strong style={{ color: '#F0F9FF' }}>{recommendation.responsibleTeam}</strong>
                  </div>

                  {/* Step-by-Step Response Protocol */}
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.35rem', fontWeight: 600 }}>
                      RECOMMENDED TACTICAL PROTOCOL:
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

                  {/* Safety Equipment Required */}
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

                  {/* Reasoning Justification */}
                  <div style={{
                    fontSize: '0.7rem',
                    color: 'var(--text-muted)',
                    fontStyle: 'italic',
                    borderTop: '1px dashed rgba(0, 210, 240, 0.2)',
                    paddingTop: '0.45rem'
                  }}>
                    • Reasoning: {recommendation.justification}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: '#7DD3FC', opacity: 0.8 }}>
                    ℹ️ Advisory Recommendations — Official execution requires authorized field assignment and resolver confirmation.
                  </div>
                </div>

                {/* Citizen Details Card */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '1rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-cyan)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.65rem' }}>
                    <User size={14} /> Citizen Details
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', fontSize: '0.8125rem' }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block' }}>Reported By</span>
                      <strong style={{ color: 'var(--text-main)', fontSize: '0.875rem' }}>{citizenName}</strong>
                    </div>
                    {citizenRole && (
                      <div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block' }}>Role</span>
                        <span style={{ color: 'var(--text-main)' }}>{citizenRole === 'ROLE_USER' ? 'Campus Citizen' : citizenRole}</span>
                      </div>
                    )}
                    {citizenEmail && (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block' }}>Contact</span>
                        <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>{citizenEmail}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Assigned Resolver Card */}
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '1rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: isAssigned ? 'var(--accent-emerald)' : 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.65rem' }}>
                    <Shield size={14} /> Assigned Resolver
                  </div>
                  <div style={{ fontSize: '0.8125rem' }}>
                    {isAssigned ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem' }}>
                        <div>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block' }}>Resolver Name</span>
                          <strong style={{ color: 'var(--text-main)', fontSize: '0.875rem' }}>{resolverName}</strong>
                        </div>
                        {resolverUser?.role && (
                          <div>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block' }}>Role</span>
                            <span style={{ color: 'var(--text-main)' }}>{resolverUser.role === 'ROLE_ADMIN' ? 'Administrator' : 'Incident Operator'}</span>
                          </div>
                        )}
                        {resolverUser?.email && (
                          <div style={{ gridColumn: '1 / -1' }}>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block' }}>Contact</span>
                            <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>{resolverUser.email}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-subtle)', fontStyle: 'italic' }}>
                        <AlertTriangle size={14} style={{ color: 'var(--accent-amber)' }} />
                        Unassigned — No resolver currently handling this incident
                      </div>
                    )}
                  </div>
                </div>

                {/* Taxonomy Details: Category & Location */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem' }}>
                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: '#7DD3FC', fontWeight: 600, marginBottom: '0.25rem' }}>
                      <Tag size={12} /> Category
                    </div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.875rem' }}>
                      {currentIncident?.categoryName || (typeof currentIncident?.category === 'object' && currentIncident.category !== null ? currentIncident.category.name : typeof currentIncident?.category === 'string' ? currentIncident.category : undefined) || 'Uncategorized'}
                    </div>
                  </div>

                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: '#7DD3FC', fontWeight: 600, marginBottom: '0.25rem' }}>
                      <MapPin size={12} /> Location
                    </div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.875rem' }}>
                      {currentIncident?.locationName || 'Campus Location'}
                    </div>
                  </div>
                </div>

                {/* Description Card */}
                <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.72rem', color: '#7DD3FC', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>Description</div>
                  <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                    {currentIncident?.description || 'No detailed description provided.'}
                  </p>
                </div>

                {/* Resolution Details Card */}
                {(isResolved || isClosed || Boolean(resolutionRecord)) && (
                  <div style={{
                    backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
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
                        color: 'var(--accent-emerald)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}>
                        <CheckCircle2 size={15} /> Resolution Details
                      </div>
                      {resolvedAtDisplay && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                          {resolvedAtDisplay}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.65rem', fontSize: '0.8125rem' }}>
                      <div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block', marginBottom: '0.2rem' }}>
                          Resolution Summary
                        </span>
                        <div style={{
                          color: resolutionSummary ? 'var(--text-main)' : 'var(--text-subtle)',
                          fontStyle: resolutionSummary ? 'normal' : 'italic',
                          lineHeight: 1.5,
                          backgroundColor: 'var(--bg-surface)',
                          padding: '0.55rem 0.75rem',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)'
                        }}>
                          {resolutionSummary || 'Not provided'}
                        </div>
                      </div>

                      <div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block', marginBottom: '0.2rem' }}>
                          Root Cause
                        </span>
                        <div style={{
                          color: rootCause ? 'var(--text-main)' : 'var(--text-subtle)',
                          fontStyle: rootCause ? 'normal' : 'italic',
                          lineHeight: 1.5,
                          backgroundColor: 'var(--bg-surface)',
                          padding: '0.55rem 0.75rem',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)'
                        }}>
                          {rootCause || 'Not provided'}
                        </div>
                      </div>

                      {resolutionRecord?.proofImageUrl && (
                        <div>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block', marginBottom: '0.2rem' }}>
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
                    </div>
                  </div>
                )}

                {/* Resolution Input Form (When showResolveForm is active) */}
                {showResolveForm && (
                  <form onSubmit={handleResolveComplaint} style={{
                    backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid var(--accent-cyan)',
                    borderRadius: '8px',
                    padding: '1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem'
                  }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#F0F9FF', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <FileText size={16} style={{ color: 'var(--accent-cyan)' }} />
                      Submit Resolution Record
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                        Resolution Summary (Required) *
                      </label>
                      <textarea
                        className="input"
                        rows={2}
                        required
                        value={resolutionSummaryInput}
                        onChange={(e) => setResolutionSummaryInput(e.target.value)}
                        placeholder="Detail the technical repair or operational fix executed..."
                        style={{ width: '100%', fontSize: '0.8125rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                        Root Cause (Required) *
                      </label>
                      <input
                        className="input"
                        required
                        value={rootCauseInput}
                        onChange={(e) => setRootCauseInput(e.target.value)}
                        placeholder="E.g., Component wear, gasket deterioration, power surge..."
                        style={{ width: '100%', fontSize: '0.8125rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                        Resolution Proof Photo / Document (Optional)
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
                          <span>{proofFile ? `${proofFile.name} (${Math.round(proofFile.size / 1024)} KB)` : 'Upload private proof image/PDF (.png, .jpg, .pdf, .txt)'}</span>
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.txt"
                            onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                            style={{ display: 'none' }}
                          />
                        </label>
                        {!proofFile && (
                          <input
                            className="input"
                            value={proofImageUrlInput}
                            onChange={(e) => setProofImageUrlInput(e.target.value)}
                            placeholder="Or paste proof image URL (https://... or /api/v1/attachments/...)"
                            style={{ width: '100%', fontSize: '0.78rem' }}
                          />
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowResolveForm(false);
                          setProofFile(null);
                          setProofImageUrlInput('');
                        }}
                        className="btn btn-secondary btn-sm"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isUpdatingStatus}
                        className="btn btn-primary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                      >
                        <CheckCircle2 size={13} /> Confirm Resolution
                      </button>
                    </div>
                  </form>
                )}

                {/* Impact Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', fontSize: '0.8125rem' }}>
                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.75rem', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Users size={16} style={{ color: 'var(--accent-cyan)' }} />
                    <div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>Affected Population</span>
                      <strong style={{ color: 'var(--text-main)' }}>{currentIncident?.totalAffectedPopulation ?? 1} People</strong>
                    </div>
                  </div>
                  <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.75rem', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Clock size={16} style={{ color: 'var(--accent-purple)' }} />
                    <div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>Merged Reports</span>
                      <strong style={{ color: 'var(--text-main)' }}>{currentIncident?.reportCount ?? 1} Submission(s)</strong>
                    </div>
                  </div>
                </div>

                {/* Evidence Attachments & Citizen Communication Thread */}
                {activeId && (
                  <StaffEvidenceAndCommunicationPanel
                    incidentId={activeId}
                    refreshTrigger={refreshTrigger}
                  />
                )}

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

                              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Updated by: </span>
                                <strong style={{ color: 'var(--text-main)' }}>{actorName}</strong>
                                {actorRole && (
                                  <span style={{ color: 'var(--text-muted)', marginLeft: '0.35rem', fontSize: '0.72rem' }}>
                                    ({actorRole === 'ROLE_ADMIN' ? 'Administrator' : actorRole === 'ROLE_OPERATOR' ? 'Operator' : 'User'})
                                  </span>
                                )}
                              </div>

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
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem'
                    }}>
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
              </>
            )}
          </div>
        </div>

        {/* Footer Actions: Dynamic Lifecycle Transitions for Admin */}
        <div style={{
          padding: '1.125rem 1.5rem',
          borderTop: '1px solid var(--border-color)',
          backgroundColor: 'var(--bg-secondary)',
          flexShrink: 0,
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem'
        }}>
          {/* If Resolved, Admin can Close the Complaint */}
          {isResolved && (
            <button
              onClick={handleCloseComplaint}
              disabled={isUpdatingStatus}
              className="btn btn-primary"
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '6px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                backgroundColor: 'var(--accent-emerald)',
                borderColor: 'var(--accent-emerald)'
              }}
            >
              <Lock size={16} /> Close Complaint (Confirm Resolution)
            </button>
          )}

          {/* If Assigned, Admin can initiate work */}
          {isAssignedState && (
            <button
              onClick={handleStartWork}
              disabled={isUpdatingStatus}
              className="btn btn-secondary"
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '6px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                borderColor: 'var(--accent-cyan)',
                color: 'var(--accent-cyan)'
              }}
            >
              <Play size={16} /> Initiate Work (Set IN_PROGRESS)
            </button>
          )}

          {/* If In Progress, Admin can resolve directly */}
          {isInProgress && !showResolveForm && (
            <button
              onClick={() => setShowResolveForm(true)}
              className="btn btn-primary"
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '6px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem'
              }}
            >
              <CheckCircle2 size={16} /> Mark as Resolved
            </button>
          )}

          {/* Assign / Reassign Button */}
          {onAssign && !isClosed && !isResolved && (
            <button
              onClick={() => onAssign(activeId)}
              className={isResolved || isInProgress ? 'btn btn-secondary' : 'btn btn-primary'}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '6px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem'
              }}
            >
              <UserCheck size={18} />
              {isAssigned ? 'Reassign Staff Member' : 'Assign Resolver'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminIncidentDetailDrawer;
