import React from 'react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const normalized = (status || 'NEW').toUpperCase();
  switch (normalized) {
    case 'RESOLVED':
    case 'CLOSED':
      return (
        <span className={`ops-badge ops-badge-resolved ${className}`}>
          <span className="ops-status-dot dot-resolved" />
          {normalized}
        </span>
      );
    case 'IN_PROGRESS':
    case 'INVESTIGATING':
      return (
        <span className={`ops-badge ops-badge-in-progress ${className}`}>
          <span className="ops-status-dot dot-in-progress" />
          {normalized === 'INVESTIGATING' ? 'INVESTIGATING' : 'IN_PROGRESS'}
        </span>
      );
    case 'ASSIGNED':
    case 'TRIAGED':
      return (
        <span className={`ops-badge ops-badge-assigned ${className}`}>
          <span className="ops-status-dot dot-assigned" />
          {normalized}
        </span>
      );
    case 'REPORTED':
    case 'NEW':
      return (
        <span className={`ops-badge ops-badge-reported ${className}`}>
          <span className="ops-status-dot dot-reported" />
          {normalized}
        </span>
      );
    case 'SUBMITTED':
    case 'PENDING_TRIAGE':
      return (
        <span className={`ops-badge ops-badge-default ${className}`}>
          <span className="ops-status-dot dot-default" />
          AWAITING TRIAGE
        </span>
      );
    case 'DISMISSED':
    case 'DUPLICATE':
      return (
        <span className={`ops-badge ops-badge-duplicate ${className}`}>
          <span className="ops-status-dot dot-duplicate" />
          {normalized}
        </span>
      );
    default:
      return (
        <span className={`ops-badge ops-badge-default ${className}`}>
          <span className="ops-status-dot dot-default" />
          {normalized || 'UNKNOWN'}
        </span>
      );
  }
};

export default StatusBadge;
