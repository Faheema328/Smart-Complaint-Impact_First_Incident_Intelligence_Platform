import React, { useState } from 'react';
import { staffApi, parseApiError } from '../../api/client';
import { StateBanner } from '../common/StateBanner';
import { X, UserPlus, RefreshCw } from 'lucide-react';

interface CreateStaffModalProps {
  onClose: () => void;
  onStaffCreated: () => void;
}

export const CreateStaffModal: React.FC<CreateStaffModalProps> = ({ onClose, onStaffCreated }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ROLE_OPERATOR' | 'ROLE_ADMIN'>('ROLE_OPERATOR');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prevent background-page scrolling while modal is open
  React.useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Listen for Escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await staffApi.createStaff({
        name: fullName || username,
        username,
        password,
        fullName,
        email,
        roles: [role]
      });
      onStaffCreated();
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1rem'
    }}>
      <div className="card modal-content" style={{
        width: '100%',
        maxWidth: '460px',
        maxHeight: 'min(90vh, calc(100vh - 2rem))',
        overflowY: 'auto',
        padding: '1.75rem',
        position: 'relative'
      }}>
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '1.25rem',
            right: '1.25rem',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          <X size={20} />
        </button>

        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 1rem 0', color: 'var(--text-main)' }}>
          Provision Staff Account
        </h2>

        {error && (
          <div style={{ marginBottom: '1rem' }}>
            <StateBanner type="error" message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label className="form-label">Role Privilege *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              className="form-control"
            >
              <option value="ROLE_OPERATOR">Operator (ROLE_OPERATOR)</option>
              <option value="ROLE_ADMIN">Administrator (ROLE_ADMIN)</option>
            </select>
          </div>

          <div>
            <label className="form-label">Username *</label>
            <input
              type="text"
              placeholder="e.g. operator_rahul"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="form-control"
              required
            />
          </div>

          <div>
            <label className="form-label">Full Name *</label>
            <input
              type="text"
              placeholder="e.g. Rahul Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="form-control"
              required
            />
          </div>

          <div>
            <label className="form-label">Email Address *</label>
            <input
              type="email"
              placeholder="e.g. rahul@campus.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="form-control"
              required
            />
          </div>

          <div>
            <label className="form-label">Temporary Password *</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-control"
              required
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={isLoading}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              {isLoading ? <RefreshCw size={14} className="animate-spin" /> : <UserPlus size={14} />}
              Provision Staff
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateStaffModal;
