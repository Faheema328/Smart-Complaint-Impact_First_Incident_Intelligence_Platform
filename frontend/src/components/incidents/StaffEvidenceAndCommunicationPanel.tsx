import React, { useState, useEffect, useRef } from 'react';
import { CommentItem, IncidentAttachment } from '../../types';
import { attachmentApi, communicationApi, parseApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  Paperclip,
  UploadCloud,
  Download,
  Eye,
  Image as ImageIcon,
  FileText,
  File as FileIcon,
  RefreshCw,
  MessageSquare,
  Send,
  Lock,
  HelpCircle,
  AlertCircle,
  CheckCircle2,
  X,
  Shield,
  User
} from 'lucide-react';

export interface StaffEvidenceAndCommunicationPanelProps {
  incidentId: string | number;
  refreshTrigger?: number;
}

export interface ResolutionProofAttachmentButtonProps {
  proofImageUrl?: string | null;
}

export const ResolutionProofBadge: React.FC<ResolutionProofAttachmentButtonProps> = ({ proofImageUrl }) => {
  const [downloading, setDownloading] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);

  if (!proofImageUrl) return null;

  const attachmentMatch = proofImageUrl.match(/\/attachments\/([^/]+)\/download$/i);

  const handleOpenAuthenticatedProof = async () => {
    if (!attachmentMatch || downloading) return;
    setDownloading(true);
    setProofError(null);
    try {
      const blob = await attachmentApi.downloadAttachmentBlob(attachmentMatch[1]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `resolution-proof-${attachmentMatch[1].slice(0, 8)}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      setProofError(parseApiError(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
      {attachmentMatch ? (
        <button
          type="button"
          onClick={handleOpenAuthenticatedProof}
          disabled={downloading}
          className="btn btn-secondary btn-sm"
          style={{ alignSelf: 'flex-start', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
        >
          <Download size={13} />
          <span>{downloading ? 'Downloading Proof...' : 'Download Uploaded Resolution Proof'}</span>
        </button>
      ) : (
        <a
          href={proofImageUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ fontSize: '0.78rem', color: 'var(--accent-cyan)', wordBreak: 'break-all' }}
        >
          {proofImageUrl}
        </a>
      )}
      {proofError && <span style={{ fontSize: '0.72rem', color: '#FCA5A5' }}>{proofError}</span>}
    </div>
  );
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.txt'];

const formatBytes = (bytes?: number) => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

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

const isImageAttachment = (att: IncidentAttachment) => {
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

export const StaffEvidenceAndCommunicationPanel: React.FC<StaffEvidenceAndCommunicationPanelProps> = ({
  incidentId,
  refreshTrigger = 0
}) => {
  const { user } = useAuth();

  // Evidence attachments state
  const [attachments, setAttachments] = useState<IncidentAttachment[]>([]);
  const [isLoadingAttachments, setIsLoadingAttachments] = useState(true);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileDescription, setFileDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [previewBlobs, setPreviewBlobs] = useState<Record<string, string>>({});
  const [loadingPreviews, setLoadingPreviews] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewBlobsRef = useRef<Record<string, string>>({});

  // Communication thread state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(true);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [messageMode, setMessageMode] = useState<'PUBLIC' | 'CLARIFICATION' | 'INTERNAL'>('PUBLIC');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    previewBlobsRef.current = previewBlobs;
  }, [previewBlobs]);

  useEffect(() => {
    return () => {
      Object.values(previewBlobsRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const fetchAttachments = async () => {
    if (!incidentId) return;
    setIsLoadingAttachments(true);
    setAttachmentError(null);
    try {
      const list = await attachmentApi.getAttachments(incidentId);
      setAttachments(Array.isArray(list) ? list : []);
    } catch (err: any) {
      setAttachmentError(parseApiError(err));
    } finally {
      setIsLoadingAttachments(false);
    }
  };

  const fetchComments = async () => {
    if (!incidentId) return;
    setIsLoadingComments(true);
    setCommentError(null);
    try {
      const result = await communicationApi.getComments(incidentId);
      setComments(Array.isArray(result) ? result : []);
    } catch (err: any) {
      setCommentError(parseApiError(err));
    } finally {
      setIsLoadingComments(false);
    }
  };

  useEffect(() => {
    Object.values(previewBlobsRef.current).forEach((url) => URL.revokeObjectURL(url));
    previewBlobsRef.current = {};
    setPreviewBlobs({});
    fetchAttachments();
    fetchComments();
  }, [incidentId, refreshTrigger]);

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

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !incidentId || isUploading) return;
    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const created = await attachmentApi.uploadAttachment(
        incidentId,
        selectedFile,
        fileDescription.trim() || undefined
      );
      setUploadSuccess(`Evidence '${selectedFile.name}' uploaded.`);
      setSelectedFile(null);
      setFileDescription('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (created) {
        setAttachments((prev) => [created, ...prev.filter((a) => String(a.id) !== String(created.id))]);
      } else {
        await fetchAttachments();
      }
    } catch (err: any) {
      setUploadError(parseApiError(err));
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
      setAttachmentError(parseApiError(err));
    }
  };

  const handleTogglePreview = async (att: IncidentAttachment) => {
    const idKey = String(att.id);
    if (previewBlobs[idKey]) {
      URL.revokeObjectURL(previewBlobs[idKey]);
      setPreviewBlobs((prev) => {
        const copy = { ...prev };
        delete copy[idKey];
        return copy;
      });
      return;
    }
    setLoadingPreviews((prev) => ({ ...prev, [idKey]: true }));
    try {
      const blob = await attachmentApi.downloadAttachmentBlob(att.id);
      const url = URL.createObjectURL(blob);
      setPreviewBlobs((prev) => ({ ...prev, [idKey]: url }));
    } catch (err: any) {
      setAttachmentError(parseApiError(err));
    } finally {
      setLoadingPreviews((prev) => ({ ...prev, [idKey]: false }));
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = newMessage.trim();
    if (!content || !incidentId || isSending) return;
    setIsSending(true);
    setSendError(null);
    try {
      const isInternal = messageMode === 'INTERNAL';
      const messageType = messageMode === 'CLARIFICATION' ? 'CLARIFICATION_REQUEST' : 'MESSAGE';
      const created = await communicationApi.addComment(incidentId, {
        content,
        isInternal,
        messageType
      });
      setNewMessage('');
      if (created) {
        setComments((prev) => [...prev.filter((c) => c.id !== created.id), created]);
      } else {
        await fetchComments();
      }
    } catch (err: any) {
      setSendError(parseApiError(err));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* EVIDENCE & ATTACHMENTS */}
      <div
        style={{
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-cyan)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            <Paperclip size={15} />
            <span>Evidence &amp; Proof Attachments</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              {attachments.length} file{attachments.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={fetchAttachments}
              disabled={isLoadingAttachments}
              className="btn btn-secondary btn-sm"
              style={{ padding: '0.2rem 0.45rem', fontSize: '0.7rem' }}
              title="Refresh evidence files"
            >
              <RefreshCw size={11} className={isLoadingAttachments ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Upload new staff/inspection evidence */}
        <form
          onSubmit={handleUpload}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            padding: '0.65rem',
            borderRadius: '6px',
            backgroundColor: 'var(--bg-surface)',
            border: '1px dashed var(--border-color)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.txt,image/*,application/pdf,text/plain"
              style={{ display: 'none' }}
              id={`staff-evidence-upload-${String(incidentId)}`}
            />
            <label
              htmlFor={`staff-evidence-upload-${String(incidentId)}`}
              className="btn btn-secondary btn-sm"
              style={{ cursor: isUploading ? 'not-allowed' : 'pointer', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
            >
              <Paperclip size={12} />
              <span>{selectedFile ? 'Change File' : 'Attach Proof / Evidence'}</span>
            </label>
            {selectedFile ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-main)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedFile.name}
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>({formatBytes(selectedFile.size)})</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.1rem' }}
                  aria-label="Clear file selection"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>JPG, PNG, WEBP, GIF, PDF, TXT (max 10MB)</span>
            )}
          </div>

          {selectedFile && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Inspection or proof note (optional)..."
                value={fileDescription}
                onChange={(e) => setFileDescription(e.target.value)}
                disabled={isUploading}
                className="form-control"
                style={{ flex: 1, minWidth: '160px', fontSize: '0.75rem', padding: '0.35rem 0.6rem' }}
              />
              <button
                type="submit"
                disabled={isUploading}
                className="btn btn-primary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
              >
                <UploadCloud size={13} />
                <span>{isUploading ? 'Uploading...' : 'Upload'}</span>
              </button>
            </div>
          )}

          {uploadError && (
            <div style={{ fontSize: '0.72rem', color: '#FCA5A5', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <AlertCircle size={13} /> <span>{uploadError}</span>
            </div>
          )}
          {uploadSuccess && (
            <div style={{ fontSize: '0.72rem', color: '#6EE7B7', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <CheckCircle2 size={13} /> <span>{uploadSuccess}</span>
            </div>
          )}
        </form>

        {/* Attachment items */}
        {isLoadingAttachments ? (
          <div className="animate-pulse" style={{ height: '48px', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: '6px' }} />
        ) : attachmentError ? (
          <div style={{ fontSize: '0.75rem', color: '#FCA5A5' }}>{attachmentError}</div>
        ) : attachments.length === 0 ? (
          <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', backgroundColor: 'var(--bg-surface)', borderRadius: '6px', border: '1px dashed var(--border-color)' }}>
            No evidence files attached to this incident yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {attachments.map((att) => {
              const idKey = String(att.id);
              const isImg = isImageAttachment(att);
              const previewUrl = previewBlobs[idKey];
              const isPreviewLoading = loadingPreviews[idKey];
              return (
                <div
                  key={att.id}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    padding: '0.6rem 0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
                      {isImg ? (
                        <ImageIcon size={16} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
                      ) : att.fileName?.toLowerCase().endsWith('.pdf') ? (
                        <FileText size={16} style={{ color: 'var(--accent-violet)', flexShrink: 0 }} />
                      ) : (
                        <FileIcon size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)', wordBreak: 'break-all' }}>{att.fileName}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {formatBytes(att.fileSize)} • {formatTimestamp(att.createdAt)}
                          {att.uploader?.fullName ? ` • By ${att.uploader.fullName}` : ''}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                      {isImg && (
                        <button
                          type="button"
                          onClick={() => handleTogglePreview(att)}
                          disabled={isPreviewLoading}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          <Eye size={12} />
                          <span>{isPreviewLoading ? 'Loading...' : previewUrl ? 'Hide' : 'Preview'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownload(att)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        <Download size={12} />
                        <span>Download</span>
                      </button>
                    </div>
                  </div>
                  {att.description && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{att.description}</div>
                  )}
                  {previewUrl && (
                    <div style={{ borderRadius: '6px', overflow: 'hidden', border: '1px solid rgba(34, 211, 238, 0.25)', backgroundColor: 'rgba(0,0,0,0.4)', textAlign: 'center', padding: '0.4rem' }}>
                      <img src={previewUrl} alt={att.fileName} style={{ maxWidth: '100%', maxHeight: '220px', objectFit: 'contain' }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CLARIFICATION & STAFF COMMUNICATION THREAD */}
      <div
        style={{
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-cyan)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            <MessageSquare size={15} />
            <span>Clarification &amp; Responder Thread</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              {comments.length} message{comments.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={fetchComments}
              disabled={isLoadingComments}
              className="btn btn-secondary btn-sm"
              style={{ padding: '0.2rem 0.45rem', fontSize: '0.7rem' }}
              title="Refresh messages"
            >
              <RefreshCw size={11} className={isLoadingComments ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '260px', overflowY: 'auto' }}>
          {isLoadingComments ? (
            <div className="animate-pulse" style={{ height: '48px', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: '6px' }} />
          ) : commentError ? (
            <div style={{ fontSize: '0.75rem', color: '#FCA5A5' }}>{commentError}</div>
          ) : comments.length === 0 ? (
            <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', backgroundColor: 'var(--bg-surface)', borderRadius: '6px', border: '1px dashed var(--border-color)' }}>
              No clarification requests or staff notes recorded yet.
            </div>
          ) : (
            [...comments]
              .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
              .map((c) => {
                const isOwn = c.author?.id === String(user?.id) || c.author?.email === user?.email;
                const roleLabel = c.author?.role?.replace('ROLE_', '') || 'USER';
                const isCitizenAuthor = c.author?.role === 'ROLE_USER';
                return (
                  <div
                    key={c.id}
                    style={{
                      backgroundColor: c.isInternal
                        ? 'rgba(168, 85, 247, 0.08)'
                        : isCitizenAuthor
                        ? 'rgba(34, 211, 238, 0.06)'
                        : 'var(--bg-surface)',
                      border: `1px solid ${c.isInternal ? 'rgba(168, 85, 247, 0.35)' : isCitizenAuthor ? 'rgba(34, 211, 238, 0.25)' : 'var(--border-color)'}`,
                      borderRadius: '6px',
                      padding: '0.6rem 0.75rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.3rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {isCitizenAuthor ? <User size={12} style={{ color: 'var(--accent-cyan)' }} /> : <Shield size={12} style={{ color: 'var(--accent-violet)' }} />}
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)' }}>
                          {isOwn ? `${c.author?.fullName || 'You'} (You)` : c.author?.fullName || c.author?.email || 'User'}
                        </span>
                        <span className="badge badge-tech" style={{ fontSize: '0.6rem', padding: '0.05rem 0.35rem' }}>
                          {roleLabel}
                        </span>
                        {c.isInternal && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.62rem', fontWeight: 700, color: '#C4B5FD', backgroundColor: 'rgba(168, 85, 247, 0.18)', border: '1px solid rgba(168, 85, 247, 0.35)', padding: '0.05rem 0.35rem', borderRadius: '4px' }}>
                            <Lock size={10} /> INTERNAL NOTE
                          </span>
                        )}
                        {!c.isInternal && c.messageType === 'CLARIFICATION_REQUEST' && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.62rem', fontWeight: 700, color: 'var(--accent-amber)', backgroundColor: 'rgba(245, 158, 11, 0.14)', border: '1px solid rgba(245, 158, 11, 0.3)', padding: '0.05rem 0.35rem', borderRadius: '4px' }}>
                            <HelpCircle size={10} /> CLARIFICATION REQUEST
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{formatTimestamp(c.createdAt)}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-main)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.45 }}>
                      {c.content}
                    </p>
                  </div>
                );
              })
          )}
        </div>

        <form onSubmit={handleSendMessage} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.55rem' }}>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <label htmlFor={`staff-msg-mode-${String(incidentId)}`} style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Visibility / Type:
            </label>
            <select
              id={`staff-msg-mode-${String(incidentId)}`}
              value={messageMode}
              onChange={(e) => setMessageMode(e.target.value as 'PUBLIC' | 'CLARIFICATION' | 'INTERNAL')}
              className="form-control"
              style={{ width: 'auto', fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
            >
              <option value="PUBLIC">Public Update (Visible to Citizen)</option>
              <option value="CLARIFICATION">Request Clarification (Notifies Citizen)</option>
              <option value="INTERNAL">Internal Staff Note (Hidden from Citizen)</option>
            </select>
          </div>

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
            placeholder={
              messageMode === 'INTERNAL'
                ? 'Write an internal staff-only note...'
                : messageMode === 'CLARIFICATION'
                ? 'Ask the reporting citizen for clarification...'
                : 'Post a public response update...'
            }
            className="form-control"
            style={{ width: '100%', fontSize: '0.8rem', resize: 'vertical' }}
          />

          {sendError && (
            <div style={{ fontSize: '0.72rem', color: '#FCA5A5', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <AlertCircle size={13} /> <span>{sendError}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              disabled={!newMessage.trim() || isSending}
              className="btn btn-primary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
            >
              <Send size={12} />
              <span>{isSending ? 'Sending...' : 'Send Message'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StaffEvidenceAndCommunicationPanel;
