import React, { useState, useEffect } from 'react';
import { staffApi, parseApiError } from '../api/client';
import { StaffUserResponse } from '../types';
import { useAuth } from '../context/AuthContext';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { StateBanner } from '../components/common/StateBanner';
import { CreateStaffModal } from '../components/admin/CreateStaffModal';
import {
  Users,
  UserPlus,
  RefreshCw,
  Cpu,
  Lock,
  Server,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  User,
  Power
} from 'lucide-react';

export const AdminStaffManagementView: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [staffList, setStaffList] = useState<StaffUserResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingStaffId, setUpdatingStaffId] = useState<string | number | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const fetchStaff = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await staffApi.getAllStaff();
      setStaffList(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStaffStatus = async (member: StaffUserResponse) => {
    if (updatingStaffId !== null) return;
    setActionError(null);
    setUpdatingStaffId(member.id);
    try {
      const updated = await staffApi.updateStaffStatus(member.id, !member.isActive);
      setStaffList((prev) =>
        prev.map((item) => (String(item.id) === String(member.id) ? updated : item))
      );
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setUpdatingStaffId(null);
    }
  };

  const isCurrentSessionUser = (member: StaffUserResponse): boolean => {
    if (!currentUser) return false;
    if (currentUser.id != null && String(member.id) === String(currentUser.id)) return true;
    return Boolean(currentUser.email && member.email && currentUser.email.toLowerCase() === member.email.toLowerCase());
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const formatStaffId = (id: string | number) => {
    const strId = String(id);
    if (strId.length > 12) {
      return `#${strId.slice(0, 8)}…`;
    }
    return `#${strId}`;
  };

  const getRoleBadge = (roles: any) => {
    const roleList = Array.isArray(roles) ? roles : (typeof roles === 'string' ? [roles] : []);
    if (roleList.includes('ROLE_ADMIN')) {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            fontSize: '0.7rem',
            fontWeight: 700,
            letterSpacing: '0.04em',
            fontFamily: 'var(--font-mono, monospace)',
            backgroundColor: 'rgba(251, 113, 133, 0.12)',
            color: '#FDA4AF',
            border: '1px solid rgba(251, 113, 133, 0.28)'
          }}
        >
          <ShieldAlert size={11} /> ADMINISTRATOR
        </span>
      );
    }
    if (roleList.includes('ROLE_OPERATOR')) {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.2rem 0.55rem',
            borderRadius: '6px',
            fontSize: '0.7rem',
            fontWeight: 700,
            letterSpacing: '0.04em',
            fontFamily: 'var(--font-mono, monospace)',
            backgroundColor: 'rgba(56, 189, 248, 0.12)',
            color: '#38BDF8',
            border: '1px solid rgba(56, 189, 248, 0.28)'
          }}
        >
          <Cpu size={11} /> OPERATOR
        </span>
      );
    }
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          padding: '0.2rem 0.55rem',
          borderRadius: '6px',
          fontSize: '0.7rem',
          fontWeight: 700,
          letterSpacing: '0.04em',
          fontFamily: 'var(--font-mono, monospace)',
          backgroundColor: 'rgba(148, 163, 184, 0.12)',
          color: '#94A3B8',
          border: '1px solid rgba(148, 163, 184, 0.28)'
        }}
      >
        <User size={11} /> USER
      </span>
    );
  };

  const adminCount = staffList.filter((s) => {
    const roles = Array.isArray(s.roles) ? s.roles : [s.roles];
    return roles.includes('ROLE_ADMIN');
  }).length;

  const operatorCount = staffList.filter((s) => {
    const roles = Array.isArray(s.roles) ? s.roles : [s.roles];
    return roles.includes('ROLE_OPERATOR');
  }).length;

  const activeCount = staffList.filter((s) => s.isActive).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {/* Scoped interactive table styling */}
      <style>{`
        .staff-table-row {
          transition: background-color 0.15s ease;
        }
        .staff-table-row:hover {
          background-color: var(--bg-surface-hover, rgba(255, 255, 255, 0.03));
        }
        .staff-table-row:focus-visible {
          outline: 2px solid var(--accent-cyan);
          outline-offset: -2px;
          background-color: var(--bg-surface-hover, rgba(255, 255, 255, 0.03));
        }
      `}</style>

      {/* Staff Management Header with Integrated System Telemetry */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem',
        paddingBottom: '0.25rem'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap' }}>
            <h1 className="ops-page-heading">
              Staff Management
            </h1>
            <span className="badge badge-success" style={{ fontSize: '0.6875rem', padding: '0.15rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="pulse-dot" style={{ width: '6px', height: '6px' }} />
              SYSTEM OPERATIONAL
            </span>
          </div>
          <p style={{
            fontSize: '0.8125rem',
            color: '#C4B5FD',
            margin: '0.25rem 0 0 0',
            fontWeight: 600,
            letterSpacing: '0.05em'
          }}>
            Provision operational staff accounts and manage system privileges.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Engineering Telemetry Indicators Strip */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            backgroundColor: 'rgba(56, 189, 248, 0.04)',
            border: '1px solid rgba(56, 189, 248, 0.16)',
            borderRadius: '8px',
            padding: '0.35rem 0.75rem',
            fontSize: '0.72rem',
            color: '#7DD3FC',
            fontWeight: 600,
            letterSpacing: '0.03em'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Cpu size={13} style={{ color: 'var(--accent-cyan)' }} /> ONLINE
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Lock size={13} style={{ color: 'var(--priority-medium-accent)' }} /> ACTIVE
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Server size={13} style={{ color: 'var(--accent-emerald)' }} /> READY
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={fetchStaff}
              disabled={isLoading}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
            >
              <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
              Refresh Roster
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn btn-primary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
            >
              <UserPlus size={14} />
              Provision Staff User
            </button>
          </div>
        </div>
      </div>

      {/* State Banner Error */}
      {error && (
        <StateBanner
          type="error"
          title="Staff Management Failure"
          message={error}
          actionLabel="Retry"
          onAction={fetchStaff}
        />
      )}

      {actionError && (
        <StateBanner
          type="error"
          title="Status Update Blocked"
          message={actionError}
        />
      )}

      {/* Staff Roster Table Card */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {/* Table Toolbar Header */}
        <div style={{
          padding: '0.75rem 1.25rem',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          backgroundColor: 'rgba(255, 255, 255, 0.015)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: '#E0F2FE', fontSize: '0.875rem' }}>
            <Users size={16} style={{ color: 'var(--accent-cyan)' }} />
            <span>Provisioned Operational Personnel</span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0.15rem 0.5rem',
                borderRadius: '6px',
                fontSize: '0.7rem',
                fontWeight: 700,
                letterSpacing: '0.04em',
                fontFamily: 'var(--font-mono, monospace)',
                backgroundColor: 'rgba(56, 189, 248, 0.1)',
                color: '#38BDF8',
                border: '1px solid rgba(56, 189, 248, 0.25)'
              }}
            >
              {staffList.length}
            </span>
          </div>

          {staffList.length > 0 && (
            <div style={{ fontSize: '0.75rem', color: '#C4B5FD', display: 'flex', alignItems: 'center', gap: '0.75rem', fontFamily: 'var(--font-mono, monospace)' }}>
              <span>
                <strong style={{ color: '#C4B5FD', fontWeight: 700 }}>{adminCount}</strong> {adminCount === 1 ? 'Admin' : 'Admins'}
              </span>
              <span>&bull;</span>
              <span>
                <strong style={{ color: '#C4B5FD', fontWeight: 700 }}>{operatorCount}</strong> {operatorCount === 1 ? 'Operator' : 'Operators'}
              </span>
              <span>&bull;</span>
              <span>
                <strong style={{ color: 'var(--accent-emerald)', fontWeight: 700 }}>{activeCount}</strong> <span style={{ color: 'var(--accent-emerald)' }}>Active</span>
              </span>
            </div>
          )}
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div style={{ padding: '2rem' }}>
            <LoadingSkeleton count={4} />
          </div>
        ) : staffList.length === 0 ? (
          /* Empty State */
          <div style={{
            padding: '3rem 1.5rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem'
          }}>
            <div className="icon-pod icon-pod-cyan" style={{ width: '44px', height: '44px', borderRadius: '10px' }}>
              <Users size={22} />
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
              No Operational Personnel Provisioned
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0, maxWidth: '420px', lineHeight: 1.5 }}>
              No staff accounts currently exist in the system roster. Use the "Provision Staff User" action above to create administrator or operator accounts.
            </p>
          </div>
        ) : (
          /* Intentional Horizontal Scroll Container */
          <div style={{
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            width: '100%'
          }}>
            <table style={{
              width: '100%',
              minWidth: '860px',
              borderCollapse: 'collapse',
              textAlign: 'left',
              fontSize: '0.84rem'
            }}>
              <thead>
                <tr>
                  <th className="ops-subtable-th" style={{ width: '120px' }}>
                    ID
                  </th>
                  <th className="ops-subtable-th" style={{ width: '170px' }}>
                    USERNAME
                  </th>
                  <th className="ops-subtable-th" style={{ width: '180px' }}>
                    FULL NAME
                  </th>
                  <th className="ops-subtable-th" style={{ minWidth: '200px' }}>
                    EMAIL
                  </th>
                  <th className="ops-subtable-th" style={{ width: '150px' }}>
                    ROLE
                  </th>
                  <th className="ops-subtable-th" style={{ width: '120px' }}>
                    STATUS
                  </th>
                  <th className="ops-subtable-th" style={{ width: '140px', textAlign: 'right' }}>
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((member) => (
                  <tr
                    key={member.id}
                    tabIndex={0}
                    className="staff-table-row"
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    {/* Identifier Column with Tooltip & Monospace Truncation */}
                    <td style={{ padding: '0.7rem 1rem', width: '120px' }}>
                      <span
                        title={`Full Identifier: ${member.id}`}
                        style={{
                          fontFamily: 'var(--font-mono, monospace)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: 'var(--accent-cyan)',
                          cursor: 'help'
                        }}
                      >
                        {formatStaffId(member.id)}
                      </span>
                    </td>

                    {/* Username Column with Overflow Ellipsis */}
                    <td style={{ padding: '0.7rem 1rem', width: '170px' }}>
                      <span
                        title={member.username}
                        style={{
                          display: 'block',
                          maxWidth: '170px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          fontWeight: 600,
                          color: 'var(--text-main)',
                          fontSize: '0.84rem'
                        }}
                      >
                        {member.username}
                      </span>
                    </td>

                    {/* Full Name Column with Overflow Ellipsis */}
                    <td style={{ padding: '0.7rem 1rem', width: '180px' }}>
                      <span
                        title={member.fullName}
                        style={{
                          display: 'block',
                          maxWidth: '180px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: 'var(--text-main)',
                          fontSize: '0.84rem'
                        }}
                      >
                        {member.fullName}
                      </span>
                    </td>

                    {/* Email Column with Overflow Ellipsis */}
                    <td style={{ padding: '0.7rem 1rem', minWidth: '200px' }}>
                      <span
                        title={member.email}
                        style={{
                          display: 'block',
                          maxWidth: '280px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: '#C4B5FD',
                          fontSize: '0.82rem'
                        }}
                      >
                        {member.email}
                      </span>
                    </td>

                    {/* Role Badge Column */}
                    <td style={{ padding: '0.7rem 1rem', width: '150px' }}>
                      {getRoleBadge(member.roles)}
                    </td>

                    {/* Status Badge Column */}
                    <td style={{ padding: '0.7rem 1rem', width: '120px' }}>
                      {member.isActive ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '6px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            fontFamily: 'var(--font-mono, monospace)',
                            backgroundColor: 'rgba(16, 185, 129, 0.12)',
                            color: '#6EE7B7',
                            border: '1px solid rgba(16, 185, 129, 0.28)'
                          }}
                        >
                          <CheckCircle2 size={11} /> ACTIVE
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '6px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            fontFamily: 'var(--font-mono, monospace)',
                            backgroundColor: 'rgba(148, 163, 184, 0.12)',
                            color: '#94A3B8',
                            border: '1px solid rgba(148, 163, 184, 0.28)'
                          }}
                        >
                          <XCircle size={11} /> INACTIVE
                        </span>
                      )}
                    </td>

                    {/* Activation Toggle Action Column */}
                    <td style={{ padding: '0.7rem 1rem', width: '140px', textAlign: 'right' }}>
                      {(() => {
                        const selfAccount = isCurrentSessionUser(member);
                        const busy = String(updatingStaffId) === String(member.id);
                        return (
                          <button
                            type="button"
                            disabled={busy || (selfAccount && member.isActive)}
                            onClick={() => handleToggleStaffStatus(member)}
                            title={
                              selfAccount && member.isActive
                                ? 'Cannot deactivate your currently active admin session'
                                : member.isActive
                                  ? 'Deactivate staff access'
                                  : 'Reactivate staff access'
                            }
                            className="btn btn-secondary btn-sm"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              fontSize: '0.72rem',
                              padding: '0.28rem 0.6rem',
                              color: member.isActive ? '#FCA5A5' : '#6EE7B7',
                              borderColor: member.isActive ? 'rgba(248, 113, 113, 0.35)' : 'rgba(16, 185, 129, 0.35)'
                            }}
                          >
                            <Power size={12} />
                            <span>{busy ? 'Saving...' : member.isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Provision Staff Modal */}
      {showCreateModal && (
        <CreateStaffModal
          onClose={() => setShowCreateModal(false)}
          onStaffCreated={() => {
            setShowCreateModal(false);
            fetchStaff();
          }}
        />
      )}
    </div>
  );
};

export default AdminStaffManagementView;
