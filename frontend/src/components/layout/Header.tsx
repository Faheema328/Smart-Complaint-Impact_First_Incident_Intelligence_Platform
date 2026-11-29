import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  ShieldAlert, User, LogOut, LogIn, Activity, Users, BarChart2, Layers
} from 'lucide-react';

interface HeaderProps {
  currentView?: any;
  onNavigate?: any;
  onOpenAuthModal?: any;
}

export const Header: React.FC<HeaderProps> = ({ currentView, onNavigate, onOpenAuthModal }) => {
  const { user, isAuthenticated, logout } = useAuth();

  const userRole = (user as any)?.role || (Array.isArray(user?.roles) ? user.roles[0] : null) || 'ROLE_USER';
  const isAdmin = isAuthenticated && userRole === 'ROLE_ADMIN';
  const isOperator = isAuthenticated && userRole === 'ROLE_OPERATOR';
  const isCitizen = isAuthenticated && userRole === 'ROLE_USER';

  const isNavActive = (view: string) => {
    if (!isAuthenticated) {
      return view === 'home' || view === 'landing';
    }

    if (isAdmin) {
      switch (view) {
        case 'admin-queue':
          // Operations Command is active whenever Admin is viewing queue
          // (which is the main dashboard if not on analytics, staff, or health)
          return currentView === 'admin-queue' || (currentView !== 'admin-analytics' && currentView !== 'analytics' && currentView !== 'staff' && currentView !== 'admin-staff' && currentView !== 'health');

        case 'analytics':
          return currentView === 'admin-analytics' || currentView === 'analytics';

        case 'staff':
          return currentView === 'admin-staff' || currentView === 'staff';

        case 'health':
          return currentView === 'health';

        default:
          return false;
      }
    }

    if (isOperator) {
      switch (view) {
        case 'admin-queue':
          return currentView === 'operator-incidents' || currentView === 'admin-queue' || (currentView !== 'admin-analytics' && currentView !== 'analytics' && currentView !== 'health');

        case 'analytics':
          return currentView === 'admin-analytics' || currentView === 'analytics';

        case 'health':
          return currentView === 'health';

        default:
          return false;
      }
    }

    if (isCitizen) {
      switch (view) {
        case 'citizen':
          return currentView === 'citizen-report' || currentView !== 'health';

        case 'health':
          return currentView === 'health';

        default:
          return false;
      }
    }

    return false;
  };

  return (
    <header style={{
      backgroundColor: 'rgba(3, 7, 18, 0.94)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      borderBottom: '1px solid var(--border-color)',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.45), 0 1px 0 rgba(255, 255, 255, 0.03)',
      padding: '0.875rem 1.5rem',
      position: 'sticky',
      top: 0,
      zIndex: 100,
      width: '100%',
      boxSizing: 'border-box'
    }}>
      <div style={{
        maxWidth: '1280px',
        margin: '0 auto',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        {/* Brand Title */}
        <div
          onClick={() => onNavigate('home')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onNavigate('home'); } }}
          style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', minWidth: 0, flexShrink: 1 }}
        >
          <div className="icon-pod icon-pod-cyan" style={{ width: '38px', height: '38px', borderRadius: '10px', flexShrink: 0 }}>
            <ShieldAlert size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Smart Complaint — Impact-First Incident Intelligence
            </div>
            <div
              style={{ fontSize: '0.725rem', color: 'var(--accent-cyan)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              title="Dhaanish Chennai College of Engineering (DACE)"
            >
              Dhaanish Chennai College of Engineering (DACE)
            </div>
          </div>
        </div>

        {/* Navigation Tabs (Authenticated Only) */}
        {isAuthenticated && (
          <nav
            className="header-nav-strip"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              overflowX: 'auto',
              maxWidth: '100%',
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'none',
              padding: '0.15rem 0'
            }}
          >
            {isCitizen && (
              <button
                onClick={() => onNavigate('citizen')}
                className={`header-nav-btn ${isNavActive('citizen') ? 'active' : ''}`}
              >
                <User size={14} /> Citizen Portal
              </button>
            )}

            {isOperator && (
              <>
                <button
                  onClick={() => onNavigate('admin-queue')}
                  className={`header-nav-btn ${isNavActive('admin-queue') ? 'active' : ''}`}
                >
                  <Layers size={14} /> Operational Workspace
                </button>

                <button
                  onClick={() => onNavigate('analytics')}
                  className={`header-nav-btn ${isNavActive('analytics') ? 'active' : ''}`}
                >
                  <BarChart2 size={14} /> Analytics
                </button>
              </>
            )}

            {isAdmin && (
              <>
                <button
                  onClick={() => onNavigate('admin-queue')}
                  className={`header-nav-btn ${isNavActive('admin-queue') ? 'active' : ''}`}
                >
                  <Layers size={14} /> Operations Command
                </button>

                <button
                  onClick={() => onNavigate('analytics')}
                  className={`header-nav-btn ${isNavActive('analytics') ? 'active' : ''}`}
                >
                  <BarChart2 size={14} /> Analytics
                </button>

                <button
                  onClick={() => onNavigate('staff')}
                  className={`header-nav-btn ${isNavActive('staff') ? 'active' : ''}`}
                >
                  <Users size={14} /> Staff Management
                </button>
              </>
            )}

            {(isAdmin || isOperator) && (
              <button
                onClick={() => onNavigate('health')}
                className={`header-nav-btn ${isNavActive('health') ? 'active' : ''}`}
              >
                <Activity size={14} /> System Status
              </button>
            )}
          </nav>
        )}

        {/* User Status / Ingress Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {isAuthenticated ? (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.25rem 0.6rem 0.25rem 0.75rem',
              borderRadius: '10px',
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.07)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div
                  className={`icon-pod ${userRole === 'ROLE_ADMIN' ? 'icon-pod-red' : userRole === 'ROLE_OPERATOR' ? 'icon-pod-blue' : 'icon-pod-cyan'}`}
                  style={{ width: '28px', height: '28px', borderRadius: '8px' }}
                >
                  <User size={14} />
                </div>
                <div style={{ textAlign: 'left', fontSize: '0.8125rem', lineHeight: 1.2 }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.01em' }}>
                    {user?.fullName || 'Campus Citizen'}
                  </div>
                  <div style={{ marginTop: '0.15rem' }}>
                    <span
                      className={`badge ${userRole === 'ROLE_ADMIN' ? 'badge-critical' : userRole === 'ROLE_OPERATOR' ? 'badge-info' : 'badge-tech'}`}
                      style={{ fontSize: '0.625rem', padding: '0.1rem 0.45rem', lineHeight: 1.1 }}
                    >
                      {userRole === 'ROLE_ADMIN' ? 'ADMIN' : userRole === 'ROLE_OPERATOR' ? 'OPERATOR' : 'CITIZEN'}
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ width: '1px', height: '22px', backgroundColor: 'var(--border-color)', margin: '0 0.1rem' }} />
              <button
                onClick={logout}
                className="btn btn-secondary btn-sm"
                title="Sign Out"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.3rem 0.6rem',
                  fontSize: '0.75rem',
                  color: 'var(--accent-red)',
                  borderColor: 'var(--accent-red-border)',
                  backgroundColor: 'var(--accent-red-bg)'
                }}
              >
                <LogOut size={13} /> Sign Out
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                onClick={() => onOpenAuthModal('login')}
                className="btn btn-secondary btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <LogIn size={14} /> Sign In
              </button>
              <button
                onClick={() => onOpenAuthModal('admin')}
                className="btn btn-primary btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                Operations Portal
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
