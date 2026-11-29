import React, { useState, useEffect } from 'react';
import {
  Activity, RefreshCw, Layers, CheckCircle2,
  ChevronDown, Cpu, Info
} from 'lucide-react';
import { healthApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { HealthCheckResponse } from '../types';

interface HealthCheckPageProps {
  onNavigate?: (view: string) => void;
  onOpenAuthModal?: (mode?: 'login' | 'register' | 'admin') => void;
}

export const HealthCheckPage: React.FC<HealthCheckPageProps> = ({ onNavigate }) => {
  const { currentRole, isAuthenticated } = useAuth();
  const [healthData, setHealthData] = useState<HealthCheckResponse | null>(null);
  const [isOperational, setIsOperational] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);

  const isAdmin = isAuthenticated && currentRole === 'ROLE_ADMIN';
  const isOperator = isAuthenticated && currentRole === 'ROLE_OPERATOR';

  const checkHealth = async () => {
    setIsLoading(true);
    try {
      const res = await healthApi.getHealth();
      setHealthData(res);
      setIsOperational(res?.status === 'UP');
      setLastChecked(new Date().toLocaleTimeString());
    } catch {
      setHealthData(null);
      setIsOperational(false);
      setLastChecked(new Date().toLocaleTimeString());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  // ---------------------------------------------------------------------------
  // 2. SHARED OPERATIONAL STATUS VIEW (FOR ADMIN `ROLE_ADMIN` & OPERATOR `ROLE_OPERATOR`)
  // ---------------------------------------------------------------------------
  const renderSharedOperationalStatusView = () => {
    const intakeStatus = healthData?.details?.incidentProcessing || (isOperational ? 'OPERATIONAL' : 'DEGRADED');
    const queueStatus = healthData?.details?.queueDispatch || (isOperational ? 'ACTIVE' : 'STANDBY');
    const workspaceStatus = healthData?.details?.operationalWorkspace || (isOperational ? 'READY' : 'OFFLINE');

    // Technical diagnostics subsystem states
    const isBackendOnline = isOperational && (healthData?.status === 'UP');
    const prioritizationStatus = healthData?.details?.prioritizationEngine || (isBackendOnline ? 'INITIALIZED' : 'UNAVAILABLE');
    const heapQueueStatus = healthData?.details?.maxHeapDSA || (isBackendOnline ? 'READY' : 'UNAVAILABLE');
    const clusteringStatus = healthData?.details?.clusteringService || (isBackendOnline ? 'STANDBY' : 'UNAVAILABLE');
    const javaVersion = healthData?.details?.javaVersion || '21';

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%' }}>
        {/* Header Banner with Consistent Status Indicator Badge */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          paddingBottom: '0.25rem'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h1 className="ops-page-heading">
                Operational Health &amp; Dispatch Status
              </h1>
              <span
                className={`badge ${isOperational ? 'badge-success' : 'badge-critical'}`}
                style={{ fontSize: '0.6875rem', padding: '0.15rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <span className="pulse-dot" style={{ width: '6px', height: '6px', backgroundColor: isOperational ? 'var(--accent-emerald)' : 'var(--accent-red)' }} />
                {isOperational ? 'WORKFLOWS ACTIVE' : 'WORKFLOW DEGRADED'}
              </span>
            </div>
            <p style={{
              fontSize: '0.8125rem',
              color: '#C4B5FD',
              margin: '0.25rem 0 0 0',
              fontWeight: 600,
              letterSpacing: '0.05em'
            }}>
              INCIDENT TRIAGE, QUEUE ROUTING &amp; DISPATCH READINESS
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {lastChecked && (
              <span style={{ fontSize: '0.72rem', color: '#C4B5FD', fontWeight: 500 }}>
                Updated {lastChecked}
              </span>
            )}
            <button
              onClick={checkHealth}
              disabled={isLoading}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
            >
              <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
              Refresh Status
            </button>
          </div>
        </div>

        {/* 3 Operational Service Cards (Intake Pipeline, Priority Queue Engine, Operational Workspace) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
          {/* Card 1: Incident Intake Pipeline */}
          <div className="card metric-card card-accent-cyan" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div className="analytics-metric-badge analytics-metric-badge-cyan">
                <Layers size={13} /> INCIDENT INTAKE PIPELINE
              </div>
              <span className={`ops-badge ${intakeStatus === 'OPERATIONAL' ? 'ops-badge-reported' : 'ops-badge-duplicate'}`}>
                <span className={`ops-status-dot ${intakeStatus === 'OPERATIONAL' ? 'dot-reported' : 'dot-duplicate'}`} />
                {intakeStatus}
              </span>
            </div>
            <div style={{ fontSize: '1.375rem', fontWeight: 800, color: intakeStatus === 'OPERATIONAL' ? 'var(--accent-cyan)' : 'var(--accent-critical)', fontFamily: 'var(--font-mono)' }}>
              {intakeStatus}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#C4B5FD', marginTop: '0.35rem' }}>
              Citizen reports are accepted, fingerprint-checked, and queued for impact assessment.
            </div>
          </div>

          {/* Card 2: Priority Queue Engine */}
          <div className="card metric-card card-accent-purple" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div className="analytics-metric-badge analytics-metric-badge-violet">
                <Activity size={13} /> PRIORITY QUEUE ENGINE
              </div>
              <span className={`ops-badge ${queueStatus === 'ACTIVE' ? 'ops-badge-assigned' : 'ops-badge-duplicate'}`}>
                <span className={`ops-status-dot ${queueStatus === 'ACTIVE' ? 'dot-assigned' : 'dot-duplicate'}`} />
                {queueStatus}
              </span>
            </div>
            <div style={{ fontSize: '1.375rem', fontWeight: 800, color: queueStatus === 'ACTIVE' ? 'var(--accent-violet)' : 'var(--accent-critical)', fontFamily: 'var(--font-mono)' }}>
              {queueStatus}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#C4B5FD', marginTop: '0.35rem' }}>
              Algorithmic prioritization, ageing decay, and ranking heap dispatch are active.
            </div>
          </div>

          {/* Card 3: Operational Workspace */}
          <div className="card metric-card card-accent-blue" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div className="analytics-metric-badge analytics-metric-badge-cyan">
                <CheckCircle2 size={13} /> OPERATIONAL WORKSPACE
              </div>
              <span className={`ops-badge ${workspaceStatus === 'READY' ? 'ops-badge-reported' : 'ops-badge-duplicate'}`}>
                <span className={`ops-status-dot ${workspaceStatus === 'READY' ? 'dot-reported' : 'dot-duplicate'}`} />
                {workspaceStatus}
              </span>
            </div>
            <div style={{ fontSize: '1.375rem', fontWeight: 800, color: workspaceStatus === 'READY' ? 'var(--accent-blue)' : 'var(--accent-critical)', fontFamily: 'var(--font-mono)' }}>
              {workspaceStatus}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#C4B5FD', marginTop: '0.35rem' }}>
              Operator resolution actions, status updates, and audit trail records ready.
            </div>
          </div>
        </div>

        {/* Operational Telemetry Summary Strip with Rectangular Badges */}
        <div className="card" style={{
          padding: '1.25rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          backgroundColor: 'rgba(255, 255, 255, 0.02)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            <div>
              <span className="th-badge th-badge-sky" style={{ fontSize: '0.6875rem' }}>
                OPERATIONAL ENVIRONMENT
              </span>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#F0F9FF', marginTop: '0.35rem' }}>
                {healthData?.environment || 'Development'}
              </div>
            </div>
            <div style={{ width: '1px', height: '24px', backgroundColor: 'var(--border-color)' }} />
            <div>
              <span className="th-badge th-badge-cyan" style={{ fontSize: '0.6875rem' }}>
                ENGINE VERSION
              </span>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)', marginTop: '0.35rem' }}>
                v{healthData?.version || '2.0.0-SNAPSHOT'}
              </div>
            </div>
            <div style={{ width: '1px', height: '24px', backgroundColor: 'var(--border-color)' }} />
            <div>
              <span className="th-badge th-badge-emerald" style={{ fontSize: '0.6875rem' }}>
                TRIAGE AUTHORITY
              </span>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--accent-emerald)', marginTop: '0.35rem' }}>
                Impact-First DSA Active
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            {isAdmin && onNavigate && (
              <button
                onClick={() => onNavigate('admin-queue')}
                className="btn btn-primary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Layers size={13} />
                <span>Operations Command Center</span>
              </button>
            )}
            {isOperator && onNavigate && (
              <button
                onClick={() => onNavigate('operator-incidents')}
                className="btn btn-primary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Layers size={13} />
                <span>Open Operational Workspace</span>
              </button>
            )}
          </div>
        </div>

        {/* Technical Diagnostics Collapsible Section */}
        <div className="card" style={{ padding: '1.25rem 1.5rem', backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
          <button
            type="button"
            id="technical-diagnostics-toggle"
            aria-expanded={isDiagnosticsOpen}
            aria-controls="technical-diagnostics-panel"
            onClick={() => setIsDiagnosticsOpen(prev => !prev)}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              color: 'inherit',
              textAlign: 'left'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div className="icon-pod icon-pod-cyan" style={{ width: '30px', height: '30px', borderRadius: '6px' }}>
                <Cpu size={16} />
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 800, color: '#F0F9FF', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>Technical Diagnostics</span>
                  <span
                    className="th-badge th-badge-sky"
                    style={{ fontSize: '0.65rem' }}
                  >
                    {isDiagnosticsOpen ? 'COLLAPSE' : 'EXPAND (4 SUBSYSTEMS)'}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#C4B5FD', marginTop: '0.15rem', fontWeight: 500 }}>
                  Implementation details, runtime version, and subsystem status.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ChevronDown
                size={18}
                style={{
                  color: 'var(--text-muted)',
                  transform: isDiagnosticsOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease'
                }}
              />
            </div>
          </button>

          {isDiagnosticsOpen && (
            <div
              id="technical-diagnostics-panel"
              role="region"
              aria-labelledby="technical-diagnostics-toggle"
              style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.875rem' }}>
                {/* 1. Prioritization Engine initialization details */}
                <div style={{ padding: '0.875rem', borderRadius: '8px', backgroundColor: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)' }}>
                  <span className="th-badge th-badge-periwinkle" style={{ fontSize: '0.6875rem' }}>
                    PRIORITIZATION ENGINE
                  </span>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent-cyan)', marginTop: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                    {prioritizationStatus}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#C4B5FD', marginTop: '0.35rem', lineHeight: 1.4 }}>
                    Spring component initialized at startup; computes priority scores during incident ingestion.
                  </div>
                </div>

                {/* 2. Queue Data Structure / custom IncidentMaxHeap status */}
                <div style={{ padding: '0.875rem', borderRadius: '8px', backgroundColor: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)' }}>
                  <span className="th-badge th-badge-emerald" style={{ fontSize: '0.6875rem' }}>
                    QUEUE DATA STRUCTURE
                  </span>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent-emerald)', marginTop: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                    {heapQueueStatus}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#C4B5FD', marginTop: '0.35rem', lineHeight: 1.4 }}>
                    Custom array-backed IncidentMaxHeap with O(1) index map ready for immediate dispatch triage.
                  </div>
                </div>

                {/* 3. Clustering service status */}
                <div style={{ padding: '0.875rem', borderRadius: '8px', backgroundColor: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)' }}>
                  <span className="th-badge th-badge-amber" style={{ fontSize: '0.6875rem' }}>
                    CLUSTERING SERVICE
                  </span>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent-amber)', marginTop: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                    {clusteringStatus}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#C4B5FD', marginTop: '0.35rem', lineHeight: 1.4 }}>
                    Idle — available when needed. Spatial clustering capability is initialized and standing by for report intake and on-demand radar analysis.
                  </div>
                </div>

                {/* 4. Java runtime version */}
                <div style={{ padding: '0.875rem', borderRadius: '8px', backgroundColor: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)' }}>
                  <span className="th-badge th-badge-violet" style={{ fontSize: '0.6875rem' }}>
                    JAVA RUNTIME VERSION
                  </span>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#C4B5FD', marginTop: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                    Java {javaVersion}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#C4B5FD', marginTop: '0.35rem', lineHeight: 1.4 }}>
                    OpenJDK 64-Bit Server VM verified runtime environment.
                  </div>
                </div>
              </div>

              {/* Status Semantics Note */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--border-color)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.72rem', color: '#C4B5FD' }}>
                  <Info size={13} style={{ flexShrink: 0, color: 'var(--accent-cyan)' }} />
                  <span>
                    <strong style={{ color: '#7DD3FC' }}>Status Semantics:</strong> OPERATIONAL (intake online) • ACTIVE (prioritization active) • READY (heap dispatch ready) • INITIALIZED (setup completed) • STANDBY (idle ready).
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!isAdmin && !isOperator) {
    return (
      <div className="card" style={{ padding: '2.5rem 2rem', textAlign: 'center', maxWidth: '480px', margin: '3rem auto' }}>
        <h3 style={{ color: 'var(--accent-red)', margin: '0 0 0.5rem 0' }}>Access Restricted</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: '0 0 1.5rem 0', lineHeight: 1.5 }}>
          System telemetry and status diagnostics are restricted to authenticated Operations and Administrative personnel.
        </p>
        <button
          onClick={() => onNavigate && onNavigate('home')}
          className="btn btn-secondary btn-sm"
        >
          Return to Portal
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {renderSharedOperationalStatusView()}
    </div>
  );
};

export default HealthCheckPage;
