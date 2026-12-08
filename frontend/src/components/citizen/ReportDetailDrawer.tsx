import React, { useState, useEffect, useRef } from 'react';
import { IncidentDetailResponse, StatusHistoryResponse, CommentItem, IncidentAttachment } from '../../types';
import {
  isLinkedReportTarget,
  resolveCitizenResolutionProof,
  resolveDrawerPriority,
  TrackableReportItem
} from '../../utils/citizenTracking';
import {
  X,
  MapPin,
  Tag,
  Users,
  Layers,
  Activity,
  CheckCircle2,
  Calendar,
  FileText,
  ShieldCheck,
  History,
  ArrowRight,
  Clock,
  AlertCircle,
  RefreshCw,
  Check,
  MessageSquare,
  Send,
  User,
  Shield,
  HelpCircle,
  Paperclip,
  UploadCloud,
  Download,
  Image,
  File,
  Eye
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { formatIncidentId } from '../../utils/formatters';
import { incidentApi, workflowApi, communicationApi, attachmentApi, parseApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

interface Props {
  incident?: TrackableReportItem | null;
  report?: TrackableReportItem | null;
  onClose: () => void;
}

export const ReportDetailDrawer: React.FC<Props> = ({ incident, report, onClose }) => {
  const target = incident || report;
  const isLinkedIncident = isLinkedReportTarget(target);
  const { user } = useAuth();

  const [detail, setDetail] = useState<IncidentDetailResponse | null>(null);
  const [statusHistory, setStatusHistory] = useState<StatusHistoryResponse[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState<boolean>(true);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Evidence & Attachments State
  const [attachments, setAttachments] = useState<IncidentAttachment[]>([]);
  const [isLoadingAttachments, setIsLoadingAttachments] = useState<boolean>(true);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileDescription, setFileDescription] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [previewBlobs, setPreviewBlobs] = useState<Record<string, string>>({});
  const [loadingPreviews, setLoadingPreviews] = useState<Record<string, boolean>>({});
  const [proofDownloading, setProofDownloading] = useState<boolean>(false);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofPreviewLoading, setProofPreviewLoading] = useState<boolean>(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Prevent background-page scrolling while drawer is open
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Listen for Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Fetch lifecycle status history and incident details
  const fetchLifecycleHistory = async () => {
    if (!target?.id || !isLinkedIncident) {
      setDetail(null);
      setStatusHistory([]);
      setHistoryError(null);
      setIsLoadingHistory(false);
      return;
    }
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const incidentDetail = await incidentApi.getIncidentById(target.id);
      setDetail(incidentDetail);
      if (incidentDetail?.statusHistory && incidentDetail.statusHistory.length > 0) {
        setStatusHistory(incidentDetail.statusHistory);
      } else {
        const historyList = await workflowApi.getIncidentStatusHistory(target.id);
        setStatusHistory(Array.isArray(historyList) ? historyList : []);
      }
    } catch (err: any) {
      try {
        const historyList = await workflowApi.getIncidentStatusHistory(target.id);
        setStatusHistory(Array.isArray(historyList) ? historyList : []);
      } catch (innerErr: any) {
        setHistoryError(parseApiError(innerErr || err));
      }
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // Fetch comments for communication thread
  const fetchComments = async () => {
    if (!target?.id || !isLinkedIncident) {
      setComments([]);
      setCommentError(null);
      setIsLoadingComments(false);
      return;
    }
    setIsLoadingComments(true);
    setCommentError(null);
    try {
      const result = await communicationApi.getComments(target.id);
      // Strictly filter internal comments just in case, ensuring defense-in-depth
      const safeComments = (Array.isArray(result) ? result : []).filter(c => !c.isInternal);
      setComments(safeComments);
    } catch (err: any) {
      setCommentError(parseApiError(err) || 'Failed to load comments');
    } finally {
      setIsLoadingComments(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = newMessage.trim();
    if (!content || !target?.id || !isLinkedIncident || isSending) return;

    setIsSending(true);
    setSendError(null);
    try {
      const created = await communicationApi.addComment(target.id, {
        content,
        messageType: 'GENERAL'
      });
      setNewMessage('');
      if (created && !created.isInternal) {
        setComments(prev => [...prev.filter(c => c.id !== created.id), created]);
      } else {
        await fetchComments();
      }
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (err: any) {
      setSendError(parseApiError(err) || 'Failed to send message');
    } finally {
      setIsSending(false);
    }
  };

  // Fetch attachments
  const fetchAttachments = async () => {
    if (!target?.id || !isLinkedIncident) {
      setAttachments([]);
      setAttachmentError(null);
      setIsLoadingAttachments(false);
      return;
    }
    setIsLoadingAttachments(true);
    setAttachmentError(null);
    try {
      const list = await attachmentApi.getAttachments(target.id);
      if (Array.isArray(list)) {
        setAttachments(list);
      }
    } catch (err: any) {
      // Endpoint GET /incidents/*/attachments may require staff authority in SecurityConfig;
      // Extract attachments from permitted communication stream and preserved uploads
      const fromComments = comments
        .filter(c => c.attachment)
        .map(c => c.attachment as IncidentAttachment);
      if (fromComments.length > 0) {
        setAttachments(prev => {
          const map = new Map<string, IncidentAttachment>();
          [...prev, ...fromComments].forEach(a => map.set(String(a.id), a));
          return Array.from(map.values());
        });
      }
      setAttachmentError(null);
    } finally {
      setIsLoadingAttachments(false);
    }
  };

  useEffect(() => {
    if (comments && comments.length > 0) {
      const fromComments = comments
        .filter(c => c.attachment)
        .map(c => c.attachment as IncidentAttachment);
      if (fromComments.length > 0) {
        setAttachments(prev => {
          const map = new Map<string, IncidentAttachment>();
          [...prev, ...fromComments].forEach(a => map.set(String(a.id), a));
          return Array.from(map.values());
        });
      }
    }
  }, [comments]);

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.txt'];

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    setUploadSuccess(null);
    if (!e.target.files || e.target.files.length === 0) {
      setSelectedFile(null);
      return;
    }
    const file = e.target.files[0];
    const dotIdx = file.name.lastIndexOf('.');
    const ext = dotIdx !== -1 ? file.name.substring(dotIdx).toLowerCase() : '';

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setUploadError(`File type '${ext || 'unknown'}' is not permitted. Allowed: JPG, PNG, WEBP, GIF, PDF, TXT.`);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setUploadError('File exceeds maximum allowed size of 10MB.');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const handleUpload = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedFile || !target?.id || !isLinkedIncident || isUploading) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const created = await attachmentApi.uploadAttachment(target.id, selectedFile, fileDescription.trim() || undefined);
      setUploadSuccess(`Evidence file '${selectedFile.name}' uploaded successfully.`);
      setSelectedFile(null);
      setFileDescription('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (created) {
        setAttachments(prev => [created, ...prev.filter(a => String(a.id) !== String(created.id))]);

        // Link attachment to the incident communication stream so it is persisted for the citizen and notifies staff
        try {
          const commentContent = fileDescription.trim()
            ? `Attached evidence: ${selectedFile.name} — ${fileDescription.trim()}`
            : `Attached evidence file: ${selectedFile.name}`;
          const comment = await communicationApi.addComment(target.id, {
            content: commentContent,
            messageType: 'GENERAL',
            attachmentId: created.id as any
          });
          if (comment) {
            setComments(prev => [...prev.filter(c => c.id !== comment.id), comment]);
          }
        } catch {
          // Non-blocking if comment posting fails
        }
      }
    } catch (err: any) {
      setUploadError(parseApiError(err) || 'Failed to upload attachment');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = async (att: IncidentAttachment) => {
    try {
      const blob = await attachmentApi.downloadAttachmentBlob(att.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.fileName || 'evidence-file';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      setAttachmentError(parseApiError(err) || 'Failed to download attachment');
    }
  };

  const handleTogglePreview = async (att: IncidentAttachment) => {
    const idKey = String(att.id);
    if (previewBlobs[idKey]) {
      // Toggle off
      URL.revokeObjectURL(previewBlobs[idKey]);
      setPreviewBlobs(prev => {
        const copy = { ...prev };
        delete copy[idKey];
        return copy;
      });
      return;
    }

    setLoadingPreviews(prev => ({ ...prev, [idKey]: true }));
    try {
      const blob = await attachmentApi.downloadAttachmentBlob(att.id);
      const url = URL.createObjectURL(blob);
      setPreviewBlobs(prev => ({ ...prev, [idKey]: url }));
    } catch (err) {
      setAttachmentError('Failed to load image preview');
    } finally {
      setLoadingPreviews(prev => ({ ...prev, [idKey]: false }));
    }
  };

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(previewBlobs).forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) {
        URL.revokeObjectURL(proofPreviewUrl);
      }
    };
  }, [proofPreviewUrl]);

  const formatBytes = (bytes?: number) => {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const isImageFile = (att: IncidentAttachment) => {
    const ext = (att.fileName || '').toLowerCase();
    const type = (att.fileType || att.contentType || '').toLowerCase();
    return (
      type.startsWith('image/') ||
      ext.endsWith('.jpg') ||
      ext.endsWith('.jpeg') ||
      ext.endsWith('.png') ||
      ext.endsWith('.webp') ||
      ext.endsWith('.gif')
    );
  };

  useEffect(() => {
    fetchLifecycleHistory();
    fetchComments();
    fetchAttachments();
  }, [target?.id, isLinkedIncident]);

  if (!target) return null;

  const drawerPriority = resolveDrawerPriority(detail, target);
  const score = drawerPriority.score;
  const level = drawerPriority.level;
  const isPriorityPending = drawerPriority.pending;

  const getLevelColor = (lvl: string | null) => {
    if (!lvl) {
      return { primary: '#94A3B8', bg: 'rgba(148, 163, 184, 0.12)', border: 'rgba(148, 163, 184, 0.3)', glow: 'rgba(148, 163, 184, 0.12)' };
    }
    switch (lvl) {
      case 'CRITICAL':
        return { primary: '#FB7185', bg: 'rgba(251, 113, 133, 0.12)', border: 'rgba(251, 113, 133, 0.35)', glow: 'rgba(251, 113, 133, 0.25)' };
      case 'HIGH':
        return { primary: '#FB923C', bg: 'rgba(251, 146, 60, 0.12)', border: 'rgba(251, 146, 60, 0.35)', glow: 'rgba(251, 146, 60, 0.25)' };
      case 'MEDIUM':
        return { primary: '#FBBF24', bg: 'rgba(251, 191, 36, 0.12)', border: 'rgba(251, 191, 36, 0.35)', glow: 'rgba(251, 191, 36, 0.25)' };
      case 'LOW':
      default:
        return { primary: '#60A5FA', bg: 'rgba(96, 165, 250, 0.12)', border: 'rgba(96, 165, 250, 0.35)', glow: 'rgba(96, 165, 250, 0.25)' };
    }
  };

  const levelColor = getLevelColor(isPriorityPending ? null : level);

  // SVG Circular Gauge calculation
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = score !== null ? Math.max(0, Math.min(100, score)) : 0;
  const strokeDashoffset = isPriorityPending || score === null
    ? circumference
    : circumference - (clampedScore / 100) * circumference;

  const effectiveStatus = isLinkedIncident
    ? (detail?.currentStatus || detail?.status || target.currentStatus || target.status || 'REPORTED').toUpperCase()
    : (target.currentStatus || target.status || 'SUBMITTED').toUpperCase();
  const currentStatus = effectiveStatus;

  const STAGES = [
    { key: 'REPORTED', label: 'Submitted', desc: 'Complaint registered' },
    { key: 'TRIAGED', label: 'Triaged', desc: 'Smart Routing evaluated' },
    { key: 'ASSIGNED', label: 'Assigned', desc: 'Technician dispatched' },
    { key: 'IN_PROGRESS', label: 'In Progress', desc: 'Field repair active' },
    { key: 'RESOLVED', label: 'Resolved', desc: 'Remediation completed' }
  ];

  const getStageIndex = (status: string): number => {
    switch (status) {
      case 'REPORTED':
      case 'NEW':
        return 0;
      case 'TRIAGED':
      case 'ACKNOWLEDGED':
        return 1;
      case 'ASSIGNED':
        return 2;
      case 'IN_PROGRESS':
        return 3;
      case 'RESOLVED':
        return 4;
      case 'CLOSED':
        return 5;
      default:
        return 0;
    }
  };

  const currentStageIndex = getStageIndex(effectiveStatus);

  const formatTimestamp = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString(undefined, {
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

  // Format date if available
  const formattedDate = target.createdAt ? formatTimestamp(target.createdAt) : null;

  const finalResolutionSummary = detail?.resolutionSummary || detail?.resolutionRecord?.resolutionSummary || target.resolutionNotes || (target as any).resolutionSummary;
  const finalRootCause = detail?.rootCause || detail?.resolutionRecord?.rootCause;
  const finalResolvedAt = detail?.resolvedAt || detail?.resolutionRecord?.resolvedAt || target.resolvedAt;
  const resolutionProof = resolveCitizenResolutionProof(detail, attachments);

  const handleDownloadProof = async () => {
    if (resolutionProof.kind !== 'attachment' || proofDownloading) return;
    setProofDownloading(true);
    setProofError(null);
    try {
      const blob = await attachmentApi.downloadAttachmentBlob(resolutionProof.attachmentId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = resolutionProof.attachment?.fileName || `resolution-proof-${resolutionProof.attachmentId.slice(0, 8)}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      setProofError(parseApiError(err) || 'Failed to download resolution proof');
    } finally {
      setProofDownloading(false);
    }
  };

  const handleToggleProofPreview = async () => {
    if (resolutionProof.kind !== 'attachment') return;
    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
      setProofPreviewUrl(null);
      return;
    }
    setProofPreviewLoading(true);
    setProofError(null);
    try {
      const blob = await attachmentApi.downloadAttachmentBlob(resolutionProof.attachmentId);
      if (blob.type && !blob.type.startsWith('image/')) {
        setProofError('Inline preview is available only for image proofs. Use Download Resolution Proof.');
        return;
      }
      setProofPreviewUrl(URL.createObjectURL(blob));
    } catch (err: any) {
      setProofError(parseApiError(err) || 'Failed to preview resolution proof');
    } finally {
      setProofPreviewLoading(false);
    }
  };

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
        aria-labelledby="drawer-title"
      >
        {/* Sticky Header with 2px accent top line */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '2px',
            background: 'linear-gradient(90deg, var(--accent-cyan), var(--accent-violet))',
            zIndex: 11
          }}
        />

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
            boxSizing: 'border-box',
            zIndex: 10
          }}
        >
          <div style={{ minWidth: 0, flex: 1, marginRight: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
              <span className="th-badge th-badge-cyan" style={{ fontSize: '0.6875rem' }}>
                {isLinkedIncident ? 'INCIDENT DOSSIER' : 'REPORT DOSSIER'}
              </span>
              <span className="ops-id-badge">
                {formatIncidentId(target)}
              </span>
            </div>
            <h3
              id="drawer-title"
              style={{
                fontSize: '1.125rem',
                fontWeight: 700,
                margin: 0,
                color: 'var(--text-main)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {target.title}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="modal-close-btn"
            title="Close Drawer (Esc)"
            aria-label="Close Incident Details Drawer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body Container */}
        <div
          style={{
            flex: '1 1 0%',
            height: 0,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            padding: '1.5rem',
            boxSizing: 'border-box'
          }}
        >
          {/* Inner Content Stack */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              paddingBottom: '2.5rem'
            }}
          >
            {/* Status & Priority Overview Strip */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.875rem 1rem',
                borderRadius: '10px',
                backgroundColor: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid var(--border-color)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Status:</span>
                <StatusBadge status={currentStatus} />
              </div>

              {formattedDate && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', color: 'var(--text-subtle)' }}>
                  <Calendar size={13} />
                  <span>{formattedDate}</span>
                </div>
              )}
            </div>

            {/* PRIORITY SCORECARD CARD */}
            <div
              className="card"
              style={{
                padding: '1.125rem',
                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                border: `1px solid ${levelColor.border}`,
                borderRadius: '12px',
                boxShadow: `0 4px 16px rgba(0,0,0,0.3), 0 0 16px ${levelColor.glow}`
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.875rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Activity size={15} style={{ color: levelColor.primary }} />
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                    PRIORITY EVALUATION
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '9999px',
                    backgroundColor: levelColor.bg,
                    border: `1px solid ${levelColor.border}`,
                    color: levelColor.primary
                  }}
                >
                  {isPriorityPending ? 'NOT PRIORITIZED' : level}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                {/* Circular Meter */}
                <div style={{ position: 'relative', width: '80px', height: '80px', flexShrink: 0 }}>
                  <svg viewBox="0 0 80 80" style={{ transform: 'rotate(-90deg)', width: '100%', height: '100%' }}>
                    <circle cx="40" cy="40" r={radius} fill="transparent" stroke="rgba(255, 255, 255, 0.08)" strokeWidth="6" />
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      fill="transparent"
                      stroke={levelColor.primary}
                      strokeWidth="6"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--text-main)', lineHeight: 1 }}>
                      {isPriorityPending || score === null ? '--' : score.toFixed(1)}
                    </span>
                    <span style={{ fontSize: '0.55rem', fontWeight: 700, color: levelColor.primary, marginTop: '0.15rem' }}>
                      {isPriorityPending ? 'PENDING' : level}
                    </span>
                  </div>
                </div>

                {/* Scorecard context */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {isPriorityPending ? 'Awaiting Incident Prioritization' : 'Smart Priority Routing'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem', lineHeight: 1.4 }}>
                    {isPriorityPending
                      ? 'This report has not been linked to an incident yet. Priority evaluation will populate once triaged.'
                      : 'Computed dynamically based on category urgency, estimated affected population, and university facility context.'}
                  </div>
                </div>
              </div>
            </div>

            {/* INCIDENT LIFECYCLE & AUDIT TIMELINE */}
            <div
              className="card"
              style={{
                padding: '1.125rem',
                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                boxShadow: '0 4px 16px rgba(0,0,0,0.25)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <History size={16} style={{ color: 'var(--accent-cyan)' }} />
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                    INCIDENT LIFECYCLE TIMELINE
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {statusHistory.length} transition{statusHistory.length === 1 ? '' : 's'}
                  </span>
                  <button
                    onClick={fetchLifecycleHistory}
                    disabled={isLoadingHistory}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.2rem 0.45rem', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    title="Refresh status timeline"
                  >
                    <RefreshCw size={11} className={isLoadingHistory ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>

              {/* 5-STAGE PROGRESSION STEPPER (shown when linked to an incident) */}
              {isLinkedIncident && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.875rem 0.5rem',
                  marginBottom: '1.25rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  overflowX: 'auto',
                  gap: '0.25rem'
                }}
              >
                {STAGES.map((stage, idx) => {
                  const isCompleted = currentStageIndex > idx || (currentStageIndex === 5 && idx <= 4);
                  const isCurrent = currentStageIndex === idx;

                  const stepColor = isCompleted
                    ? 'var(--accent-emerald)'
                    : isCurrent
                    ? 'var(--accent-cyan)'
                    : 'var(--text-subtle)';

                  return (
                    <React.Fragment key={stage.key}>
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '0.35rem',
                          minWidth: '58px',
                          textAlign: 'center'
                        }}
                      >
                        <div
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            backgroundColor: isCompleted
                              ? 'rgba(16, 185, 129, 0.15)'
                              : isCurrent
                              ? 'rgba(34, 211, 238, 0.18)'
                              : 'rgba(255, 255, 255, 0.05)',
                            border: `2px solid ${stepColor}`,
                            color: stepColor,
                            boxShadow: isCurrent ? '0 0 10px rgba(34, 211, 238, 0.4)' : undefined,
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {isCompleted ? (
                            <Check size={13} strokeWidth={3} />
                          ) : isCurrent ? (
                            <div
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                backgroundColor: 'var(--accent-cyan)',
                                boxShadow: '0 0 6px var(--accent-cyan)'
                              }}
                            />
                          ) : (
                            <span>{idx + 1}</span>
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: isCurrent ? 700 : 500,
                            color: isCurrent
                              ? 'var(--text-main)'
                              : isCompleted
                              ? 'var(--accent-emerald)'
                              : 'var(--text-subtle)',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {stage.label}
                        </span>
                      </div>

                      {idx < STAGES.length - 1 && (
                        <div
                          style={{
                            flex: 1,
                            height: '2px',
                            minWidth: '14px',
                            marginBottom: '1rem',
                            backgroundColor: isCompleted ? 'var(--accent-emerald)' : 'rgba(255, 255, 255, 0.08)',
                            transition: 'background-color 0.2s ease'
                          }}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
              )}

              {/* TIMELINE STATE HANDLING */}
              {!isLinkedIncident ? (
                <div
                  style={{
                    padding: '0.75rem 0.9rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(15, 23, 42, 0.55)',
                    border: '1px dashed rgba(255, 255, 255, 0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      Report Submitted — Awaiting Incident Triage
                    </span>
                    <StatusBadge status={effectiveStatus} />
                  </div>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                    This report has not been linked to an incident yet. Operational lifecycle milestones will appear once clustered or triaged into an incident.
                  </p>
                </div>
              ) : isLoadingHistory ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '0.5rem 0' }}>
                  <div className="animate-pulse" style={{ height: '38px', backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: '6px' }} />
                  <div className="animate-pulse" style={{ height: '38px', backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: '6px' }} />
                </div>
              ) : historyError ? (
                <div
                  style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    fontSize: '0.75rem',
                    color: '#FCA5A5'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <AlertCircle size={15} style={{ flexShrink: 0 }} />
                    <span>Failed to load transition events: {historyError}</span>
                  </div>
                  <button
                    onClick={fetchLifecycleHistory}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                  >
                    Retry
                  </button>
                </div>
              ) : (
                /* CHRONOLOGICAL EVENT STREAM */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {/* BASE MILESTONE: SUBMISSION */}
                  <div style={{ display: 'flex', gap: '0.75rem', position: 'relative' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--accent-cyan)',
                          marginTop: '6px',
                          flexShrink: 0,
                          boxShadow: '0 0 6px var(--accent-cyan)'
                        }}
                      />
                      {(statusHistory.length > 0 || effectiveStatus === 'RESOLVED' || effectiveStatus === 'CLOSED') && (
                        <div
                          style={{
                            width: '2px',
                            flexGrow: 1,
                            backgroundColor: 'rgba(255, 255, 255, 0.1)',
                            margin: '4px 0'
                          }}
                        />
                      )}
                    </div>

                    <div
                      style={{
                        flex: 1,
                        backgroundColor: 'rgba(15, 23, 42, 0.55)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '0.65rem 0.85rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)' }}>
                            Incident Registered
                          </span>
                          <StatusBadge status="REPORTED" />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          <Clock size={12} />
                          <span>{formatTimestamp(target.createdAt || detail?.createdAt)}</span>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        Complaint filed and evaluated by Smart Priority Routing Engine.
                      </p>
                      <div style={{ fontSize: '0.6875rem', color: 'var(--text-subtle)' }}>
                        Reporter: <strong style={{ color: 'var(--text-muted)' }}>{target.citizenName || detail?.citizenName || 'Verified Citizen'}</strong>
                      </div>
                    </div>
                  </div>

                  {/* SUBSEQUENT STATUS TRANSITIONS */}
                  {statusHistory.map((entry, index) => {
                    const actorName = entry.changedBy?.fullName || entry.changedBy?.email || 'System Automation';
                    const actorRole = entry.changedBy?.role;
                    const eventDate = formatTimestamp(entry.createdAt);
                    const isLast = index === statusHistory.length - 1;

                    return (
                      <div key={entry.id || index} style={{ display: 'flex', gap: '0.75rem', position: 'relative' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                          <div
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundColor: entry.newStatus === 'RESOLVED' ? 'var(--accent-emerald)' : 'var(--accent-violet)',
                              marginTop: '6px',
                              flexShrink: 0,
                              boxShadow: `0 0 6px ${entry.newStatus === 'RESOLVED' ? 'rgba(16, 185, 129, 0.5)' : 'rgba(139, 92, 246, 0.5)'}`
                            }}
                          />
                          {!isLast && (
                            <div
                              style={{
                                width: '2px',
                                flexGrow: 1,
                                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                margin: '4px 0'
                              }}
                            />
                          )}
                        </div>

                        <div
                          style={{
                            flex: 1,
                            backgroundColor: entry.newStatus === 'RESOLVED' ? 'rgba(16, 185, 129, 0.06)' : 'rgba(15, 23, 42, 0.55)',
                            border: `1px solid ${entry.newStatus === 'RESOLVED' ? 'rgba(16, 185, 129, 0.3)' : 'var(--border-color)'}`,
                            borderRadius: '8px',
                            padding: '0.65rem 0.85rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.35rem'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <StatusBadge status={entry.previousStatus} />
                              <ArrowRight size={11} style={{ color: 'var(--text-muted)' }} />
                              <StatusBadge status={entry.newStatus} />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              <Clock size={12} />
                              <span>{eventDate}</span>
                            </div>
                          </div>

                          {entry.reason && (
                            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-main)', lineHeight: 1.45 }}>
                              {entry.reason}
                            </p>
                          )}

                          <div style={{ fontSize: '0.6875rem', color: 'var(--text-subtle)' }}>
                            Updated by: <strong style={{ color: 'var(--text-muted)' }}>{actorName}</strong>
                            {actorRole && <span style={{ marginLeft: '0.35rem', color: 'var(--accent-cyan)' }}>({actorRole.replace('ROLE_', '')})</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* EMPTY TRANSITION NOTICE IF NONE YET */}
                  {statusHistory.length === 0 && effectiveStatus !== 'RESOLVED' && effectiveStatus !== 'CLOSED' && (
                    <div
                      style={{
                        padding: '0.65rem 0.85rem',
                        backgroundColor: 'rgba(255, 255, 255, 0.02)',
                        borderRadius: '6px',
                        border: '1px dashed rgba(255, 255, 255, 0.1)',
                        color: 'var(--text-muted)',
                        fontSize: '0.75rem',
                        fontStyle: 'italic',
                        textAlign: 'center'
                      }}
                    >
                      Incident is currently in initial evaluation. Further operational milestones will appear as staff triage and action this complaint.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* CLUSTERING & IMPACT METRICS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem' }}>
              {/* Affected People */}
              <div
                className="card"
                style={{
                  padding: '0.875rem',
                  backgroundColor: 'rgba(15, 23, 42, 0.65)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-subtle)', fontSize: '0.75rem' }}>
                  <Users size={14} style={{ color: 'var(--accent-cyan)' }} />
                  <span>Impact Scale</span>
                </div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.35rem' }}>
                  {target.totalAffectedPopulation ?? 1} People
                </div>
                <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                  Reported affected
                </div>
              </div>

              {/* Related Reports in Cluster */}
              <div
                className="card"
                style={{
                  padding: '0.875rem',
                  backgroundColor: 'rgba(15, 23, 42, 0.65)',
                  border: (target.reportCount && target.reportCount > 1)
                    ? '1px solid rgba(139, 92, 246, 0.3)'
                    : '1px solid var(--border-color)',
                  borderRadius: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-subtle)', fontSize: '0.75rem' }}>
                  <Layers size={14} style={{ color: 'var(--accent-violet)' }} />
                  <span>Cluster State</span>
                </div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.35rem' }}>
                  {target.reportCount ?? 1} {target.reportCount === 1 ? 'Report' : 'Reports'}
                </div>
                <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                  {!isLinkedIncident
                    ? 'Awaiting incident link'
                    : (target.reportCount && target.reportCount > 1)
                    ? 'Grouped correlation'
                    : 'Distinct incident'}
                </div>
              </div>
            </div>

            {/* Location & Category Card */}
            <div
              className="card"
              style={{
                padding: '1rem',
                backgroundColor: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px'
              }}
            >
              <div style={{ marginBottom: '0.6rem' }}>
                <span className="th-badge th-badge-periwinkle" style={{ fontSize: '0.6875rem' }}>
                  LOCATION &amp; CLASSIFICATION
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem' }}>
                  <Tag size={15} style={{ color: 'var(--accent-violet)', flexShrink: 0 }} />
                  <span style={{ color: 'var(--text-muted)' }}>Category:</span>
                  <span className="category-badge">
                    {target.categoryName || (typeof target.category === 'object' && target.category !== null ? (target.category as any).name : target.category) || 'General'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem' }}>
                  <MapPin size={15} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
                  <span style={{ color: 'var(--text-muted)' }}>Location:</span>
                  <span className="location-badge">
                    {target.locationName || 'Main Campus'}
                  </span>
                </div>
              </div>
            </div>

            {/* Description Card */}
            <div
              className="card"
              style={{
                padding: '1rem',
                backgroundColor: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-subtle)', letterSpacing: '0.06em', marginBottom: '0.5rem' }}>
                <FileText size={13} />
                <span>INCIDENT DESCRIPTION</span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.84375rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.6,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word'
                }}
              >
                {target.description}
              </p>
            </div>

            {/* Official Resolution Summary & Root Cause Card (if resolved or notes present) */}
            {isLinkedIncident && (finalResolutionSummary || effectiveStatus === 'RESOLVED' || effectiveStatus === 'CLOSED') && (
              <div
                className="card"
                style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  padding: '1.125rem',
                  borderRadius: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                  boxShadow: '0 4px 16px rgba(16, 185, 129, 0.1)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', color: 'var(--accent-emerald)', fontWeight: 700 }}>
                    <ShieldCheck size={16} />
                    <span>OFFICIAL RESOLUTION VERIFICATION</span>
                  </div>
                  {finalResolvedAt && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Calendar size={12} /> {formatTimestamp(finalResolvedAt)}
                    </span>
                  )}
                </div>

                {finalResolutionSummary && (
                  <div>
                    <div style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-subtle)', marginBottom: '0.25rem' }}>
                      RESOLUTION SUMMARY
                    </div>
                    <p style={{ margin: 0, fontSize: '0.84375rem', color: 'var(--text-main)', lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                      {finalResolutionSummary}
                    </p>
                  </div>
                )}

                {finalRootCause && (
                  <div style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(16, 185, 129, 0.2)' }}>
                    <div style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-subtle)', marginBottom: '0.25rem' }}>
                      ROOT CAUSE ANALYSIS
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      {finalRootCause}
                    </p>
                  </div>
                )}

                <div style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(16, 185, 129, 0.2)' }}>
                  <div style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-subtle)', marginBottom: '0.35rem' }}>
                    VERIFICATION PROOF
                  </div>
                  {resolutionProof.kind === 'attachment' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={handleDownloadProof}
                          disabled={proofDownloading}
                          className="btn btn-secondary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
                        >
                          <Download size={13} />
                          <span>{proofDownloading ? 'Downloading Proof...' : 'Download Resolution Proof'}</span>
                        </button>
                        {(!resolutionProof.attachment || isImageFile(resolutionProof.attachment)) && (
                          <button
                            type="button"
                            onClick={handleToggleProofPreview}
                            disabled={proofPreviewLoading}
                            className="btn btn-secondary btn-sm"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
                          >
                            <Eye size={13} />
                            <span>{proofPreviewLoading ? 'Loading Preview...' : (proofPreviewUrl ? 'Hide Proof' : 'Preview Proof')}</span>
                          </button>
                        )}
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {resolutionProof.label}
                        </span>
                      </div>
                      {proofPreviewUrl && (
                        <div style={{ marginTop: '0.25rem', borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(16, 185, 129, 0.25)', backgroundColor: 'rgba(15, 23, 42, 0.65)' }}>
                          <img
                            src={proofPreviewUrl}
                            alt="Verified incident resolution proof"
                            style={{ display: 'block', maxWidth: '100%', maxHeight: '220px', objectFit: 'contain', margin: '0 auto' }}
                          />
                        </div>
                      )}
                      {proofError && (
                        <span style={{ fontSize: '0.72rem', color: '#FCA5A5' }}>{proofError}</span>
                      )}
                    </div>
                  ) : resolutionProof.kind === 'external' ? (
                    <a
                      href={resolutionProof.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.78rem', color: 'var(--accent-cyan)', wordBreak: 'break-all' }}
                    >
                      View Verification Proof
                    </a>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      No resolution proof attachment was provided.
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Assigned Operator notice if available */}
            {(detail?.assignedOperatorName || detail?.assignedUser?.fullName || target.assignedOperatorName) && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.75rem',
                  color: 'var(--text-muted)',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.06)'
                }}
              >
                <CheckCircle2 size={14} style={{ color: 'var(--accent-emerald)' }} />
                <span>Assigned Operator: <strong style={{ color: 'var(--text-main)' }}>{detail?.assignedOperatorName || detail?.assignedUser?.fullName || target.assignedOperatorName}</strong></span>
              </div>
            )}

            {/* EVIDENCE & ATTACHMENTS SECTION */}
            <div
              className="card"
              style={{
                padding: '1.125rem',
                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.875rem'
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Paperclip size={16} style={{ color: 'var(--accent-cyan)' }} />
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                    EVIDENCE &amp; ATTACHMENTS
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {attachments.length} file{attachments.length === 1 ? '' : 's'}
                  </span>
                  <button
                    onClick={fetchAttachments}
                    disabled={isLoadingAttachments}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.2rem 0.45rem', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    title="Refresh evidence attachments"
                  >
                    <RefreshCw size={11} className={isLoadingAttachments ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>

              <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', lineHeight: 1.4 }}>
                Upload photos, logs, or documents supporting this complaint. Supported formats: JPG, PNG, WEBP, GIF, PDF, TXT (Max 10MB per file).
              </div>

              {!isLinkedIncident ? (
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    border: '1px dashed rgba(255, 255, 255, 0.1)',
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    textAlign: 'center'
                  }}
                >
                  Evidence uploads unlock once this report is linked to an incident.
                </div>
              ) : (
              <>
              {/* Upload Input & Selector Box */}
              <form
                onSubmit={handleUpload}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                  padding: '0.75rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  border: '1px dashed rgba(255, 255, 255, 0.12)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.txt,image/*,application/pdf,text/plain"
                    style={{ display: 'none' }}
                    id="evidence-file-input"
                  />
                  <label
                    htmlFor="evidence-file-input"
                    className="btn btn-secondary btn-sm"
                    style={{
                      cursor: isUploading ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.75rem',
                      padding: '0.35rem 0.75rem'
                    }}
                  >
                    <Paperclip size={13} />
                    <span>{selectedFile ? 'Change File' : 'Choose File...'}</span>
                  </label>

                  {selectedFile ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-main)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                        {selectedFile.name}
                      </span>
                      <span className="th-badge th-badge-cyan" style={{ fontSize: '0.625rem', padding: '0.05rem 0.35rem' }}>
                        {formatBytes(selectedFile.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        style={{ background: 'none', border: 'none', color: 'var(--text-subtle)', cursor: 'pointer', padding: '0.1rem', display: 'flex', alignItems: 'center' }}
                        title="Remove selection"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                      No file selected
                    </span>
                  )}
                </div>

                {selectedFile && (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="Evidence note or description (optional)..."
                      value={fileDescription}
                      onChange={(e) => setFileDescription(e.target.value)}
                      disabled={isUploading}
                      style={{
                        flex: 1,
                        minWidth: '160px',
                        backgroundColor: 'rgba(15, 23, 42, 0.85)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px',
                        padding: '0.35rem 0.6rem',
                        fontSize: '0.75rem',
                        color: 'var(--text-main)',
                        outline: 'none'
                      }}
                    />
                    <button
                      type="submit"
                      disabled={isUploading}
                      className="btn btn-primary"
                      style={{
                        padding: '0.35rem 0.75rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        opacity: isUploading ? 0.6 : 1,
                        cursor: isUploading ? 'not-allowed' : 'pointer'
                      }}
                    >
                      <UploadCloud size={13} className={isUploading ? 'animate-pulse' : ''} />
                      <span>{isUploading ? 'Uploading...' : 'Upload Evidence'}</span>
                    </button>
                  </div>
                )}

                {/* Upload Status Banners */}
                {uploadError && (
                  <div
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      color: '#FCA5A5',
                      fontSize: '0.72rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}
                  >
                    <AlertCircle size={13} style={{ flexShrink: 0 }} />
                    <span>{uploadError}</span>
                  </div>
                )}

                {uploadSuccess && (
                  <div
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(16, 185, 129, 0.1)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      color: '#6EE7B7',
                      fontSize: '0.72rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}
                  >
                    <CheckCircle2 size={13} style={{ flexShrink: 0 }} />
                    <span>{uploadSuccess}</span>
                  </div>
                )}
              </form>

              {/* Attachments List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {isLoadingAttachments ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div className="animate-pulse" style={{ height: '52px', backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: '8px' }} />
                    <div className="animate-pulse" style={{ height: '52px', backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: '8px' }} />
                  </div>
                ) : attachmentError ? (
                  <div
                    style={{
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid rgba(239, 68, 68, 0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      fontSize: '0.75rem',
                      color: '#FCA5A5'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <AlertCircle size={15} style={{ flexShrink: 0 }} />
                      <span>{attachmentError}</span>
                    </div>
                    <button
                      onClick={fetchAttachments}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                    >
                      Retry
                    </button>
                  </div>
                ) : attachments.length === 0 ? (
                  <div
                    style={{
                      padding: '1rem',
                      backgroundColor: 'rgba(255, 255, 255, 0.02)',
                      borderRadius: '8px',
                      border: '1px dashed rgba(255, 255, 255, 0.08)',
                      color: 'var(--text-muted)',
                      fontSize: '0.75rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <File size={20} style={{ color: 'var(--text-subtle)', opacity: 0.5 }} />
                    <div>No evidence files or photos uploaded for this incident yet.</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                      Use the file chooser above to attach supporting images or documents.
                    </div>
                  </div>
                ) : (
                  attachments.map((att) => {
                    const idKey = String(att.id);
                    const isImg = isImageFile(att);
                    const previewUrl = previewBlobs[idKey];
                    const isPreviewLoading = loadingPreviews[idKey];
                    const ext = att.fileName ? att.fileName.substring(att.fileName.lastIndexOf('.') + 1).toUpperCase() : 'FILE';

                    return (
                      <div
                        key={att.id}
                        style={{
                          backgroundColor: 'rgba(15, 23, 42, 0.6)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          padding: '0.65rem 0.85rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.5rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                            {isImg ? (
                              <Image size={18} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
                            ) : (
                              <FileText size={18} style={{ color: 'var(--accent-violet)', flexShrink: 0 }} />
                            )}
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.78125rem', fontWeight: 600, color: 'var(--text-main)', wordBreak: 'break-all' }}>
                                  {att.fileName}
                                </span>
                                <span className={`th-badge ${isImg ? 'th-badge-cyan' : 'th-badge-periwinkle'}`} style={{ fontSize: '0.58rem', padding: '0.05rem 0.3rem' }}>
                                  {ext}
                                </span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.6875rem', color: 'var(--text-subtle)', marginTop: '0.15rem', flexWrap: 'wrap' }}>
                                <span>{formatBytes(att.fileSize)}</span>
                                <span>•</span>
                                <span>{formatTimestamp(att.createdAt)}</span>
                                {att.uploader?.fullName && (
                                  <>
                                    <span>•</span>
                                    <span>By: <strong style={{ color: 'var(--text-muted)' }}>{att.uploader.fullName}</strong></span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                            {isImg && (
                              <button
                                onClick={() => handleTogglePreview(att)}
                                disabled={isPreviewLoading}
                                className="btn btn-secondary btn-sm"
                                style={{
                                  fontSize: '0.7rem',
                                  padding: '0.25rem 0.55rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  backgroundColor: previewUrl ? 'rgba(34, 211, 238, 0.15)' : undefined,
                                  borderColor: previewUrl ? 'rgba(34, 211, 238, 0.4)' : undefined,
                                  color: previewUrl ? 'var(--accent-cyan)' : undefined
                                }}
                                title="Toggle Image Preview"
                              >
                                <Eye size={12} className={isPreviewLoading ? 'animate-pulse' : ''} />
                                <span>{isPreviewLoading ? 'Loading...' : previewUrl ? 'Hide Preview' : 'Preview'}</span>
                              </button>
                            )}

                            <button
                              onClick={() => handleDownload(att)}
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.7rem', padding: '0.25rem 0.55rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                              title="Download Attachment"
                            >
                              <Download size={12} />
                              <span>Download</span>
                            </button>
                          </div>
                        </div>

                        {att.description && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', backgroundColor: 'rgba(255, 255, 255, 0.02)', padding: '0.3rem 0.5rem', borderRadius: '4px' }}>
                            {att.description}
                          </div>
                        )}

                        {/* Image Preview Box */}
                        {previewUrl && (
                          <div
                            style={{
                              marginTop: '0.25rem',
                              borderRadius: '6px',
                              overflow: 'hidden',
                              border: '1px solid rgba(34, 211, 238, 0.3)',
                              backgroundColor: 'rgba(0, 0, 0, 0.4)',
                              maxHeight: '240px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '0.5rem'
                            }}
                          >
                            <img
                              src={previewUrl}
                              alt={att.fileName}
                              style={{
                                maxWidth: '100%',
                                maxHeight: '220px',
                                objectFit: 'contain',
                                borderRadius: '4px'
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              </>
              )}
            </div>

            {/* INCIDENT COMMUNICATION THREAD */}
            <div
              className="card"
              style={{
                padding: '1.125rem',
                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.875rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <MessageSquare size={16} style={{ color: 'var(--accent-cyan)' }} />
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                    INCIDENT COMMUNICATION THREAD
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {comments.length} message{comments.length === 1 ? '' : 's'}
                  </span>
                  <button
                    onClick={fetchComments}
                    disabled={isLoadingComments}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.2rem 0.45rem', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    title="Refresh conversation messages"
                  >
                    <RefreshCw size={11} className={isLoadingComments ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>

              <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', lineHeight: 1.4 }}>
                Direct communication channel with DACE Campus Operations &amp; Facilities team. Messages are visible to the assigned technician and incident responders.
              </div>

              {!isLinkedIncident ? (
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    border: '1px dashed rgba(255, 255, 255, 0.1)',
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    textAlign: 'center'
                  }}
                >
                  Incident communication opens once this report is linked to an incident.
                </div>
              ) : (
              <>
              {/* MESSAGE STREAM */}
              <div
                id="drawer-message-stream"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  maxHeight: '340px',
                  overflowY: 'auto',
                  paddingRight: '0.25rem',
                  paddingTop: '0.25rem',
                  paddingBottom: '0.25rem'
                }}
              >
                {isLoadingComments ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div className="animate-pulse" style={{ height: '48px', width: '85%', alignSelf: 'flex-start', backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: '8px' }} />
                    <div className="animate-pulse" style={{ height: '48px', width: '80%', alignSelf: 'flex-end', backgroundColor: 'rgba(34, 211, 238, 0.05)', borderRadius: '8px' }} />
                  </div>
                ) : commentError ? (
                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid rgba(239, 68, 68, 0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      fontSize: '0.75rem',
                      color: '#FCA5A5'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <AlertCircle size={15} style={{ flexShrink: 0 }} />
                      <span>{commentError}</span>
                    </div>
                    <button
                      onClick={fetchComments}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                    >
                      Retry
                    </button>
                  </div>
                ) : comments.length === 0 ? (
                  <div
                    style={{
                      padding: '1.25rem 1rem',
                      backgroundColor: 'rgba(255, 255, 255, 0.02)',
                      borderRadius: '8px',
                      border: '1px dashed rgba(255, 255, 255, 0.1)',
                      color: 'var(--text-muted)',
                      fontSize: '0.75rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <MessageSquare size={20} style={{ color: 'var(--text-subtle)', opacity: 0.6 }} />
                    <div>No messages in this incident conversation yet.</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                      Send an inquiry or provide additional details to the response team below.
                    </div>
                  </div>
                ) : (
                  [...comments]
                    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                    .map((c) => {
                      const isCitizen = c.author?.role === 'ROLE_USER' ||
                                        c.author?.id === String(user?.id) ||
                                        c.author?.email === user?.email;
                      const isOwn = c.author?.id === String(user?.id) || c.author?.email === user?.email;
                      const authorName = c.author?.fullName || c.author?.email || 'User';
                      const authorRole = c.author?.role?.replace('ROLE_', '') || (isCitizen ? 'CITIZEN' : 'STAFF');

                      return (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignSelf: isOwn ? 'flex-end' : isCitizen ? 'flex-end' : 'flex-start',
                            maxWidth: '92%',
                            minWidth: '220px',
                            backgroundColor: isCitizen
                              ? 'rgba(34, 211, 238, 0.06)'
                              : 'rgba(139, 92, 246, 0.07)',
                            border: `1px solid ${isCitizen ? 'rgba(34, 211, 238, 0.28)' : 'rgba(139, 92, 246, 0.3)'}`,
                            borderRadius: '10px',
                            padding: '0.65rem 0.85rem',
                            gap: '0.35rem',
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)'
                          }}
                        >
                          {/* Sender identification header */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              {isCitizen ? (
                                <User size={12} style={{ color: 'var(--accent-cyan)' }} />
                              ) : (
                                <Shield size={12} style={{ color: 'var(--accent-violet)' }} />
                              )}
                              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)' }}>
                                {isOwn ? 'You' : authorName}
                              </span>
                              <span
                                className={`th-badge ${isCitizen ? 'th-badge-cyan' : 'th-badge-periwinkle'}`}
                                style={{ fontSize: '0.6rem', padding: '0.05rem 0.35rem' }}
                              >
                                {isOwn ? 'YOU (CITIZEN)' : authorRole}
                              </span>
                            </div>

                            <span style={{ fontSize: '0.6875rem', color: 'var(--text-subtle)' }}>
                              {formatTimestamp(c.createdAt)}
                            </span>
                          </div>

                          {/* Message type badge if special */}
                          {c.messageType && c.messageType !== 'GENERAL' && (
                            <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.1rem' }}>
                              <span
                                style={{
                                  fontSize: '0.625rem',
                                  fontWeight: 700,
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '4px',
                                  backgroundColor: c.messageType === 'CLARIFICATION_REQUEST'
                                    ? 'rgba(245, 158, 11, 0.15)'
                                    : c.messageType === 'CLARIFICATION_RESPONSE'
                                    ? 'rgba(34, 211, 238, 0.15)'
                                    : 'rgba(139, 92, 246, 0.15)',
                                  border: `1px solid ${c.messageType === 'CLARIFICATION_REQUEST'
                                    ? 'rgba(245, 158, 11, 0.35)'
                                    : c.messageType === 'CLARIFICATION_RESPONSE'
                                    ? 'rgba(34, 211, 238, 0.35)'
                                    : 'rgba(139, 92, 246, 0.35)'}`,
                                  color: c.messageType === 'CLARIFICATION_REQUEST'
                                    ? 'var(--accent-amber)'
                                    : c.messageType === 'CLARIFICATION_RESPONSE'
                                    ? 'var(--accent-cyan)'
                                    : 'var(--accent-violet)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem'
                                }}
                              >
                                {c.messageType === 'CLARIFICATION_REQUEST' && <HelpCircle size={10} />}
                                {c.messageType.replace('_', ' ')}
                              </span>
                            </div>
                          )}

                          {/* Message Body */}
                          <p
                            style={{
                              margin: 0,
                              fontSize: '0.8125rem',
                              color: 'var(--text-main)',
                              lineHeight: 1.5,
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word'
                            }}
                          >
                            {c.content}
                          </p>
                        </div>
                      );
                    })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* SEND ERROR BANNER IF ANY */}
              {sendError && (
                <div
                  style={{
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#FCA5A5',
                    fontSize: '0.72rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <AlertCircle size={13} style={{ flexShrink: 0 }} />
                  <span>{sendError}</span>
                </div>
              )}

              {/* MESSAGE COMPOSITION FORM */}
              <form
                onSubmit={handleSendMessage}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  paddingTop: '0.5rem',
                  borderTop: '1px solid var(--border-color)'
                }}
              >
                <div style={{ position: 'relative' }}>
                  <textarea
                    rows={2}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    disabled={isSending}
                    placeholder="Type a message or response for the response team... (Ctrl+Enter to send)"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: 'rgba(15, 23, 42, 0.9)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '0.65rem 0.75rem',
                      fontSize: '0.8125rem',
                      color: 'var(--text-main)',
                      outline: 'none',
                      resize: 'vertical',
                      fontFamily: 'inherit',
                      lineHeight: 1.45,
                      minHeight: '56px',
                      transition: 'border-color 0.2s ease'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = 'var(--accent-cyan)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'var(--border-color)';
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.6875rem', color: 'var(--text-subtle)' }}>
                    Press <kbd style={{ padding: '0.1rem 0.3rem', borderRadius: '3px', backgroundColor: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.1)', fontFamily: 'var(--font-mono)' }}>Ctrl</kbd> + <kbd style={{ padding: '0.1rem 0.3rem', borderRadius: '3px', backgroundColor: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.1)', fontFamily: 'var(--font-mono)' }}>Enter</kbd>
                  </span>

                  <button
                    type="submit"
                    disabled={!newMessage.trim() || isSending}
                    className="btn btn-primary"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.45rem 0.9rem',
                      fontSize: '0.78125rem',
                      fontWeight: 600,
                      opacity: (!newMessage.trim() || isSending) ? 0.5 : 1,
                      cursor: (!newMessage.trim() || isSending) ? 'not-allowed' : 'pointer'
                    }}
                  >
                    <Send size={13} className={isSending ? 'animate-pulse' : ''} />
                    <span>{isSending ? 'Sending...' : 'Send Message'}</span>
                  </button>
                </div>
              </form>
              </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportDetailDrawer;
