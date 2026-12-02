import React, { useEffect } from 'react';
import { ArrowRight, Lock, Users, Activity, Sparkles } from 'lucide-react';
import { healthApi } from '../api/client';

interface LandingViewProps {
  onOpenAuthModal?: (mode?: 'login' | 'register' | 'admin') => void;
  onNavigateToHealth?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onOpenAuthModal
}) => {
  // Silently pre-warm backend on landing so cold-started free instances wake before user submits login
  useEffect(() => {
    healthApi.getHealth().catch(() => {});
  }, []);

  return (
    <div className="landing-atmosphere-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem', width: '100%', paddingBottom: '3rem' }}>
      {/* Hero Section */}
      <section
        className="hero-section"
        style={{
          textAlign: 'center',
          padding: '2.5rem 1.5rem 0.5rem 1.5rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.25rem'
        }}
      >
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.375rem 0.875rem',
          borderRadius: '9999px',
          backgroundColor: 'rgba(56, 189, 248, 0.1)',
          border: '1px solid rgba(56, 189, 248, 0.2)',
          color: 'var(--accent-cyan)',
          fontSize: '0.8125rem',
          fontWeight: 600
        }}>
          <Sparkles size={14} /> INTELLIGENT COMPLAINT PRIORITIZATION
        </div>

        <h1 style={{
          fontSize: 'clamp(1.85rem, 5vw, 2.75rem)',
          fontWeight: 800,
          margin: 0,
          color: 'var(--text-main)',
          lineHeight: 1.15,
          maxWidth: '850px',
          letterSpacing: '-0.02em'
        }}>
          Smart Complaint —{' '}
          <span className="hero-accent-impact">Impact-First</span>{' '}
          <span className="hero-accent-intelligence">Incident Intelligence</span>
        </h1>

        <p style={{
          fontSize: '1.125rem',
          color: 'var(--text-muted)',
          margin: 0,
          maxWidth: '720px',
          lineHeight: 1.6
        }}>
          Campus incident intelligence and priority routing platform for{' '}
          <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>
            Dhaanish Chennai College of Engineering (DACE)
          </span>. Report campus issues, understand their priority, and resolve them faster.
        </p>
      </section>

      {/* Two Portal Ingress Cards: 1. Citizen Portal, 2. Operations & Admin Command */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '1.75rem' }}>
        {/* Citizen Portal Ingress Card */}
        <div className="card feature-card feature-card-cyan portal-ingress-card portal-card-citizen" style={{
          padding: '2.25rem 2rem 2rem 2rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}>
          <div>
            <div className="portal-card-icon-pod portal-icon-cyan">
              <Users size={24} />
            </div>

            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, margin: '0 0 0.6rem 0', color: 'var(--text-main)', letterSpacing: '-0.015em' }}>
              Citizen Incident Portal
            </h2>

            <p style={{ fontSize: '0.9375rem', color: 'var(--text-muted)', margin: '0 0 1.5rem 0', lineHeight: 1.55 }}>
              Report campus incidents, track live investigation status, and receive real-time resolution updates.
            </p>

            <ul style={{ paddingLeft: '1.25rem', margin: '0 0 2rem 0', color: 'var(--text-muted)', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <li>Instant location &amp; category reporting</li>
              <li>Track report lifecycle &amp; assignment</li>
              <li>Multi-citizen report aggregation</li>
            </ul>
          </div>

          <div className="portal-card-action-bar" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '1.25rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
            <button
              onClick={() => onOpenAuthModal && onOpenAuthModal('login')}
              className="btn btn-primary landing-signin-btn"
              style={{ flex: '1 1 140px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              Sign In <ArrowRight size={16} />
            </button>
            <button
              onClick={() => onOpenAuthModal && onOpenAuthModal('register')}
              className="btn btn-secondary"
              style={{ flex: '1 1 140px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Operations Portal Ingress Card */}
        <div className="card feature-card feature-card-violet portal-ingress-card portal-card-operations" style={{
          padding: '2.25rem 2rem 2rem 2rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}>
          <div>
            <div className="portal-card-icon-pod portal-icon-violet">
              <Activity size={24} />
            </div>

            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, margin: '0 0 0.6rem 0', color: 'var(--text-main)', letterSpacing: '-0.015em' }}>
              Operations &amp; Admin Command
            </h2>

            <p style={{ fontSize: '0.9375rem', color: 'var(--text-muted)', margin: '0 0 1.5rem 0', lineHeight: 1.55 }}>
              Access the prioritized incident queue, operational analytics, and staff assignment drawer.
            </p>

            <ul style={{ paddingLeft: '1.25rem', margin: '0 0 2rem 0', color: 'var(--text-muted)', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <li>Automated Priority Queue &amp; Instant Escalation</li>
              <li>Operator workload &amp; SLA resolution analytics</li>
              <li>Staff management &amp; role provisioning</li>
            </ul>
          </div>

          <div className="portal-card-action-bar" style={{ paddingTop: '1.25rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
            <button
              onClick={() => onOpenAuthModal && onOpenAuthModal('admin')}
              className="btn btn-secondary portal-btn-operations"
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', borderColor: 'var(--accent-violet-border)', color: 'var(--text-main)' }}
            >
              Operations Sign In <Lock size={16} style={{ color: 'var(--accent-violet)' }} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingView;
