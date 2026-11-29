import React from 'react';

interface MetricCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  accent?: 'cyan' | 'violet' | 'purple' | 'red' | 'critical' | 'emerald' | 'amber' | 'blue';
  onClick?: () => void;
  style?: React.CSSProperties;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtext,
  icon,
  accent = 'cyan',
  onClick,
  style
}) => {
  const accentClass = `card-accent-${accent}`;
  const iconPodClass = `icon-pod icon-pod-${accent === 'purple' ? 'violet' : accent === 'critical' ? 'red' : accent}`;
  const badgeColor = accent === 'purple' ? 'violet' : accent === 'critical' ? 'red' : accent === 'blue' ? 'cyan' : accent;

  return (
    <div
      className={`card metric-card ${accentClass} ${onClick ? 'card-interactive' : ''}`}
      onClick={onClick}
      style={{
        cursor: onClick ? 'pointer' : 'default',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        ...style
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
        <div className={`metric-label analytics-metric-badge analytics-metric-badge-${badgeColor}`}>
          {label}
        </div>
        {icon && (
          <div className={iconPodClass}>
            {icon}
          </div>
        )}
      </div>
      <div>
        <div className="metric-value">{value}</div>
        {subtext && <div className="metric-subtext">{subtext}</div>}
      </div>
    </div>
  );
};

export default MetricCard;
