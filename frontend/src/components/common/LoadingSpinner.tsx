import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  message?: string;
  size?: number;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message = 'Loading data...', size = 24 }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem', gap: '0.75rem', color: 'var(--text-muted)' }}>
      <Loader2 size={size} className="animate-spin" style={{ color: 'var(--primary-color)' }} />
      <span style={{ fontSize: '0.875rem' }}>{message}</span>
    </div>
  );
};

export default LoadingSpinner;
