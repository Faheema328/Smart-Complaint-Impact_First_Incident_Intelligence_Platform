import React from 'react';

interface PriorityBadgeProps {
  level?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string | null;
  score?: number | null;
  pending?: boolean;
  className?: string;
  showScore?: boolean;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({
  level,
  score,
  pending = false,
  className = '',
  showScore = true
}) => {
  const normalizedLevel = (level || '').trim().toUpperCase();
  if (
    pending ||
    !normalizedLevel ||
    normalizedLevel === 'PENDING' ||
    normalizedLevel === 'UNLINKED' ||
    normalizedLevel === 'NOT_PRIORITIZED'
  ) {
    return (
      <span
        className={`badge badge-secondary ${className}`}
        title="Priority score will be assigned once this report is linked to an incident"
      >
        NOT PRIORITIZED
      </span>
    );
  }

  const scoreDisplay =
    typeof score === 'number' && !Number.isNaN(score) && showScore
      ? ` (${score.toFixed(1)})`
      : '';

  switch (normalizedLevel) {
    case 'CRITICAL':
      return (
        <span className={`badge badge-critical ${className}`}>
          CRITICAL{scoreDisplay}
        </span>
      );
    case 'HIGH':
      return (
        <span className={`badge badge-high ${className}`}>
          HIGH{scoreDisplay}
        </span>
      );
    case 'MEDIUM':
      return (
        <span className={`badge badge-medium ${className}`}>
          MEDIUM{scoreDisplay}
        </span>
      );
    case 'LOW':
    default:
      return (
        <span className={`badge badge-low ${className}`}>
          LOW{scoreDisplay}
        </span>
      );
  }
};

export default PriorityBadge;
