import React, { useState } from 'react';
import { authApi, parseApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  REGISTRATION_RULES,
  validateAndBuildRegistrationPayload,
  validateAndNormalizeLoginPayload
} from '../utils/authValidation';
import { X, Lock, LogIn, UserPlus, RefreshCw, ShieldAlert, AlertTriangle, Eye, EyeOff } from 'lucide-react';

interface PasswordVisibilityButtonProps {
  visible: boolean;
  onToggle: () => void;
}

const PasswordVisibilityButton: React.FC<PasswordVisibilityButtonProps> = ({ visible, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={visible ? 'Hide password' : 'Show password'}
    aria-pressed={visible}
    title={visible ? 'Hide password' : 'Show password'}
    style={{
      position: 'absolute',
      right: '0.5rem',
      top: '50%',
      transform: 'translateY(-50%)',
      background: 'none',
      border: 'none',
      color: 'var(--text-muted)',
      cursor: 'pointer',
      padding: '0.375rem',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: '0.25rem'
    }}
  >
    {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
  </button>
);

interface AuthModalProps {
  initialMode?: 'login' | 'register' | 'admin';
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ initialMode = 'login', onClose }) => {
  const { login } = useAuth();

  const isOperationsIngress = initialMode === 'admin';
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(
    isOperationsIngress ? 'login' : (initialMode === 'register' ? 'register' : 'login')
  );

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Registration Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (activeTab === 'login') {
        const loginValidation = validateAndNormalizeLoginPayload({
          identifier,
          password,
          isOperationsIngress
        });

        if (!loginValidation.valid || !loginValidation.payload) {
          setError(loginValidation.error || 'Please enter a valid email address and password.');
          setIsLoading(false);
          return;
        }

        const res = await authApi.login({ username: loginValidation.payload.username, password });
        const tokenVal = res?.token || res?.accessToken;
        if (!res || !tokenVal) {
          throw new Error('Invalid username or password. Please try again.');
        }

        login(tokenVal, res.user);
        onClose();
      } else {
        // Citizen Registration Flow
        const validation = validateAndBuildRegistrationPayload({
          fullName: name,
          email,
          password,
          confirmPassword
        });

        if (!validation.valid || !validation.payload) {
          setError(validation.error || 'Please verify your registration details.');
          setIsLoading(false);
          return;
        }

        const res = await authApi.register(validation.payload);

        const tokenVal = res?.token || res?.accessToken;
        if (!res || !tokenVal) {
          throw new Error('Unable to complete registration. Please try again.');
        }

        login(tokenVal, res.user);
        onClose();
      }
    } catch (err: any) {
      console.error('Authentication attempt failed:', err);
      setError(parseApiError(err));
      // Do NOT close modal or clear application state on authentication failure!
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
      backgroundColor: 'rgba(0, 0, 0, 0.75)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1rem'
    }}>
      <div className="card modal-content" style={{
        width: '100%',
        maxWidth: '440px',
        maxHeight: 'min(90vh, calc(100vh - 2rem))',
        overflowY: 'auto',
        padding: '1.75rem',
        position: 'relative',
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-color)'
      }}>
        <button
          onClick={onClose}
          type="button"
          style={{
            position: 'absolute',
            top: '1.25rem',
            right: '1.25rem',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '0.25rem',
            borderRadius: '0.375rem'
          }}
        >
          <X size={20} />
        </button>

        <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '50%',
            backgroundColor: isOperationsIngress ? 'var(--accent-violet-bg)' : 'var(--accent-cyan-bg)',
            color: isOperationsIngress ? 'var(--accent-violet)' : 'var(--accent-cyan)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '0.5rem'
          }}>
            {isOperationsIngress ? <Lock size={20} /> : <ShieldAlert size={20} />}
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
            {isOperationsIngress ? 'Operations & Admin Access' : 'Smart Complaint Access'}
          </h2>
        </div>

        {!isOperationsIngress ? (
          <div style={{
            display: 'flex',
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: '0.5rem',
            padding: '0.25rem',
            marginBottom: '1.25rem',
            border: '1px solid var(--border-color)'
          }}>
            <button
              type="button"
              onClick={() => { setActiveTab('login'); setShowPassword(false); setShowConfirmPassword(false); setError(null); }}
              style={{
                flex: 1,
                padding: '0.5rem',
                border: 'none',
                borderRadius: '0.375rem',
                backgroundColor: activeTab === 'login' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'login' ? 'var(--text-main)' : 'var(--text-muted)',
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: 'pointer'
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('register'); setShowPassword(false); setShowConfirmPassword(false); setError(null); }}
              style={{
                flex: 1,
                padding: '0.5rem',
                border: 'none',
                borderRadius: '0.375rem',
                backgroundColor: activeTab === 'register' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'register' ? 'var(--text-main)' : 'var(--text-muted)',
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: 'pointer'
              }}
            >
              Create Account
            </button>
          </div>
        ) : (
          <div style={{
            backgroundColor: 'var(--accent-violet-bg)',
            border: '1px solid var(--accent-violet-border)',
            borderRadius: '0.5rem',
            padding: '0.75rem 1rem',
            marginBottom: '1.25rem',
            fontSize: '0.8125rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.4
          }}>
            <div style={{ marginBottom: import.meta.env.DEV ? '0.4rem' : 0 }}>
              {import.meta.env.DEV ? (
                <>Notice: Admin &amp; Operator access is restricted. Default password is <strong>password123</strong>.</>
              ) : (
                <>Notice: Authorized Operations &amp; Administrator access only.</>
              )}
            </div>
            {import.meta.env.DEV && (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.5rem' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Quick Fill:</span>
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier('admin@smartcomplaint.com');
                    setPassword('password123');
                    setError(null);
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier('operator1@smartcomplaint.com');
                    setPassword('password123');
                    setError(null);
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}
                >
                  Operator
                </button>
              </div>
            )}
          </div>
        )}

        {error && (
          <div style={{
            backgroundColor: 'var(--accent-red-bg)',
            border: '1px solid var(--accent-red-border)',
            borderRadius: '0.375rem',
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            color: 'var(--accent-red)',
            fontSize: '0.875rem',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '0.625rem'
          }}>
            <AlertTriangle size={18} style={{ color: 'var(--accent-red)', flexShrink: 0 }} />
            <span>{typeof error === 'string' ? error : (error as any)?.message || String(error)}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {activeTab === 'login' ? (
            <>
              <div>
                <label
                  htmlFor="login-email"
                  className="form-label"
                  style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.375rem' }}
                >
                  {isOperationsIngress ? 'Staff Email or Handle' : 'Email Address'}
                </label>
                <input
                  id="login-email"
                  type={isOperationsIngress ? 'text' : 'email'}
                  placeholder={isOperationsIngress ? 'Enter staff email or handle (e.g. admin)' : 'you@example.com'}
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => { setIdentifier(e.target.value); if (error) setError(null); }}
                  className="form-control"
                  style={{ width: '100%', padding: '0.625rem 0.875rem', backgroundColor: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '0.375rem', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}
                  required
                />
              </div>

              <div>
                <label className="form-label" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.375rem' }}>
                  Password
                </label>
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
                    className="form-control"
                    style={{ width: '100%', padding: '0.625rem 2.5rem 0.625rem 0.875rem', backgroundColor: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '0.375rem', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}
                    required
                  />
                  <PasswordVisibilityButton
                    visible={showPassword}
                    onToggle={() => setShowPassword((prev) => !prev)}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="register-full-name" className="form-label" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.375rem' }}>
                  Full Name
                </label>
                <input
                  id="register-full-name"
                  type="text"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => { setName(e.target.value); if (error) setError(null); }}
                  className="form-control"
                  style={{ width: '100%', padding: '0.625rem 0.875rem', backgroundColor: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '0.375rem', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}
                  minLength={REGISTRATION_RULES.FULL_NAME_MIN_LENGTH}
                  maxLength={REGISTRATION_RULES.FULL_NAME_MAX_LENGTH}
                  autoComplete="name"
                  required
                />
              </div>

              <div>
                <label htmlFor="register-email" className="form-label" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.375rem' }}>
                  Email Address
                </label>
                <input
                  id="register-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }}
                  className="form-control"
                  style={{ width: '100%', padding: '0.625rem 0.875rem', backgroundColor: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '0.375rem', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}
                  maxLength={REGISTRATION_RULES.EMAIL_MAX_LENGTH}
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <label htmlFor="register-password" className="form-label" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.375rem' }}>
                  Password
                </label>
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create a password (6–100 characters)"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
                    className="form-control"
                    style={{ width: '100%', padding: '0.625rem 2.5rem 0.625rem 0.875rem', backgroundColor: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '0.375rem', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}
                    minLength={REGISTRATION_RULES.PASSWORD_MIN_LENGTH}
                    maxLength={REGISTRATION_RULES.PASSWORD_MAX_LENGTH}
                    autoComplete="new-password"
                    required
                  />
                  <PasswordVisibilityButton
                    visible={showPassword}
                    onToggle={() => setShowPassword((prev) => !prev)}
                  />
                </div>
                <p style={{ margin: '0.3rem 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Must be 6–100 characters. Use this email and password to sign in later.
                </p>
              </div>

              <div>
                <label htmlFor="register-confirm-password" className="form-label" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.375rem' }}>
                  Confirm Password
                </label>
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    id="register-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm your password"
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); if (error) setError(null); }}
                    className="form-control"
                    style={{ width: '100%', padding: '0.625rem 2.5rem 0.625rem 0.875rem', backgroundColor: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '0.375rem', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}
                    minLength={REGISTRATION_RULES.PASSWORD_MIN_LENGTH}
                    maxLength={REGISTRATION_RULES.PASSWORD_MAX_LENGTH}
                    autoComplete="new-password"
                    required
                  />
                  <PasswordVisibilityButton
                    visible={showConfirmPassword}
                    onToggle={() => setShowConfirmPassword((prev) => !prev)}
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="btn btn-primary auth-submit-btn"
            style={{ width: '100%', marginTop: '0.5rem', padding: '0.75rem', borderRadius: '0.375rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          >
            {isLoading ? <RefreshCw size={16} className="animate-spin" /> : (activeTab === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />)}
            {isLoading ? (activeTab === 'login' ? 'Signing In...' : 'Creating Account...') : (activeTab === 'login' ? 'Sign In' : 'Create Account')}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AuthModal;
