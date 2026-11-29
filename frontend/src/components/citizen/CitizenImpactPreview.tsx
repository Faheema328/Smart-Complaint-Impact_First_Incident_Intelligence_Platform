import React from 'react';
import {
  Sparkles,
  X,
  Eye,
  Activity,
  ListOrdered,
  Layers,
  MapPin,
  CheckCircle2
} from 'lucide-react';
import { ImpactRippleResponse, IncidentSummaryResponse } from '../../types';
import { ImpactRippleStepper } from '../pipeline/ImpactRippleStepper';
import { formatIncidentId } from '../../utils/formatters';

interface CitizenImpactPreviewProps {
  ripple: ImpactRippleResponse;
  onDismiss?: () => void;
  onViewDetails?: (incident: IncidentSummaryResponse) => void;
}

export const CitizenImpactPreview: React.FC<CitizenImpactPreviewProps> = ({
  ripple,
  onDismiss,
  onViewDetails
}) => {
  const incident = ripple.incident;
  const priority = ripple.priority;
  const queue = ripple.queue;
  const clustering = ripple.clustering;

  if (!incident) return null;

  const categoryLabel = incident.categoryName || (typeof incident.category === 'object' && incident.category !== null ? incident.category.name : incident.category) || 'General';
  const locationLabel = incident.locationName || (typeof (incident as any).location === 'object' && (incident as any).location !== null ? (incident as any).location.name : (incident as any).location) || 'Campus Main';

  // Normalized score & level
  const score = priority?.finalScore ?? incident.priorityScore ?? 0;
  const level = priority?.priorityLevel ?? incident.priorityLevel ?? 'LOW';

  // Semantic color mapping
  const getLevelColor = (lvl: string) => {
    switch (lvl) {
      case 'CRITICAL':
        return {
          primary: '#FB7185',
          bg: 'rgba(251, 113, 133, 0.12)',
          border: 'rgba(251, 113, 133, 0.35)',
          glow: 'rgba(251, 113, 133, 0.25)'
        };
      case 'HIGH':
        return {
          primary: '#FB923C',
          bg: 'rgba(251, 146, 60, 0.12)',
          border: 'rgba(251, 146, 60, 0.35)',
          glow: 'rgba(251, 146, 60, 0.25)'
        };
      case 'MEDIUM':
        return {
          primary: '#FBBF24',
          bg: 'rgba(251, 191, 36, 0.12)',
          border: 'rgba(251, 191, 36, 0.35)',
          glow: 'rgba(251, 191, 36, 0.25)'
        };
      case 'LOW':
      default:
        return {
          primary: '#60A5FA',
          bg: 'rgba(96, 165, 250, 0.12)',
          border: 'rgba(96, 165, 250, 0.35)',
          glow: 'rgba(96, 165, 250, 0.25)'
        };
    }
  };

  const levelColor = getLevelColor(level);

  // SVG Circular Gauge calculation
  // Radius = 44, Circumference = 2 * PI * 44 = 276.46
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  // Queue position formatting
  const queueRank = queue?.heapPosition !== undefined
    ? `#${String(queue.heapPosition).padStart(2, '0')}`
    : '#01';

  // Clustering related reports state
  const hasRelatedReports = (incident.reportCount && incident.reportCount > 1) ||
    clustering?.decision === 'ATTACH_TO_EXISTING' ||
    Boolean(clustering?.candidateIncidentId);

  const relatedCount = incident.reportCount && incident.reportCount > 1
    ? incident.reportCount
    : (hasRelatedReports ? 2 : 1);

  const confidencePercent = clustering?.overallConfidence !== undefined
    ? Math.round(clustering.overallConfidence * 100)
    : null;

  return (
    <div
      className="card impact-ripple-intelligence-panel"
      style={{
        padding: '1.5rem',
        borderRadius: '16px',
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid rgba(34, 211, 238, 0.25)',
        boxShadow: 'var(--shadow-lg), 0 0 30px rgba(34, 211, 238, 0.08)',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Top 3px illuminated cyan-to-violet accent line */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '3px',
          background: 'linear-gradient(90deg, var(--accent-cyan), var(--accent-violet))',
          boxShadow: '0 0 10px rgba(34, 211, 238, 0.4)'
        }}
      />

      {/* Header bar: Identity & Controls */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          flexWrap: 'wrap',
          marginBottom: '1.25rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
          <div
            className="icon-pod icon-pod-cyan"
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              backgroundColor: 'rgba(34, 211, 238, 0.12)',
              border: '1px solid rgba(34, 211, 238, 0.3)',
              color: 'var(--accent-cyan)',
              boxShadow: '0 0 16px rgba(34, 211, 238, 0.2)'
            }}
          >
            <Sparkles size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: 'var(--accent-cyan)',
                  fontFamily: 'var(--font-mono)'
                }}
              >
                IMPACT RIPPLE INTELLIGENCE
              </span>
              <span
                className="badge badge-tech"
                style={{
                  fontSize: '0.6875rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                  borderColor: 'rgba(16, 185, 129, 0.3)',
                  color: 'var(--accent-emerald)'
                }}
              >
                <CheckCircle2 size={11} /> EVALUATION COMPLETE
              </span>
            </div>
            <h2
              style={{
                fontSize: '1.25rem',
                fontWeight: 800,
                color: 'var(--text-main)',
                margin: '0.2rem 0 0 0',
                letterSpacing: '-0.02em',
                lineHeight: 1.3
              }}
            >
              {formatIncidentId(incident)} — {incident.title}
            </h2>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.85rem',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
                marginTop: '0.25rem',
                flexWrap: 'wrap'
              }}
            >
              <span>{categoryLabel}</span>
              <span>•</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <MapPin size={12} style={{ color: 'var(--accent-cyan)' }} />
                {locationLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {onViewDetails && (
            <button
              onClick={() => onViewDetails(incident)}
              className="btn btn-secondary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem' }}
            >
              <Eye size={13} /> View Full Record
            </button>
          )}
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="modal-close-btn"
              title="Dismiss Intelligence Banner"
              aria-label="Dismiss Intelligence Banner"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* 4-Stage Lifecycle Stepper */}
      <div style={{ marginBottom: '1.25rem' }}>
        <ImpactRippleStepper currentStep={4} />
      </div>

      {/* 2-Column Intelligence Grid (Scorecard + Operations Cards) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1rem',
          alignItems: 'stretch'
        }}
      >
        {/* LEFT COLUMN: PRIORITY SCORECARD */}
        <div
          className="card scorecard-box"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            border: `1px solid ${levelColor.border}`,
            boxShadow: `0 4px 20px rgba(0, 0, 0, 0.35), 0 0 20px ${levelColor.glow}`,
            borderRadius: '14px',
            padding: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative'
          }}
        >
          {/* Card Title */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: levelColor.bg,
                    color: levelColor.primary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Activity size={16} />
                </div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)'
                  }}
                >
                  PRIORITY SCORECARD
                </span>
              </div>
              <span
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '9999px',
                  backgroundColor: levelColor.bg,
                  border: `1px solid ${levelColor.border}`,
                  color: levelColor.primary,
                  letterSpacing: '0.05em'
                }}
              >
                {level}
              </span>
            </div>

            {/* Circular Gauge & Main Stat */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.5rem',
                margin: '0.5rem 0 1.25rem 0',
                flexWrap: 'wrap'
              }}
            >
              {/* SVG Circular Meter */}
              <div style={{ position: 'relative', width: '110px', height: '110px' }}>
                <svg
                  viewBox="0 0 100 100"
                  style={{
                    transform: 'rotate(-90deg)',
                    width: '100%',
                    height: '100%',
                    filter: `drop-shadow(0 0 6px ${levelColor.glow})`
                  }}
                >
                  {/* Background Track */}
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="8"
                  />
                  {/* Progress Arc */}
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke={levelColor.primary}
                    strokeWidth="8"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    style={{
                      transition: 'stroke-dashoffset 0.6s cubic-bezier(0.16, 1, 0.3, 1)'
                    }}
                  />
                </svg>

                {/* Score in Center */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center'
                  }}
                >
                  <span
                    style={{
                      fontSize: '1.55rem',
                      fontWeight: 800,
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-main)',
                      lineHeight: 1
                    }}
                  >
                    {score.toFixed(1)}
                  </span>
                  <span
                    style={{
                      fontSize: '0.625rem',
                      fontWeight: 700,
                      color: levelColor.primary,
                      letterSpacing: '0.04em',
                      marginTop: '0.2rem'
                    }}
                  >
                    {level}
                  </span>
                </div>
              </div>

              {/* Explanatory Context */}
              <div style={{ maxWidth: '180px' }}>
                <div
                  style={{
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    lineHeight: 1.3
                  }}
                >
                  Impact-Aware Priority
                </div>
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    marginTop: '0.3rem',
                    lineHeight: 1.45
                  }}
                >
                  Dynamically evaluated using reported severity, affected population, and campus safety context.
                </div>
              </div>
            </div>
          </div>

          {/* Factor Breakdown Rows */}
          <div
            style={{
              paddingTop: '0.875rem',
              borderTop: '1px solid rgba(255, 255, 255, 0.07)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}
          >
            {priority ? (
              <>
                {/* Real factors from PriorityBreakdownResponse */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Severity Weight</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>
                    {priority.severityScore !== undefined ? `${priority.severityScore.toFixed(0)} pts` : 'Standard'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Urgency Weight</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>
                    {priority.urgencyScore !== undefined ? `${priority.urgencyScore.toFixed(0)} pts` : 'Standard'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Affected Population</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>
                    {incident.totalAffectedPopulation ?? 1} people
                  </span>
                </div>
                {priority.safetyScore !== undefined && priority.safetyScore > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                    <span style={{ color: 'var(--accent-red)' }}>Safety Hazard Premium</span>
                    <span style={{ fontWeight: 700, color: 'var(--accent-red)', fontFamily: 'var(--font-mono)' }}>
                      +{priority.safetyScore.toFixed(0)} pts
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Clean context when breakdown object is not populated */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>People Affected</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {incident.totalAffectedPopulation ?? 1} reported
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Classification</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {categoryLabel}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Campus Sector</span>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {locationLabel}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: QUEUE POSITION + RELATED REPORTS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* QUEUE POSITION CARD */}
          <div
            className="card queue-position-box"
            style={{
              flex: 1,
              backgroundColor: 'rgba(15, 23, 42, 0.75)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
              borderRadius: '14px',
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <div
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    color: 'var(--accent-emerald)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <ListOrdered size={15} />
                </div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: 'var(--accent-emerald)'
                  }}
                >
                  CURRENT POSITION
                </span>
              </div>
              <div
                style={{
                  fontSize: '2rem',
                  fontWeight: 900,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-main)',
                  lineHeight: 1.1,
                  letterSpacing: '-0.03em'
                }}
              >
                {queueRank}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                in the active resolution queue
                {queue?.queueSize ? ` (of ${queue.queueSize} active incidents)` : ''}
              </div>
            </div>

            <div
              style={{
                padding: '0.625rem 0.875rem',
                borderRadius: '10px',
                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.2)',
                textAlign: 'right'
              }}
            >
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-subtle)' }}>Status</div>
              <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                Active in Queue
              </div>
            </div>
          </div>

          {/* RELATED REPORTS / CLUSTERING CARD */}
          <div
            className="card related-reports-box"
            style={{
              flex: 1,
              backgroundColor: 'rgba(15, 23, 42, 0.75)',
              border: hasRelatedReports
                ? '1px solid rgba(139, 92, 246, 0.3)'
                : '1px solid rgba(255, 255, 255, 0.08)',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
              borderRadius: '14px',
              padding: '1.25rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '6px',
                    backgroundColor: hasRelatedReports ? 'rgba(139, 92, 246, 0.12)' : 'rgba(255, 255, 255, 0.06)',
                    color: hasRelatedReports ? 'var(--accent-violet)' : 'var(--text-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Layers size={15} />
                </div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: hasRelatedReports ? 'var(--accent-violet)' : 'var(--text-muted)'
                  }}
                >
                  RELATED REPORTS
                </span>
              </div>
              {hasRelatedReports && confidencePercent !== null && (
                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--accent-violet)'
                  }}
                >
                  {confidencePercent}% match confidence
                </span>
              )}
            </div>

            {hasRelatedReports ? (
              <div>
                <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {relatedCount} reports connected
                </div>
                {confidencePercent !== null && (
                  <div
                    style={{
                      height: '4px',
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      borderRadius: '9999px',
                      margin: '0.5rem 0',
                      overflow: 'hidden'
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${confidencePercent}%`,
                        backgroundColor: 'var(--accent-violet)',
                        borderRadius: '9999px'
                      }}
                    />
                  </div>
                )}
                <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  Reports describing the same issue were grouped for coordinated review and faster dispatch.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.25rem 0' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(34, 211, 238, 0.08)',
                    color: 'var(--accent-cyan)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    No Related Reports
                  </div>
                  <div style={{ fontSize: '0.71875rem', color: 'var(--text-muted)' }}>
                    No similar reports found at this time. Registered as a distinct incident.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CitizenImpactPreview;
