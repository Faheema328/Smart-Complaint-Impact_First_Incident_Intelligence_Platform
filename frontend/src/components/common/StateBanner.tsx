import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

interface StateBannerProps {
  type: 'error' | 'success' | 'info' | 'warning';
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const StateBanner: React.FC<StateBannerProps> = ({ type, title, message, actionLabel, onAction }) => {
  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle2 size={18} />;
      case 'warning':
        return <AlertTriangle size={18} />;
      case 'info':
        return <Info size={18} />;
      case 'error':
      default:
        return <AlertCircle size={18} />;
    }
  };

  const getAccent = () => {
    switch (type) {
      case 'success': return 'emerald';
      case 'warning': return 'amber';
      case 'info': return 'cyan';
      case 'error': default: return 'red';
    }
  };

  const accent = getAccent();

  return (
    <div
      className={`card card-accent-${accent}`}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.875rem',
        padding: '1rem 1.25rem',
        borderRadius: '10px',
        backgroundColor: 'rgba(16, 23, 38, 0.75)',
        backdropFilter: 'blur(12px)',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      <div className={`icon-pod icon-pod-${accent}`} style={{ width: '34px', height: '34px', borderRadius: '8px' }}>
        {getIcon()}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {title && (
          <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)' }}>
            {title}
          </h4>
        )}
        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          {message}
        </div>
      </div>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="btn btn-secondary btn-sm"
          style={{ alignSelf: 'center', whiteSpace: 'nowrap' }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default StateBanner;
