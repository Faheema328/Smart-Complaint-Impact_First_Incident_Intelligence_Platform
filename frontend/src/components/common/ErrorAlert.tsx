import React from 'react';
import { AlertCircle } from 'lucide-react';

interface ErrorAlertProps {
  message: string;
  onRetry?: () => void;
}

export const ErrorAlert: React.FC<ErrorAlertProps> = ({ message, onRetry }) => {
  return (
    <div
      className="card card-accent-critical"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.875rem',
        padding: '0.875rem 1.25rem',
        borderRadius: '10px',
        backgroundColor: 'var(--bg-surface)'
      }}
    >
      <div className="icon-pod icon-pod-red" style={{ width: '34px', height: '34px', borderRadius: '8px' }}>
        <AlertCircle size={18} />
      </div>
      <span style={{ flex: 1, fontSize: '0.84rem', color: 'var(--priority-critical-text)', fontWeight: 500 }}>
        {message}
      </span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn btn-danger btn-sm"
          style={{ whiteSpace: 'nowrap' }}
        >
          Retry
        </button>
      )}
    </div>
  );
};

export default ErrorAlert;
