import React, { useState, useEffect, useMemo } from 'react';
import { StaffUserResponse, IncidentSummaryResponse } from '../../types';
import { staffApi, workflowApi, incidentApi, parseApiError } from '../../api/client';
import { StateBanner } from '../common/StateBanner';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { X, UserCheck, Shield, AlertTriangle, Sparkles, Check, ArrowRight } from 'lucide-react';
import { formatIncidentId } from '../../utils/formatters';
import { recommendOperatorForIncident, OperatorRecommendation } from '../../utils/assignmentEngine';

interface AssignStaffModalProps {
  incidentId: string | number;
  incidentTitle?: string;
  currentAssigneeName?: string;
  incident?: IncidentSummaryResponse | null;
  allIncidents?: IncidentSummaryResponse[];
  onClose: () => void;
  onAssigned: () => void;
}

export const AssignStaffModal: React.FC<AssignStaffModalProps> = ({
  incidentId,
  incidentTitle,
  currentAssigneeName,
  incident: initialIncident,
  allIncidents = [],
  onClose,
  onAssigned,
}) => {
  const [incidentData, setIncidentData] = useState<IncidentSummaryResponse | null>(initialIncident || null);
  const [operators, setOperators] = useState<StaffUserResponse[]>([]);
  const [selectedOperatorId, setSelectedOperatorId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isLoadingStaff, setIsLoadingStaff] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isReassignment = Boolean(currentAssigneeName);
  const currentStatusNormalized = String(incidentData?.currentStatus || incidentData?.status || '').toUpperCase();
  const isAssignmentLocked = currentStatusNormalized === 'CLOSED' || currentStatusNormalized === 'RESOLVED';
  const formattedId = formatIncidentId(incidentId);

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
    let isMounted = true;
    setIsLoadingStaff(true);
    setLoadError(null);

    Promise.allSettled([
      staffApi.getAllStaff(),
      initialIncident ? Promise.resolve(initialIncident) : incidentApi.getIncidentById(incidentId)
    ]).then(([staffRes, incRes]) => {
      if (!isMounted) return;

      if (staffRes.status === 'fulfilled') {
        const allStaff = staffRes.value;
        const activeOperators = allStaff.filter(
          (s) => s.isActive && (s.roles.includes('ROLE_OPERATOR') || s.roles.includes('OPERATOR'))
        );
        setOperators(activeOperators);
      } else {
        setLoadError(parseApiError(staffRes.reason));
      }

      if (incRes.status === 'fulfilled') {
        setIncidentData(incRes.value as any);
      }
    }).finally(() => {
      if (isMounted) setIsLoadingStaff(false);
    });

    return () => {
      isMounted = false;
    };
  }, [incidentId, initialIncident]);

  // Compute recommendation
  const recommendation: OperatorRecommendation | null = useMemo(() => {
    if (!incidentData || operators.length === 0) return null;
    return recommendOperatorForIncident(operators, incidentData, allIncidents);
  }, [incidentData, operators, allIncidents]);

  const handleApplyRecommendation = (rec: OperatorRecommendation) => {
    setSelectedOperatorId(String(rec.operator.id));
    setNotes(`Assigned via intelligent response recommendation (${rec.matchReasons[0] || 'Optimized workload dispatch'})`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOperatorId || isSubmitting || isAssignmentLocked) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await workflowApi.assignIncident({
        incidentId,
        assigneeId: selectedOperatorId,
        notes: notes.trim() ? notes.trim() : undefined,
      });
      onAssigned();
      onClose();
    } catch (err) {
      setSubmitError(parseApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1100,
        padding: '1rem',
      }}
    >
      <div
        className="card modal-content"
        style={{
          width: '100%',
          maxWidth: '520px',
          maxHeight: 'min(92vh, calc(100vh - 2rem))',
          overflowY: 'auto',
          padding: '1.75rem',
          position: 'relative',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
        }}
      >
        <button
          onClick={onClose}
          disabled={isSubmitting}
          style={{
            position: 'absolute',
            top: '1.25rem',
            right: '1.25rem',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            padding: '0.25rem',
          }}
          title="Close dialog"
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div
            style={{
              padding: '0.625rem',
              borderRadius: '8px',
              backgroundColor: 'rgba(14, 165, 233, 0.1)',
              color: 'var(--accent-cyan)',
              display: 'flex',
            }}
          >
            <UserCheck size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#F0F9FF' }}>
              {isReassignment ? 'Reassign Staff Member' : 'Assign Incident Resolver'}
            </h2>
            <div style={{ fontSize: '0.8125rem', color: '#7DD3FC', marginTop: '0.15rem', fontWeight: 500 }}>
              Incident <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>{formattedId}</span>
              {incidentTitle ? ` • ${incidentTitle}` : ''}
            </div>
          </div>
        </div>

        {/* Current Assignment Status Badge */}
        <div
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '6px',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.8125rem',
          }}
        >
          <span style={{ color: 'var(--text-muted)' }}>Current Status:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Shield size={13} style={{ color: currentAssigneeName ? 'var(--accent-emerald)' : 'var(--text-muted)' }} />
            <span style={{ fontWeight: 600, color: currentAssigneeName ? 'var(--text-main)' : 'var(--text-muted)' }}>
              {currentAssigneeName || 'Unassigned'}
            </span>
          </div>
        </div>

        {/* Intelligent Resolver Recommendation Card */}
        {recommendation && (
          <div
            style={{
              backgroundColor: 'rgba(0, 210, 240, 0.05)',
              border: '1px solid rgba(0, 210, 240, 0.3)',
              borderRadius: '8px',
              padding: '0.85rem 1rem',
              marginBottom: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.72rem',
                fontWeight: 700,
                color: 'var(--accent-cyan)',
                letterSpacing: '0.04em'
              }}>
                <Sparkles size={13} /> INTELLIGENT RECOMMENDATION
              </span>
              <span style={{
                fontSize: '0.6875rem',
                fontWeight: 700,
                color: '#6EE7B7',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                padding: '0.1rem 0.45rem',
                borderRadius: '4px',
                fontFamily: 'var(--font-mono)'
              }}>
                {recommendation.suitabilityScore}% Match
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div>
                <strong style={{ color: '#F0F9FF', fontSize: '0.875rem' }}>
                  {recommendation.operator.fullName || recommendation.operator.username}
                </strong>
                <div style={{ fontSize: '0.72rem', color: '#7DD3FC', fontFamily: 'var(--font-mono)' }}>
                  {recommendation.operator.email}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleApplyRecommendation(recommendation)}
                className="btn btn-secondary btn-sm"
                style={{
                  fontSize: '0.72rem',
                  padding: '0.25rem 0.55rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  borderColor: selectedOperatorId === String(recommendation.operator.id) ? 'var(--accent-emerald)' : 'var(--accent-cyan)',
                  color: selectedOperatorId === String(recommendation.operator.id) ? 'var(--accent-emerald)' : 'var(--accent-cyan)'
                }}
              >
                {selectedOperatorId === String(recommendation.operator.id) ? (
                  <><Check size={12} /> Selected</>
                ) : (
                  <>Apply Recommendation <ArrowRight size={12} /></>
                )}
              </button>
            </div>

            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              {recommendation.matchReasons.map((r, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ color: 'var(--accent-cyan)' }}>•</span> {r}
                </div>
              ))}
            </div>
          </div>
        )}

        {isAssignmentLocked && (
          <div style={{ marginBottom: '1.25rem' }}>
            <StateBanner
              type="warning"
              title="Assignment Locked"
              message={`Incidents in ${currentStatusNormalized} status cannot be assigned or reassigned.`}
            />
          </div>
        )}

        {submitError && (
          <div style={{ marginBottom: '1.25rem' }}>
            <StateBanner type="error" title="Assignment Failed" message={submitError} />
          </div>
        )}

        {isLoadingStaff ? (
          <div style={{ padding: '1rem 0' }}>
            <LoadingSkeleton count={3} />
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8125rem', marginTop: '0.75rem' }}>
              Loading available operators...
            </div>
          </div>
        ) : loadError ? (
          <div style={{ marginBottom: '1.25rem' }}>
            <StateBanner
              type="error"
              title="Unable to Load Staff Roster"
              message={loadError}
            />
          </div>
        ) : operators.length === 0 ? (
          <div
            style={{
              padding: '1.5rem',
              textAlign: 'center',
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: '6px',
              border: '1px dashed var(--border-color)',
              marginBottom: '1.25rem',
            }}
          >
            <AlertTriangle size={24} style={{ color: 'var(--accent-amber)', marginBottom: '0.5rem' }} />
            <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.875rem' }}>
              No Active Operators Available
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', margin: '0.5rem 0 0' }}>
              There are no active accounts with the Operator role in Staff Management. Please create or activate an operator account first.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <label
                htmlFor="operator-select"
                style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.4rem' }}
              >
                Select Operator from Roster <span style={{ color: 'var(--accent-rose)' }}>*</span>
              </label>
              <select
                id="operator-select"
                className="input"
                value={selectedOperatorId}
                onChange={(e) => setSelectedOperatorId(e.target.value)}
                disabled={isSubmitting}
                required
                style={{
                  width: '100%',
                  padding: '0.625rem 0.75rem',
                  backgroundColor: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  outline: 'none',
                }}
              >
                <option value="">-- Choose an operator from roster --</option>
                {operators.map((op) => (
                  <option key={String(op.id)} value={String(op.id)}>
                    {op.fullName || op.username} ({op.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="assign-notes"
                style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.4rem' }}
              >
                Operational Instructions / Notes (Optional)
              </label>
              <textarea
                id="assign-notes"
                className="input"
                rows={3}
                placeholder="E.g., Expedited priority due to laboratory schedule. Coordinate with facility lead upon arrival."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isSubmitting}
                style={{
                  width: '100%',
                  padding: '0.625rem 0.75rem',
                  backgroundColor: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={onClose}
                className="btn btn-secondary"
                disabled={isSubmitting}
                style={{ padding: '0.625rem 1.25rem', fontSize: '0.875rem' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting || !selectedOperatorId || isAssignmentLocked}
                style={{
                  padding: '0.625rem 1.25rem',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontWeight: 600,
                }}
              >
                {isSubmitting ? (
                  <>Assigning...</>
                ) : (
                  <>
                    <UserCheck size={16} />
                    {isReassignment ? 'Confirm Reassignment' : 'Confirm Assignment'}
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default AssignStaffModal;
