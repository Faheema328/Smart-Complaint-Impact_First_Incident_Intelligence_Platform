import React from 'react';
import { FileText, GitMerge, Activity, CheckCircle2, ListOrdered } from 'lucide-react';

interface Props {
  currentStep?: number;
  className?: string;
}

export const ImpactRippleStepper: React.FC<Props> = ({ currentStep = 4, className = '' }) => {
  const steps = [
    {
      title: 'Report Received',
      desc: 'Submitted & timestamped',
      icon: FileText,
      color: 'var(--accent-cyan)',
      bg: 'rgba(34, 211, 238, 0.12)',
      border: 'rgba(34, 211, 238, 0.3)',
      glow: '0 0 14px rgba(34, 211, 238, 0.2)'
    },
    {
      title: 'Similar Reports Checked',
      desc: 'Location & category correlation',
      icon: GitMerge,
      color: 'var(--accent-violet)',
      bg: 'rgba(139, 92, 246, 0.12)',
      border: 'rgba(139, 92, 246, 0.3)',
      glow: '0 0 14px rgba(139, 92, 246, 0.2)'
    },
    {
      title: 'Priority Evaluated',
      desc: 'Impact & urgency assessed',
      icon: Activity,
      color: 'var(--accent-amber)',
      bg: 'rgba(245, 158, 11, 0.12)',
      border: 'rgba(245, 158, 11, 0.3)',
      glow: '0 0 14px rgba(245, 158, 11, 0.2)'
    },
    {
      title: 'Queue Position Determined',
      desc: 'Active resolution ranked',
      icon: ListOrdered,
      color: 'var(--accent-emerald)',
      bg: 'rgba(16, 185, 129, 0.12)',
      border: 'rgba(16, 185, 129, 0.3)',
      glow: '0 0 14px rgba(16, 185, 129, 0.2)'
    }
  ];

  return (
    <div className={`impact-stepper-container ${className}`} style={{ width: '100%', position: 'relative' }}>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: '0.875rem',
        position: 'relative'
      }}>
        {steps.map((step, idx) => {
          const StepIcon = step.icon;
          const isDone = idx + 1 <= currentStep;
          const isCurrent = idx + 1 === currentStep;

          return (
            <div
              key={idx}
              className="card ripple-stage-card"
              style={{
                padding: '0.875rem 1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                backgroundColor: isDone ? 'rgba(17, 24, 39, 0.7)' : 'rgba(15, 23, 42, 0.5)',
                borderColor: isCurrent ? step.border : isDone ? 'rgba(255, 255, 255, 0.12)' : 'var(--border-color)',
                boxShadow: isCurrent ? step.glow : 'var(--shadow-sm)',
                borderRadius: '10px',
                transition: 'all 0.2s ease',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Subtle top indicator bar */}
              {isDone && (
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '2px',
                  backgroundColor: step.color
                }} />
              )}

              {/* Icon Pod */}
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  backgroundColor: isDone ? step.bg : 'var(--bg-tertiary)',
                  border: isDone ? `1px solid ${step.border}` : '1px solid var(--border-color)',
                  color: isDone ? step.color : 'var(--text-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  transition: 'all 0.2s ease'
                }}
              >
                {isDone ? (
                  isCurrent ? <StepIcon size={18} /> : <CheckCircle2 size={18} />
                ) : (
                  <StepIcon size={18} />
                )}
              </div>

              {/* Text info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}>
                  <div style={{
                    fontSize: '0.8125rem',
                    fontWeight: 700,
                    color: isDone ? 'var(--text-main)' : 'var(--text-muted)',
                    letterSpacing: '-0.01em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}>
                    {step.title}
                  </div>
                  <span style={{
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    fontFamily: 'var(--font-mono)',
                    color: isDone ? step.color : 'var(--text-subtle)',
                    opacity: 0.8
                  }}>
                    0{idx + 1}
                  </span>
                </div>
                <div style={{
                  fontSize: '0.71875rem',
                  color: 'var(--text-subtle)',
                  marginTop: '0.15rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {step.desc}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ImpactRippleStepper;
