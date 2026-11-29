import React from 'react';

interface PriorityBadgeProps {
  level: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string;
  score?: number;
  className?: string;
  showScore?: boolean;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({
  level,
  score,
  className = '',
  showScore = true
}) => {
  const normalizedLevel = (level || 'LOW').toUpperCase();
  const scoreDisplay = score !== undefined && showScore ? ` (${score.toFixed(1)})` : '';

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
