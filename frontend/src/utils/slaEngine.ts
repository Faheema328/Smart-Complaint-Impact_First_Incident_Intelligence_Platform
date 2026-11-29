/**
 * SLA Intelligence Engine for Dhaanish Chennai College of Engineering (DACE)
 * Real-time calculation of response and resolution deadlines from verified incident timestamps.
 */

export interface SlaConfig {
  responseSlaHours: number;
  resolutionSlaHours: number;
  escalationThresholdPct: number;
}

export const SLA_MATRIX: Record<string, SlaConfig> = {
  CRITICAL: {
    responseSlaHours: 0.5, // 30 minutes
    resolutionSlaHours: 4.0, // 4 hours
    escalationThresholdPct: 75 // at 3 hours
  },
  HIGH: {
    responseSlaHours: 2.0, // 2 hours
    resolutionSlaHours: 12.0, // 12 hours
    escalationThresholdPct: 75 // at 9 hours
  },
  MEDIUM: {
    responseSlaHours: 6.0, // 6 hours
    resolutionSlaHours: 24.0, // 24 hours
    escalationThresholdPct: 75 // at 18 hours
  },
  LOW: {
    responseSlaHours: 12.0, // 12 hours
    resolutionSlaHours: 72.0, // 72 hours
    escalationThresholdPct: 75 // at 54 hours
  }
};

export type SlaStatus =
  | 'WITHIN_SLA'
  | 'APPROACHING_DEADLINE'
  | 'BREACHED'
  | 'RESOLVED_MET_SLA'
  | 'RESOLVED_POST_SLA'
  | 'UNAVAILABLE';

export interface SlaEvaluationResult {
  priorityLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: SlaStatus;
  ageHours: number;
  ageFormatted: string;
  remainingHours: number;
  remainingFormatted: string;
  elapsedPct: number;
  resolutionSlaHours: number;
  responseSlaHours: number;
  isOverdue: boolean;
  isApproachingDeadline: boolean;
  escalationNotice: string | null;
  badgeLabel: string;
  badgeColor: string;
  badgeBg: string;
  badgeBorder: string;
}

