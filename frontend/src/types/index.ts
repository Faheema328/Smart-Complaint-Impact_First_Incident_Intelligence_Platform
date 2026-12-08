export interface User {
  id: number;
  username?: string;
  fullName: string;
  email: string;
  role?: string;
  roles?: string[];
}

export interface AuthResponse {
  accessToken?: string;
  token?: string;
  user: User;
}

export interface LoginPayload {
  username: string;
  password?: string;
}

export interface RegisterPayload {
  username: string;
  password?: string;
  fullName: string;
  email: string;
}

export interface CategoryResponse {
  id: string | number;
  name: string;
  code?: string;
  description?: string;
  baseWeight?: number;
}

export interface LocationResponse {
  id: string | number;
  name: string;
  code?: string;
  building?: string;
  buildingCode?: string;
  floor?: string;
  description?: string;
  impactWeight?: number;
}

export interface UserSummaryResponse {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

export type PriorityLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface IncidentSummaryResponse {
  id: number | string;
  reportId?: string;
  incidentId?: string | null;
  hasLinkedIncident?: boolean;
  reportStatus?: string;
  displayId?: string;
  title: string;
  description: string;
  priorityScore: number;
  currentPriorityScore?: number;
  priorityLevel: PriorityLevel;
  currentStatus: string;
  categoryName?: string;
  category?: string | CategoryResponse;
  locationName?: string;
  location?: string | LocationResponse;
  totalAffectedPopulation?: number;
  reportCount?: number;
  createdAt?: string;
  updatedAt?: string;
  resolvedAt?: string;
  firstReportedAt?: string;
  lastUpdatedAt?: string;
  assignedOperatorName?: string;
  assignedUser?: UserSummaryResponse | null;
  citizen?: UserSummaryResponse | null;
  citizenName?: string;
  resolutionNotes?: string;
  status?: string;
}

export interface CitizenTrackedReport
  extends Omit<IncidentSummaryResponse, 'priorityScore' | 'currentPriorityScore' | 'priorityLevel'> {
  reportId: string;
  incidentId: string | null;
  hasLinkedIncident: boolean;
  reportStatus: string;
  priorityScore: number | null;
  currentPriorityScore?: number | null;
  priorityLevel: PriorityLevel | null;
}

export interface ResolutionRecordResponse {
  id?: string;
  incidentId?: string;
  resolvedBy?: UserSummaryResponse | null;
  resolutionSummary?: string;
  rootCause?: string;
  proofImageUrl?: string;
  resolvedAt?: string;
}

export interface StatusHistoryResponse {
  id: string;
  incidentId: string;
  previousStatus: string;
  newStatus: string;
  changedBy?: UserSummaryResponse | null;
  reason?: string;
  createdAt: string;
}

export interface IncidentDetailResponse extends IncidentSummaryResponse {
  categoryId: string | number;
  locationId: string | number;
  assignedOperatorId?: number | string;
  assignedOperatorName?: string;
  assignedUser?: UserSummaryResponse | null;
  citizen?: UserSummaryResponse | null;
  citizenName?: string;
  statusHistory?: StatusHistoryResponse[];
  auditLogs?: AuditLogResponse[];
  reports?: any[];
  incident?: IncidentSummaryResponse;
  currentPriority?: PriorityBreakdownResponse;
  latestClusteringDecision?: ClusteringDecisionResponse;
  priorityHistory?: PriorityBreakdownResponse[];
  resolutionRecord?: ResolutionRecordResponse | null;
  resolutionSummary?: string;
  rootCause?: string;
  resolvedAt?: string;
}

export interface CreateReportPayload {
  title: string;
  description: string;
  categoryId: string | number;
  locationId: string | number;
  estimatedAffectedPopulation: number;
  userReportedSeverity?: number;
  userReportedUrgency?: number;
  isSafetyHazard?: boolean;
}

export interface ClusteringDecisionResponse {
  id?: string;
  candidateReportId?: string;
  candidateIncidentId?: string;
  overallConfidence?: number;
  decision?: 'ATTACH_TO_EXISTING' | 'CREATE_NEW_INCIDENT' | string;
  duplicateClassification?: string;
  spatialScore?: number;
  temporalScore?: number;
  categoryScore?: number;
  textScore?: number;
  contextScore?: number;
  signals?: Record<string, number>;
  explanation?: string;
  algorithmVersion?: string;
  createdAt?: string;
}

export interface PriorityBreakdownResponse {
  incidentId?: string;
  finalScore: number;
  priorityLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  severityScore?: number;
  urgencyScore?: number;
  populationScore?: number;
  safetyScore?: number;
  ageingScore?: number;
  categoryScore?: number;
  components?: Record<string, number>;
  evaluatedAt?: string;
  algorithmVersion?: string;
}

export interface QueuePositionResponse {
  heapPosition: number;
  arrayIndex?: number;
  queueSize: number;
  positionChanged?: boolean;
  highestPriorityScore?: number;
}

export interface ImpactRippleResponse {
  report?: any;
  incident: IncidentSummaryResponse;
  clustering?: ClusteringDecisionResponse;
  priority?: PriorityBreakdownResponse;
  queue?: QueuePositionResponse;
  processingStages?: string[];
}


export interface AssignIncidentPayload {
  incidentId: number | string;
  assigneeId?: string;
  operatorId?: string | number;
  notes?: string;
}

export interface UpdateStatusPayload {
  incidentId: string | number;
  status: string;
  reason?: string;
  notes?: string;
  resolutionSummary?: string;
  rootCause?: string;
  proofImageUrl?: string;
}

export interface HeapQueueNodeResponse {
  incidentId: number | string;
  displayId?: string;
  title: string;
  priorityScore: number;
  priorityLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  categoryName: string;
  locationName: string;
  affectedPopulation?: number;
  currentStatus?: string;
  rank?: number;
  finalScore?: number;
}

export interface HealthCheckResponse {
  status: string;
  applicationName?: string;
  version?: string;
  environment?: string;
  timestamp: string;
  database?: string;
  dsaEngine?: string;
  details?: Record<string, string>;
}

export interface ApiErrorResponse {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
}

export interface StaffUserResponse {
  id: number | string;
  username: string;
  fullName: string;
  email: string;
  roles: string[];
  isActive: boolean;
  activeAssignmentsCount?: number;
}

export interface CreateStaffPayload {
  name?: string;
  username: string;
  password?: string;
  fullName: string;
  email: string;
  roles: string[];
}

export interface DailyTrendPoint {
  date: string;
  reportCount: number;
  incidentCount: number;
  resolvedCount: number;
  criticalCount: number;
}

export interface TrendAnalyticsResponse {
  timeframe: string;
  hasSufficientHistoricalData: boolean;
  dailyPoints: DailyTrendPoint[];
}

export interface LocationAnalyticsDetailResponse {
  locationId: number;
  locationCode: string;
  locationName: string;
  building: string;
  incidentCount: number;
  activeIncidentCount: number;
  criticalIncidentCount: number;
  totalAffectedPopulation: number;
}

export interface SafetyAnalyticsResponse {
  safetyIncidentCount: number;
  activeSafetyIncidentCount: number;
  criticalSafetyCount: number;
  safetyAffectedPopulation: number;
}

export interface OperationsAnalyticsResponse {
  totalIncidents: number;
  incidentsByStatus: Record<string, number>;
  incidentsByPriority: Record<string, number>;
  incidentsByCategory: Record<string, number>;
  incidentsByLocation: Record<string, number>;
  avgResolutionTimeHours: number;
  trendData?: TrendAnalyticsResponse | null;
  locationDetails?: LocationAnalyticsDetailResponse[];
  safetyData?: SafetyAnalyticsResponse | null;
}

export interface OperatorWorkloadResponse {
  operator?: UserSummaryResponse;
  myAssignedIncidentsCount?: number;
  criticalHighCount?: number;
  inProgressCount?: number;
  awaitingActionCount?: number;
  recentlyResolvedCount?: number;
  assignedIncidents?: IncidentSummaryResponse[];
  operatorId?: number | string;
  operatorName?: string;
  activeIncidentsCount?: number;
  resolvedIncidentsCount?: number;
}

export interface AuditLogResponse {
  id: string | number;
  actor?: UserSummaryResponse | null;
  action: string;
  entityType?: string;
  entityId?: string;
  reason?: string;
  metadata?: string;
  createdAt?: string;
  incidentId?: number | string;
  actorUsername?: string;
  timestamp?: string;
  details?: string;
}

export type NotificationType =
  | 'REPORT_SUBMITTED'
  | 'INCIDENT_ACKNOWLEDGED'
  | 'INCIDENT_ASSIGNED'
  | 'WORK_STARTED'
  | 'CLARIFICATION_REQUESTED'
  | 'CLARIFICATION_RESPONDED'
  | 'INCIDENT_RESOLVED'
  | 'INCIDENT_CLOSED';

export interface NotificationItem {
  id: string | number;
  incidentId?: string | number;
  incidentDisplayId?: string;
  incidentTitle?: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  read?: boolean;
  createdAt: string;
  readAt?: string;
}

export interface UnreadCountResponse {
  count?: number;
  unreadCount?: number;
}

export interface IncidentAttachment {
  id: string | number;
  incidentId: string | number;
  fileName: string;
  fileType?: string;
  contentType?: string;
  fileSize?: number;
  fileSizeBytes?: number;
  description?: string | null;
  downloadUrl: string;
  uploader?: UserSummaryResponse;
  uploadedBy?: UserSummaryResponse;
  createdAt: string;
}

export interface CommentItem {
  id: number;
  incidentId: number;
  content: string;
  isInternal: boolean;
  messageType: 'GENERAL' | 'CLARIFICATION_REQUEST' | 'CLARIFICATION_RESPONSE' | 'STATUS_UPDATE';
  author: UserSummaryResponse;
  attachment?: IncidentAttachment | null;
  createdAt: string;
}

export type Incident = IncidentSummaryResponse;
export type UserRole = 'ROLE_ADMIN' | 'ROLE_OPERATOR' | 'ROLE_USER';
export type ViewMode = 'landing' | 'citizen-report' | 'admin-queue' | 'admin-staff' | 'admin-analytics' | 'operator-incidents' | 'health';

export interface PageMetadata {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: PageMetadata;
}

export type SortDirection = 'ASC' | 'DESC';

export interface IncidentQueryParams {
  page?: number;
  size?: number;
  sortBy?: string;
  direction?: SortDirection;
  status?: string;
  priorityLevel?: string;
  categoryId?: string | number;
  locationId?: string | number;
  search?: string;
}

export interface ReportQueryParams {
  page?: number;
  size?: number;
  sortBy?: string;
  direction?: SortDirection;
  status?: string;
  categoryId?: string | number;
  locationId?: string | number;
  incidentId?: string;
  search?: string;
}
