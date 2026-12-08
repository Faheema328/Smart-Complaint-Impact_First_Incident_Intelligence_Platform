import type {
  CitizenTrackedReport,
  IncidentAttachment,
  IncidentDetailResponse,
  IncidentSummaryResponse,
  PriorityLevel
} from '../types';

const ACTIVE_INCIDENT_STATUSES = new Set([
  'REPORTED',
  'TRIAGED',
  'ASSIGNED',
  'IN_PROGRESS',
  'INVESTIGATING'
]);

const RESOLVED_INCIDENT_STATUSES = new Set(['RESOLVED', 'CLOSED']);

export type TrackableReportItem = CitizenTrackedReport | IncidentSummaryResponse;

export function normalizePriorityLevel(rawLevel: unknown): PriorityLevel | null {
  if (typeof rawLevel !== 'string') return null;
  const upper = rawLevel.trim().toUpperCase();
  if (upper === 'CRITICAL' || upper === 'HIGH' || upper === 'MEDIUM' || upper === 'LOW') {
    return upper;
  }
  return null;
}

export function isLinkedReportTarget(item?: TrackableReportItem | null): boolean {
  if (!item) return false;
  if ('hasLinkedIncident' in item && item.hasLinkedIncident === false) {
    return false;
  }
  if ('incidentId' in item && item.incidentId === null) {
    return false;
  }
  return true;
}

/**
 * Normalizes a backend ReportResponse into CitizenTrackedReport so linked reports reflect
 * real incident status/priority while unlinked reports stay explicitly pending without
 * misleading placeholder values such as LINKED or LOW (0.0).
 */
export function normalizeCitizenReport(raw: any): CitizenTrackedReport {
  const incidentId = raw?.incidentId ?? null;
  const hasLinkedIncident =
    incidentId !== null && incidentId !== undefined && String(incidentId).trim().length > 0;
  const rawReportStatus =
    typeof raw?.status === 'string' && raw.status.trim().length > 0
      ? raw.status.trim().toUpperCase()
      : 'SUBMITTED';

  if (!hasLinkedIncident) {
    const unlinkedStatus = rawReportStatus === 'DISMISSED' ? 'DISMISSED' : 'SUBMITTED';
    return {
      id: raw?.id,
      reportId: String(raw?.id ?? ''),
      incidentId: null,
      hasLinkedIncident: false,
      reportStatus: rawReportStatus,
      displayId: undefined,
      title: raw?.title ?? '',
      description: raw?.description ?? '',
      categoryName: raw?.category?.name ?? raw?.categoryName ?? 'N/A',
      locationName: raw?.location?.name ?? raw?.locationName ?? 'N/A',
      currentStatus: unlinkedStatus,
      status: unlinkedStatus,
      priorityScore: null,
      currentPriorityScore: null,
      priorityLevel: null,
      totalAffectedPopulation: raw?.estimatedAffectedPeople ?? raw?.totalAffectedPopulation ?? 0,
      reportCount: 1,
      createdAt: raw?.createdAt,
      updatedAt: raw?.updatedAt,
      resolutionNotes: raw?.resolutionNotes ?? undefined
    };
  }

  const rawIncidentStatus =
    typeof raw?.incidentStatus === 'string' && raw.incidentStatus.trim().length > 0
      ? raw.incidentStatus.trim().toUpperCase()
      : null;
  const fallbackStatus =
    typeof raw?.currentStatus === 'string' && raw.currentStatus.trim().length > 0
      ? raw.currentStatus.trim().toUpperCase()
      : 'REPORTED';
  const effectiveStatus =
    rawIncidentStatus ?? (rawReportStatus !== 'LINKED' ? rawReportStatus : fallbackStatus);

  const rawScore = raw?.priorityScore ?? raw?.currentPriorityScore ?? null;
  const parsedScore =
    typeof rawScore === 'number' && !Number.isNaN(rawScore) ? rawScore : null;
  const parsedLevel = normalizePriorityLevel(raw?.priorityLevel);

  return {
    id: incidentId,
    reportId: String(raw?.id ?? incidentId),
    incidentId: String(incidentId),
    hasLinkedIncident: true,
    reportStatus: rawReportStatus,
    displayId: raw?.incidentDisplayId ?? raw?.displayId,
    title: raw?.title ?? '',
    description: raw?.description ?? '',
    categoryName: raw?.category?.name ?? raw?.categoryName ?? 'N/A',
    locationName: raw?.location?.name ?? raw?.locationName ?? 'N/A',
    currentStatus: effectiveStatus,
    status: effectiveStatus,
    priorityScore: parsedScore,
    currentPriorityScore: parsedScore,
    priorityLevel: parsedLevel,
    totalAffectedPopulation: raw?.estimatedAffectedPeople ?? raw?.totalAffectedPopulation ?? 0,
    reportCount: 1,
    createdAt: raw?.createdAt,
    updatedAt: raw?.updatedAt,
    resolutionNotes: raw?.resolutionNotes ?? undefined
  };
}