export const formatDuration = (totalHours: number): string => {
  if (isNaN(totalHours) || !isFinite(totalHours)) return 'N/A';
  const absHours = Math.abs(totalHours);
  const h = Math.floor(absHours);
  const m = Math.floor((absHours - h) * 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

const createUnavailableSlaResult = (
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW',
  resolutionSlaHours: number,
  responseSlaHours: number,
  reason: string
): SlaEvaluationResult => ({
  priorityLevel: priority,
  status: 'UNAVAILABLE',
  ageHours: 0,
  ageFormatted: 'N/A',
  remainingHours: resolutionSlaHours,
  remainingFormatted: reason,
  elapsedPct: 0,
  resolutionSlaHours,
  responseSlaHours,
  isOverdue: false,
  isApproachingDeadline: false,
  escalationNotice: null,
  badgeLabel: 'SLA PENDING',
  badgeColor: '#94A3B8',
  badgeBg: 'rgba(148, 163, 184, 0.12)',
  badgeBorder: 'rgba(148, 163, 184, 0.35)'
});

export const evaluateIncidentSla = (
  createdAtStr?: string | null,
  priorityLevelStr?: string | null,
  currentStatusStr?: string | null,
  resolvedAtStr?: string | null
): SlaEvaluationResult => {
  const priority = (priorityLevelStr || 'LOW').toUpperCase() as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  const slaConfig = SLA_MATRIX[priority] || SLA_MATRIX.LOW;
  const resolutionSlaHours = slaConfig.resolutionSlaHours;
  const responseSlaHours = slaConfig.responseSlaHours;

  if (!createdAtStr) {
    return createUnavailableSlaResult(priority, resolutionSlaHours, responseSlaHours, 'Timestamp unavailable');
  }

  const createdTime = new Date(createdAtStr).getTime();
  if (isNaN(createdTime) || createdTime <= 0) {
    return createUnavailableSlaResult(priority, resolutionSlaHours, responseSlaHours, 'Invalid timestamp');
  }

  const currentStatus = (currentStatusStr || 'REPORTED').toUpperCase();
  const isResolvedOrClosed = currentStatus === 'RESOLVED' || currentStatus === 'CLOSED';

  let endTime = Date.now();
  if (isResolvedOrClosed) {
    if (resolvedAtStr) {
      const parsedResolved = new Date(resolvedAtStr).getTime();
      endTime = isNaN(parsedResolved) || parsedResolved <= 0 ? Date.now() : parsedResolved;
    }
  }

  const ageMs = Math.max(0, endTime - createdTime);
  const ageHours = ageMs / (1000 * 3600);
  const elapsedPct = Math.min(200, Math.round((ageHours / resolutionSlaHours) * 100));

  if (isResolvedOrClosed) {
    const metSla = ageHours <= resolutionSlaHours;
    return {
      priorityLevel: priority,
      status: metSla ? 'RESOLVED_MET_SLA' : 'RESOLVED_POST_SLA',
      ageHours,
      ageFormatted: formatDuration(ageHours),
      remainingHours: 0,
      remainingFormatted: metSla
        ? `Resolved in ${formatDuration(ageHours)} (Within SLA)`
        : `Resolved in ${formatDuration(ageHours)} (Exceeded SLA by ${formatDuration(ageHours - resolutionSlaHours)})`,
      elapsedPct,
      resolutionSlaHours,
      responseSlaHours,
      isOverdue: false,
      isApproachingDeadline: false,
      escalationNotice: null,
      badgeLabel: metSla ? 'MET SLA' : 'SLA EXCEEDED',
      badgeColor: metSla ? '#6EE7B7' : '#94A3B8',
      badgeBg: metSla ? 'rgba(16, 185, 129, 0.12)' : 'rgba(148, 163, 184, 0.12)',
      badgeBorder: metSla ? 'rgba(16, 185, 129, 0.35)' : 'rgba(148, 163, 184, 0.35)'
    };
  }

  // Active complaint calculation
  const remainingHours = resolutionSlaHours - ageHours;
  const isOverdue = remainingHours < 0;
  const isApproachingDeadline = !isOverdue && elapsedPct >= slaConfig.escalationThresholdPct;

  let status: SlaStatus = 'WITHIN_SLA';
  let badgeLabel = `${formatDuration(remainingHours)} left`;
  let badgeColor = '#38BDF8';
  let badgeBg = 'rgba(56, 189, 248, 0.12)';
  let badgeBorder = 'rgba(56, 189, 248, 0.35)';
  let escalationNotice: string | null = null;

  if (isOverdue) {
    status = 'BREACHED';
    badgeLabel = `OVERDUE ${formatDuration(Math.abs(remainingHours))}`;
    badgeColor = '#FB7185';
    badgeBg = 'rgba(251, 113, 133, 0.15)';
    badgeBorder = 'rgba(251, 113, 133, 0.45)';
    escalationNotice = `SLA Breached by ${formatDuration(Math.abs(remainingHours))} · Priority Escalation & Dispatch Alert`;
  } else if (isApproachingDeadline) {
    status = 'APPROACHING_DEADLINE';
    badgeLabel = `${formatDuration(remainingHours)} left`;
    badgeColor = '#FDBA74';
    badgeBg = 'rgba(251, 146, 60, 0.14)';
    badgeBorder = 'rgba(251, 146, 60, 0.40)';
    escalationNotice = `Approaching SLA Deadline (${elapsedPct}% elapsed) · Expedited Action Recommended`;
  }

  return {
    priorityLevel: priority,
    status,
    ageHours,
    ageFormatted: formatDuration(ageHours),
    remainingHours,
    remainingFormatted: isOverdue
      ? `Overdue by ${formatDuration(Math.abs(remainingHours))}`
      : `${formatDuration(remainingHours)} remaining`,
    elapsedPct,
    resolutionSlaHours,
    responseSlaHours,
    isOverdue,
    isApproachingDeadline,
    escalationNotice,
    badgeLabel,
    badgeColor,
    badgeBg,
    badgeBorder
  };
};

