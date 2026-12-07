import React, { useState, useEffect } from 'react';
import { NotificationItem, NotificationType } from '../../types';
import { notificationApi, parseApiError } from '../../api/client';
import {
  X,
  Bell,
  CheckCheck,
  Check,
  Clock,
  AlertCircle,
  RefreshCw,
  Inbox,
  ArrowRight,
  Eye,
  Layers,
  Wrench,
  CheckCircle2,
  FileQuestion,
  MessageSquare
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNotificationRead?: () => void;
  onSelectIncident?: (incidentId: string | number) => void;
  portalLabel?: string;
}

export const CitizenNotificationDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  onNotificationRead,
  onSelectIncident,
  portalLabel = 'CITIZEN TELEMETRY'
}) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Prevent background scrolling while open
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const loadNotifications = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const items = await notificationApi.getNotifications(filter === 'UNREAD');
      setNotifications(Array.isArray(items) ? items : []);
    } catch (err: any) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadNotifications();
    }
  }, [isOpen, filter]);

  const handleMarkAsRead = async (id: string | number) => {
    setActionInProgress(String(id));
    try {
      await notificationApi.markAsRead(id);
      setNotifications(prev =>
        prev.map(n => String(n.id) === String(id) ? { ...n, isRead: true, read: true } : n)
      );
      if (onNotificationRead) {
        onNotificationRead();
      }
    } catch (err: any) {
      setError(parseApiError(err));
    } finally {
      setActionInProgress(null);
    }
  };

  const handleMarkAllAsRead = async () => {
    setActionInProgress('ALL');
    try {
      await notificationApi.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true, read: true })));
      if (onNotificationRead) {
        onNotificationRead();
      }
    } catch (err: any) {
      setError(parseApiError(err));
    } finally {
      setActionInProgress(null);
    }
  };

  if (!isOpen) return null;

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const formatTimestamp = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const getTypeBadge = (type: NotificationType) => {
    switch (type) {
      case 'REPORT_SUBMITTED':
        return { label: 'SUBMITTED', color: 'var(--accent-cyan)', bg: 'rgba(34, 211, 238, 0.1)', border: 'rgba(34, 211, 238, 0.3)', icon: <Layers size={12} /> };
      case 'INCIDENT_ACKNOWLEDGED':
        return { label: 'ACKNOWLEDGED', color: '#818CF8', bg: 'rgba(129, 140, 248, 0.1)', border: 'rgba(129, 140, 248, 0.3)', icon: <CheckCircle2 size={12} /> };
      case 'INCIDENT_ASSIGNED':
        return { label: 'ASSIGNED', color: 'var(--accent-purple)', bg: 'rgba(168, 85, 247, 0.1)', border: 'rgba(168, 85, 247, 0.3)', icon: <ArrowRight size={12} /> };
      case 'WORK_STARTED':
        return { label: 'IN PROGRESS', color: 'var(--accent-amber)', bg: 'rgba(245, 158, 11, 0.1)', border: 'rgba(245, 158, 11, 0.3)', icon: <Wrench size={12} /> };
      case 'CLARIFICATION_REQUESTED':
        return { label: 'ACTION NEEDED', color: 'var(--accent-rose)', bg: 'rgba(244, 63, 94, 0.1)', border: 'rgba(244, 63, 94, 0.3)', icon: <FileQuestion size={12} /> };
      case 'CLARIFICATION_RESPONDED':
        return { label: 'RESPONSE SENT', color: '#60A5FA', bg: 'rgba(96, 165, 250, 0.1)', border: 'rgba(96, 165, 250, 0.3)', icon: <MessageSquare size={12} /> };
      case 'INCIDENT_RESOLVED':
        return { label: 'RESOLVED', color: 'var(--accent-emerald)', bg: 'rgba(16, 185, 129, 0.1)', border: 'rgba(16, 185, 129, 0.3)', icon: <Check size={12} /> };
      case 'INCIDENT_CLOSED':
        return { label: 'CLOSED', color: 'var(--text-subtle)', bg: 'rgba(255, 255, 255, 0.05)', border: 'rgba(255, 255, 255, 0.1)', icon: <CheckCheck size={12} /> };
      default:
        return { label: 'NOTICE', color: 'var(--accent-cyan)', bg: 'rgba(34, 211, 238, 0.1)', border: 'rgba(34, 211, 238, 0.3)', icon: <Bell size={12} /> };
    }
  };

  const displayedNotifications = filter === 'UNREAD'
    ? notifications.filter(n => !n.isRead)
    : notifications;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 7, 18, 0.75)',
        backdropFilter: 'blur(8px)',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'flex-end',
        animation: 'fadeIn 0.2s ease',
        overflow: 'hidden'
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 'min(480px, 100vw)',
          backgroundColor: 'var(--bg-surface)',
          borderLeft: '1px solid rgba(34, 211, 238, 0.25)',
          height: '100%',
          maxHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '-8px 0 32px rgba(0, 0, 0, 0.65)',
          color: 'var(--text-main)',
          position: 'relative',
          overflow: 'hidden',
          boxSizing: 'border-box'
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-drawer-title"
      >
        {/* Top cyan gradient accent bar */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '2px',
            background: 'linear-gradient(90deg, var(--accent-cyan), var(--accent-purple))',
            zIndex: 11
          }}
        />

        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: 'rgba(16, 23, 38, 0.95)',
            backdropFilter: 'blur(12px)',
            flexShrink: 0,
            zIndex: 10
          }}
        >
          <div style={{ minWidth: 0, flex: 1, marginRight: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
              <span className="th-badge th-badge-cyan" style={{ fontSize: '0.6875rem' }}>
                {portalLabel}
              </span>
              {unreadCount > 0 && (
                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.5rem',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(34, 211, 238, 0.15)',
                    border: '1px solid rgba(34, 211, 238, 0.4)',
                    color: 'var(--accent-cyan)'
                  }}
                >
                  {unreadCount} UNREAD
                </span>
              )}
            </div>
            <h3
              id="notification-drawer-title"
              style={{
                fontSize: '1.15rem',
                fontWeight: 800,
                margin: 0,
                color: 'var(--text-main)',
                letterSpacing: '-0.01em',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              <Bell size={18} style={{ color: 'var(--accent-cyan)' }} />
              Notification Center
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              onClick={onClose}
              className="modal-close-btn"
              title="Close Notification Drawer (Esc)"
              aria-label="Close Notification Drawer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Subheader Controls: Filter Tabs & Mark All as Read */}
        <div
          style={{
            padding: '0.75rem 1.5rem',
            borderBottom: '1px solid var(--border-color)',
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <button
              onClick={() => setFilter('ALL')}
              className={`btn btn-sm ${filter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setFilter('UNREAD')}
              className={`btn btn-sm ${filter === 'UNREAD' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                disabled={actionInProgress === 'ALL'}
                className="btn btn-secondary btn-sm"
                style={{
                  fontSize: '0.72rem',
                  padding: '0.3rem 0.6rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
                title="Mark all notifications as read"
              >
                {actionInProgress === 'ALL' ? (
                  <RefreshCw size={12} className="animate-spin" />
                ) : (
                  <CheckCheck size={13} style={{ color: 'var(--accent-cyan)' }} />
                )}
                <span>Mark All Read</span>
              </button>
            )}
            <button
              onClick={loadNotifications}
              disabled={isLoading}
              className="btn btn-secondary btn-sm"
              style={{ padding: '0.3rem 0.45rem' }}
              title="Refresh notifications"
            >
              <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Scrollable Notification List */}
        <div
          style={{
            flex: '1 1 0%',
            height: 0,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            padding: '1.25rem 1.5rem',
            boxSizing: 'border-box'
          }}
        >
          {/* Error Banner */}
          {error && (
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                color: '#FCA5A5',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1rem',
                gap: '0.5rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
              <button
                onClick={loadNotifications}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className="animate-pulse"
                  style={{
                    height: '90px',
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.05)'
                  }}
                />
              ))}
            </div>
          ) : displayedNotifications.length === 0 ? (
            /* Empty State */
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem 1.5rem',
                textAlign: 'center',
                backgroundColor: 'rgba(15, 23, 42, 0.45)',
                borderRadius: '12px',
                border: '1px dashed rgba(255, 255, 255, 0.1)'
              }}
            >
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(34, 211, 238, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-cyan)',
                  marginBottom: '1rem'
                }}
              >
                <Inbox size={26} />
              </div>
              <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
                {filter === 'UNREAD' ? 'No Unread Notifications' : 'No Notifications Yet'}
              </h4>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', maxWidth: '280px', lineHeight: 1.5 }}>
                {filter === 'UNREAD'
                  ? 'All notifications have been reviewed. Switch to the All tab to review notification history.'
                  : 'You will receive operational alerts here as campus technicians triage, assign, and resolve your complaints.'}
              </p>
            </div>
          ) : (
            /* Notification Cards */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingBottom: '2rem' }}>
              {displayedNotifications.map(n => {
                const badge = getTypeBadge(n.type);
                const isUnread = !n.isRead;
                const formattedTime = formatTimestamp(n.createdAt);
                const displayId = n.incidentDisplayId || (n.incidentId ? `INC-${String(n.incidentId).substring(0, 4)}` : null);

                return (
                  <div
                    key={String(n.id)}
                    className="card"
                    style={{
                      padding: '1rem',
                      backgroundColor: isUnread ? 'rgba(34, 211, 238, 0.03)' : 'rgba(15, 23, 42, 0.65)',
                      border: isUnread ? '1px solid rgba(34, 211, 238, 0.35)' : '1px solid var(--border-color)',
                      borderRadius: '10px',
                      boxShadow: isUnread ? '0 2px 12px rgba(0, 210, 240, 0.1)' : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      position: 'relative',
                      transition: 'border-color 0.2s ease, background-color 0.2s ease'
                    }}
                  >
                    {/* Card Top: Type Badge, Incident Tag, Timestamp & Unread Dot */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '4px',
                            backgroundColor: badge.bg,
                            border: `1px solid ${badge.border}`,
                            color: badge.color,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}
                        >
                          {badge.icon}
                          {badge.label}
                        </span>

                        {displayId && (
                          <span className="ops-id-badge" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>
                            {displayId}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ fontSize: '0.6875rem', color: 'var(--text-subtle)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={11} /> {formattedTime}
                        </span>
                        {isUnread && (
                          <span
                            title="Unread notification"
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              backgroundColor: 'var(--accent-cyan)',
                              boxShadow: '0 0 6px var(--accent-cyan)',
                              display: 'inline-block'
                            }}
                          />
                        )}
                      </div>
                    </div>

                    {/* Notification Title */}
                    <h5
                      style={{
                        margin: 0,
                        fontSize: '0.84375rem',
                        fontWeight: 700,
                        color: isUnread ? 'var(--text-main)' : 'var(--text-muted)',
                        lineHeight: 1.3
                      }}
                    >
                      {n.title}
                    </h5>

                    {/* Notification Message */}
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.78125rem',
                        color: isUnread ? 'var(--text-main)' : 'var(--text-muted)',
                        lineHeight: 1.5,
                        wordBreak: 'break-word'
                      }}
                    >
                      {n.message}
                    </p>

                    {/* Card Actions: Mark as Read & View Incident */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '0.5rem',
                        marginTop: '0.25rem',
                        paddingTop: '0.5rem',
                        borderTop: '1px solid rgba(255, 255, 255, 0.05)'
                      }}
                    >
                      {isUnread && (
                        <button
                          onClick={() => handleMarkAsRead(n.id)}
                          disabled={actionInProgress === String(n.id)}
                          className="btn btn-secondary btn-sm"
                          style={{
                            fontSize: '0.7rem',
                            padding: '0.2rem 0.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                        >
                          {actionInProgress === String(n.id) ? (
                            <RefreshCw size={11} className="animate-spin" />
                          ) : (
                            <Check size={11} style={{ color: 'var(--accent-cyan)' }} />
                          )}
                          <span>Mark Read</span>
                        </button>
                      )}

                      {n.incidentId && onSelectIncident && (
                        <button
                          onClick={() => {
                            if (isUnread) handleMarkAsRead(n.id);
                            onSelectIncident(n.incidentId!);
                            onClose();
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{
                            fontSize: '0.7rem',
                            padding: '0.2rem 0.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                        >
                          <Eye size={11} />
                          <span>View Incident</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CitizenNotificationDrawer;