export interface CitizenMetricsSummary {
  total: number;
  investigating: number;
  resolved: number;
}

export function calculateCitizenMetrics(
  incidents: TrackableReportItem[] = []
): CitizenMetricsSummary {
  const safeList = Array.isArray(incidents) ? incidents : [];
  let investigating = 0;
  let resolved = 0;

  for (const item of safeList) {
    if (!isLinkedReportTarget(item)) {
      continue;
    }
    const status = String(item.currentStatus || item.status || '')
      .trim()
      .toUpperCase();
    if (ACTIVE_INCIDENT_STATUSES.has(status)) {
      investigating++;
    } else if (RESOLVED_INCIDENT_STATUSES.has(status)) {
      resolved++;
    }
  }

  return {
    total: safeList.length,
    investigating,
    resolved
  };
}

export interface ResolvedDrawerPriority {
  pending: boolean;
  score: number | null;
  level: PriorityLevel | null;
}

export function resolveDrawerPriority(
  detail?: IncidentDetailResponse | null,
  target?: TrackableReportItem | null
): ResolvedDrawerPriority {
  if (!isLinkedReportTarget(target)) {
    return { pending: true, score: null, level: null };
  }

  const rawScore =
    detail?.currentPriority?.finalScore ??
    detail?.currentPriorityScore ??
    detail?.priorityScore ??
    target?.currentPriorityScore ??
    target?.priorityScore ??
    null;
  const score =
    typeof rawScore === 'number' && !Number.isNaN(rawScore) ? rawScore : null;

  const level = normalizePriorityLevel(
    detail?.currentPriority?.priorityLevel ??
      detail?.priorityLevel ??
      target?.priorityLevel ??
      null
  );

  if (score === null || level === null) {
    return { pending: true, score, level };
  }

  return { pending: false, score, level };
}

export type CitizenResolutionProof =
  | {
      kind: 'attachment';
      attachmentId: string;
      label: string;
      attachment: IncidentAttachment | null;
    }
  | {
      kind: 'external';
      url: string;
    }
  | {
      kind: 'none';
    };

const ATTACHMENT_DOWNLOAD_PATTERN = /\/attachments\/([^/?#]+)\/download/i;
const PRIVATE_STORAGE_URL_PATTERN = /(\/storage\/v1\/s3|\.storage\.supabase\.co|^s3:\/\/|^file:\/\/)/i;

/**
 * Resolves resolution proof safely for citizen display without exposing raw internal
 * storage keys, filesystem paths, or private S3/Supabase bucket URLs.
 */
export function resolveCitizenResolutionProof(
  detail?: IncidentDetailResponse | null,
  attachments: IncidentAttachment[] = []
): CitizenResolutionProof {
  const safeAttachments = Array.isArray(attachments) ? attachments : [];
  const rawProofUrl = detail?.resolutionRecord?.proofImageUrl?.trim() ?? '';

  if (rawProofUrl.length > 0) {
    const attachmentMatch = rawProofUrl.match(ATTACHMENT_DOWNLOAD_PATTERN);
    if (attachmentMatch && attachmentMatch[1]) {
      const attachmentId = attachmentMatch[1];
      const matchedAttachment =
        safeAttachments.find((att) => String(att.id) === String(attachmentId)) ?? null;
      return {
        kind: 'attachment',
        attachmentId,
        label: matchedAttachment?.fileName || 'Uploaded Resolution Proof',
        attachment: matchedAttachment
      };
    }

    if (
      /^https?:\/\//i.test(rawProofUrl) &&
      !PRIVATE_STORAGE_URL_PATTERN.test(rawProofUrl)
    ) {
      return { kind: 'external', url: rawProofUrl };
    }
  }

  const proofAttachment =
    safeAttachments.find((att) => /resolution\s*proof/i.test(att.description || '')) ?? null;
  if (proofAttachment?.id) {
    return {
      kind: 'attachment',
      attachmentId: String(proofAttachment.id),
      label: proofAttachment.fileName || 'Uploaded Resolution Proof',
      attachment: proofAttachment
    };
  }

  return { kind: 'none' };
}
