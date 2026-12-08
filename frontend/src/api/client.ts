import axios from 'axios';
import {
  AuthResponse, LoginPayload, RegisterPayload, IncidentSummaryResponse,
  CitizenTrackedReport,
  IncidentDetailResponse, CreateReportPayload, AssignIncidentPayload,
  UpdateStatusPayload, HeapQueueNodeResponse, HealthCheckResponse,
  StaffUserResponse, CreateStaffPayload, OperationsAnalyticsResponse,
  OperatorWorkloadResponse, CategoryResponse, LocationResponse,
  ImpactRippleResponse, ResolutionRecordResponse, StatusHistoryResponse,
  AuditLogResponse, NotificationItem, IncidentAttachment, CommentItem,
  IncidentQueryParams, PaginatedResponse, ReportQueryParams
} from '../types';
import { normalizeCitizenReport } from '../utils/citizenTracking';
import { buildIncidentQueryParams, buildReportQueryParams, normalizePageMetadata } from '../utils/pagination';
import { parseApiError } from '../utils/apiError';

export { parseApiError };

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || '/api';

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json'
  }
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('jwt_token') || localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('jwt_token');
      localStorage.removeItem('user');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: async (credentials: LoginPayload): Promise<AuthResponse> => {
    const emailVal = credentials.username || (credentials as any).email;
    const res = await client.post('/v1/auth/login', {
      email: emailVal,
      username: emailVal,
      password: credentials.password
    });
    const data = res.data;
    if (data && data.accessToken && !data.token) {
      data.token = data.accessToken;
    }
    return data;
  },
  register: async (payload: RegisterPayload): Promise<AuthResponse> => {
    const res = await client.post('/v1/auth/register', payload);
    const data = res.data;
    if (data && data.accessToken && !data.token) {
      data.token = data.accessToken;
    }
    return data;
  }
};

function mapIncidentSummary(inc: any): IncidentSummaryResponse {
  return {
    id: inc.id,
    displayId: inc.displayId,
    title: inc.title,
    description: inc.description,
    priorityScore: inc.currentPriorityScore ?? inc.priorityScore ?? 0,
    priorityLevel: inc.priorityLevel ?? 'LOW',
    currentStatus: inc.currentStatus ?? inc.status ?? 'REPORTED',
    status: inc.currentStatus ?? inc.status ?? 'REPORTED',
    categoryName: inc.category?.name ?? inc.categoryName ?? 'Uncategorized',
    category: inc.category?.name ?? inc.categoryName ?? inc.category,
    locationName: inc.location?.name ?? inc.locationName ?? 'Unspecified',
    location: inc.location,
    totalAffectedPopulation: inc.totalAffectedPopulation ?? 0,
    reportCount: inc.reportCount ?? 1,
    createdAt: inc.createdAt ?? inc.firstReportedAt,
    updatedAt: inc.updatedAt ?? inc.lastUpdatedAt,
    assignedUser: inc.assignedUser ?? null,
    assignedOperatorName: inc.assignedUser?.fullName ?? inc.assignedUser?.name ?? inc.assignedOperatorName,
    citizen: inc.citizen ?? null,
    citizenName: inc.citizen?.fullName ?? inc.citizenName,
    resolutionNotes: inc.resolutionNotes
  };
}

export const incidentApi = {
  getIncidents: async (params?: IncidentQueryParams): Promise<PaginatedResponse<IncidentSummaryResponse>> => {
    const queryParams = buildIncidentQueryParams(params);
    const res = await client.get('/v1/incidents', { params: queryParams });
    // Backend wraps response in ApiResponse { data: [...], page: { page, size, totalElements, totalPages } }
    const body = res.data;
    const rawItems: any[] = Array.isArray(body) ? body : (body?.data ?? []);
    const items: IncidentSummaryResponse[] = rawItems.map(mapIncidentSummary);
    const pageMeta = normalizePageMetadata(
      body?.page,
      items.length,
      Number(queryParams.page ?? 0),
      Number(queryParams.size ?? 10)
    );
    return { data: items, page: pageMeta };
  },
  fetchAllIncidentPages: async (
    params?: Omit<IncidentQueryParams, 'page' | 'size'>,
    pageSize: number = 50
  ): Promise<IncidentSummaryResponse[]> => {
    const safePageSize = Math.min(Math.max(1, Math.floor(pageSize)), 100);
    const first = await incidentApi.getIncidents({ ...params, page: 0, size: safePageSize });
    const allItems: IncidentSummaryResponse[] = [...first.data];
    const totalPages = Math.max(1, first.page.totalPages);
    for (let nextPage = 1; nextPage < totalPages; nextPage += 1) {
      const next = await incidentApi.getIncidents({ ...params, page: nextPage, size: safePageSize });
      allItems.push(...next.data);
    }
    return allItems;
  },
  getIncidentById: async (id: number | string): Promise<IncidentDetailResponse> => {
    const res = await client.get(`/v1/incidents/${id}`);
    const body = res.data;
    const raw: any = body?.data ?? body;
    const inc: any = raw?.incident ?? raw;
    const reportsList: any[] = raw.reports || [];
    const firstReport = reportsList.length > 0 ? reportsList[0] : null;
    const citizenUser = inc.citizen || firstReport?.reporter || raw.citizen || null;
    const assignedUser = inc.assignedUser || raw.assignedUser || null;
    const priorityScore = raw.currentPriority?.finalScore ?? inc.currentPriorityScore ?? inc.priorityScore ?? 0;
    const priorityLevel = raw.currentPriority?.priorityLevel ?? inc.priorityLevel ?? 'LOW';

    const resolutionRec: ResolutionRecordResponse | null = raw.resolutionRecord || inc.resolutionRecord || null;
    const resSummary: string | undefined = resolutionRec?.resolutionSummary ?? inc.resolutionSummary ?? raw.resolutionSummary ?? inc.resolutionNotes ?? raw.resolutionNotes;
    const rtCause: string | undefined = resolutionRec?.rootCause ?? inc.rootCause ?? raw.rootCause;
    const resAt: string | undefined = resolutionRec?.resolvedAt ?? inc.resolvedAt ?? raw.resolvedAt;

    const normalized: IncidentDetailResponse = {
      id: inc.id ?? raw.id,
      displayId: inc.displayId ?? raw.displayId,
      title: inc.title ?? raw.title ?? '',
      description: inc.description ?? raw.description ?? '',
      priorityScore: priorityScore,
      priorityLevel: priorityLevel,
      currentStatus: inc.currentStatus ?? inc.status ?? raw.currentStatus ?? raw.status ?? 'REPORTED',
      status: inc.currentStatus ?? inc.status ?? raw.currentStatus ?? raw.status ?? 'REPORTED',
      category: inc.category,
      categoryName: inc.category?.name ?? inc.categoryName ?? raw.categoryName ?? 'Uncategorized',
      location: inc.location,
      locationName: inc.location?.name ?? inc.locationName ?? raw.locationName ?? 'Unspecified',
      totalAffectedPopulation: inc.totalAffectedPopulation ?? raw.totalAffectedPopulation ?? 0,
      reportCount: inc.reportCount ?? raw.reportCount ?? (reportsList.length > 0 ? reportsList.length : 1),
      createdAt: inc.createdAt ?? raw.createdAt,
      updatedAt: inc.updatedAt ?? raw.updatedAt,
      firstReportedAt: inc.firstReportedAt ?? raw.firstReportedAt,
      lastUpdatedAt: inc.lastUpdatedAt ?? raw.lastUpdatedAt,
      resolvedAt: resAt,
      resolutionNotes: resSummary,
      resolutionSummary: resSummary,
      rootCause: rtCause,
      resolutionRecord: resolutionRec,

      citizen: citizenUser,
      citizenName: citizenUser?.fullName ?? inc.citizenName ?? raw.citizenName,
      assignedUser: assignedUser,
      assignedOperatorName: assignedUser?.fullName ?? inc.assignedOperatorName ?? raw.assignedOperatorName,

      categoryId: inc.category?.id ?? inc.categoryId ?? '',
      locationId: inc.location?.id ?? inc.locationId ?? '',
      reports: reportsList,
      statusHistory: Array.isArray(raw.statusHistory) ? raw.statusHistory : (Array.isArray(inc.statusHistory) ? inc.statusHistory : []),
      auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : (Array.isArray(inc.auditLogs) ? inc.auditLogs : []),
      incident: inc,
      currentPriority: raw.currentPriority,
      latestClusteringDecision: raw.latestClusteringDecision,
      priorityHistory: raw.priorityHistory || []
    };
    return normalized;
  },
  // Citizens submit a Report (POST /v1/reports), NOT directly to /v1/incidents
  // CreateReportRequest fields: title, description, categoryId (UUID), locationId (UUID),
  // estimatedAffectedPeople, userReportedSeverity, userReportedUrgency, isSafetyHazard
  createIncident: async (payload: CreateReportPayload): Promise<ImpactRippleResponse> => {
    const res = await client.post('/v1/reports', {
      title: payload.title,
      description: payload.description,
      categoryId: payload.categoryId,
      locationId: payload.locationId,
      estimatedAffectedPeople: payload.estimatedAffectedPopulation ?? 1,
      userReportedSeverity: payload.userReportedSeverity ?? 5,
      userReportedUrgency: payload.userReportedUrgency ?? 5,
      isSafetyHazard: payload.isSafetyHazard ?? false
    });
    const body = res.data;
    // submitReport returns ApiResponse<ImpactRippleResponse>
    const ripple: ImpactRippleResponse = body?.data ?? body;
    if (ripple?.incident) {
      const inc: any = ripple.incident;
      if (!inc.categoryName && inc.category) {
        inc.categoryName = typeof inc.category === 'object' ? inc.category.name : inc.category;
      }
      if (!inc.locationName && inc.location) {
        inc.locationName = typeof inc.location === 'object' ? inc.location.name : inc.location;
      }
    }
    return ripple;
  },
  getPriorityQueueHeap: async (): Promise<HeapQueueNodeResponse[]> => {
    // Correct path: /v1/incidents/queue  (not /v1/incidents/priority-queue)
    const res = await client.get('/v1/incidents/queue');
    const body = res.data;
    const rawList: any[] = Array.isArray(body) ? body : (body?.data ?? []);
    return rawList.map((node: any) => ({
      incidentId: node.incidentId,
      displayId: node.displayId,
      title: node.title,
      priorityScore: node.priorityScore ?? node.finalScore ?? 0,
      priorityLevel: node.priorityLevel ?? 'LOW',
      categoryName: node.categoryName ?? 'Uncategorized',
      locationName: node.locationName ?? 'Unspecified',
      affectedPopulation: node.affectedPopulation ?? 0,
      currentStatus: node.currentStatus ?? 'REPORTED',
      rank: node.rank,
      finalScore: node.finalScore ?? node.priorityScore ?? 0
    }));
  }
};

export const workflowApi = {
  // Correct path: POST /v1/incidents/{id}/assign  (IncidentWorkflowController)
  assignIncident: async (payload: AssignIncidentPayload): Promise<void> => {
    const targetAssigneeId = payload.assigneeId || (payload as any).operatorId;
    await client.post(`/v1/incidents/${payload.incidentId}/assign`, {
      assigneeId: targetAssigneeId,
      operatorId: targetAssigneeId,
      notes: payload.notes
    });
  },
  // Correct path: POST /v1/incidents/{id}/status  (IncidentWorkflowController)
  updateStatus: async (payload: UpdateStatusPayload): Promise<void> => {
    await client.post(`/v1/incidents/${payload.incidentId}/status`, {
      status: payload.status,
      reason: payload.reason || payload.notes,
      resolutionSummary: payload.resolutionSummary,
      rootCause: payload.rootCause,
      proofImageUrl: payload.proofImageUrl
    });
  },
  // Correct path: GET /v1/operator/workload  (OperatorWorkloadController)
  getOperatorWorkload: async (): Promise<OperatorWorkloadResponse> => {
    const res = await client.get('/v1/operator/workload');
    const body = res.data;
    const raw = (body?.data ?? body) as OperatorWorkloadResponse;
    if (raw && Array.isArray(raw.assignedIncidents)) {
      return {
        ...raw,
        assignedIncidents: raw.assignedIncidents.map(mapIncidentSummary)
      };
    }
    return raw;
  },
  // Correct path: GET /v1/incidents/{id}/status-history (IncidentWorkflowController)
  getIncidentStatusHistory: async (incidentId: string | number): Promise<StatusHistoryResponse[]> => {
    const res = await client.get(`/v1/incidents/${incidentId}/status-history`);
    const body = res.data;
    return Array.isArray(body) ? body : (body?.data ?? []);
  },
  // Correct path: GET /v1/incidents/{id}/audit (IncidentWorkflowController)
  getIncidentAuditLogs: async (incidentId: string | number): Promise<AuditLogResponse[]> => {
    const res = await client.get(`/v1/incidents/${incidentId}/audit`);
    const body = res.data;
    return Array.isArray(body) ? body : (body?.data ?? []);
  }
};

export const staffApi = {
  // Correct path: GET /v1/admin/staff  (AdminStaffController)
  // Backend StaffResponse shape: { id (UUID), name, email, role (string), active (bool), createdAt }
  // Frontend StaffUserResponse shape: { id, fullName, username, email, roles (array), isActive }
  // Normalise here so the view renders correct role badges and status without any view-layer changes.
  getAllStaff: async (): Promise<StaffUserResponse[]> => {
    const res = await client.get('/v1/admin/staff');
    const body = res.data;
    const items: any[] = Array.isArray(body) ? body : (body?.data ?? []);
    return items.map((s: any) => ({
      id:         s.id,
      // backend field is "name"; view reads "fullName" and "username"
      fullName:   s.name   ?? s.fullName   ?? '',
      username:   s.name   ?? s.username   ?? s.email ?? '',
      email:      s.email,
      // backend field is "role" (single string e.g. "ROLE_ADMIN"); view reads "roles" (array)
      roles:      s.role   ? [s.role]
                : Array.isArray(s.roles) ? s.roles
                : [],
      // backend field is "active" (bool); view reads "isActive"
      isActive:   s.active ?? s.isActive ?? false,
      createdAt:  s.createdAt,
      activeAssignmentsCount: s.activeAssignmentsCount ?? 0
    } as StaffUserResponse));
  },

  // Correct path: POST /v1/admin/staff  (AdminStaffController)
  // Backend CreateStaffRequest expects: { name, email, password }
  createStaff: async (payload: CreateStaffPayload): Promise<StaffUserResponse> => {
    const staffName = (payload as any).name || payload.fullName || payload.username;
    const res = await client.post('/v1/admin/staff', {
      name: staffName,
      email: payload.email,
      password: payload.password
    });
    const body = res.data;
    const s = body?.data ?? body;
    return {
      id: s.id,
      fullName: s.name ?? staffName,
      username: s.name ?? staffName,
      email: s.email,
      roles: s.role ? [s.role] : payload.roles,
      isActive: s.active ?? true,
      createdAt: s.createdAt,
      activeAssignmentsCount: 0
    } as StaffUserResponse;
  },

  updateStaffStatus: async (staffId: string | number, active: boolean): Promise<StaffUserResponse> => {
    const res = await client.patch(`/v1/admin/staff/${staffId}/status`, { active });
    const body = res.data;
    const s = body?.data ?? body;
    return {
      id: s.id,
      fullName: s.name ?? s.fullName ?? '',
      username: s.name ?? s.username ?? s.email ?? '',
      email: s.email,
      roles: s.role ? [s.role] : [],
      isActive: s.active ?? s.isActive ?? active,
      createdAt: s.createdAt,
      activeAssignmentsCount: s.activeAssignmentsCount ?? 0
    } as StaffUserResponse;
  }
};

export const analyticsApi = {
  // Backend exposes dedicated analytics endpoints:
  // GET /v1/analytics/overview
  // GET /v1/analytics/priority-distribution
  // GET /v1/analytics/status-distribution
  // GET /v1/analytics/categories
  // GET /v1/analytics/locations
  // GET /v1/analytics/resolution
  // GET /v1/analytics/trends
  // GET /v1/analytics/safety
  getOperationsAnalytics: async (): Promise<OperationsAnalyticsResponse> => {
    const [overviewRes, priorityRes, statusRes, catRes, locRes, resRes, trendsRes, safetyRes] = await Promise.allSettled([
      client.get('/v1/analytics/overview'),
      client.get('/v1/analytics/priority-distribution'),
      client.get('/v1/analytics/status-distribution'),
      client.get('/v1/analytics/categories'),
      client.get('/v1/analytics/locations'),
      client.get('/v1/analytics/resolution'),
      client.get('/v1/analytics/trends'),
      client.get('/v1/analytics/safety')
    ]);

    const overviewData = overviewRes.status === 'fulfilled' ? (overviewRes.value.data?.data ?? overviewRes.value.data) : null;
    const priorityData = priorityRes.status === 'fulfilled' ? (priorityRes.value.data?.data ?? priorityRes.value.data) : null;
    const statusData = statusRes.status === 'fulfilled' ? (statusRes.value.data?.data ?? statusRes.value.data) : null;
    const catData = catRes.status === 'fulfilled' ? (catRes.value.data?.data ?? catRes.value.data) : null;
    const locData = locRes.status === 'fulfilled' ? (locRes.value.data?.data ?? locRes.value.data) : null;
    const resData = resRes.status === 'fulfilled' ? (resRes.value.data?.data ?? resRes.value.data) : null;
    const trendsData = trendsRes.status === 'fulfilled' ? (trendsRes.value.data?.data ?? trendsRes.value.data) : null;
    const safetyData = safetyRes.status === 'fulfilled' ? (safetyRes.value.data?.data ?? safetyRes.value.data) : null;

    const incidentsByPriority: Record<string, number> = {
      CRITICAL: priorityData?.criticalCount ?? 0,
      HIGH: priorityData?.highCount ?? 0,
      MEDIUM: priorityData?.mediumCount ?? 0,
      LOW: priorityData?.lowCount ?? 0
    };

    const incidentsByStatus: Record<string, number> = {
      REPORTED: statusData?.reportedCount ?? 0,
      TRIAGED: statusData?.triagedCount ?? 0,
      ASSIGNED: statusData?.assignedCount ?? 0,
      IN_PROGRESS: statusData?.inProgressCount ?? 0,
      RESOLVED: statusData?.resolvedCount ?? 0,
      CLOSED: statusData?.closedCount ?? 0
    };

    const incidentsByCategory: Record<string, number> = {};
    if (Array.isArray(catData)) {
      catData.forEach((c: any) => {
        if (c.categoryName) {
          incidentsByCategory[c.categoryName] = c.incidentCount ?? 0;
        }
      });
    }

    const incidentsByLocation: Record<string, number> = {};
    if (Array.isArray(locData)) {
      locData.forEach((l: any) => {
        if (l.locationName) {
          incidentsByLocation[l.locationName] = l.incidentCount ?? l.activeIncidentCount ?? 0;
        }
      });
    }

    const avgResolutionSeconds = resData?.averageResolutionTimeSeconds ?? 0;
    const avgResolutionTimeHours = avgResolutionSeconds ? Number((avgResolutionSeconds / 3600).toFixed(1)) : 0;

    return {
      totalIncidents: overviewData?.totalIncidents ?? 0,
      incidentsByStatus,
      incidentsByPriority,
      incidentsByCategory,
      incidentsByLocation,
      avgResolutionTimeHours,
      trendData: trendsData,
      locationDetails: Array.isArray(locData) ? locData : [],
      safetyData: safetyData
    };
  },

  getTrendAnalytics: async (): Promise<any> => {
    const res = await client.get('/v1/analytics/trends');
    return res.data?.data ?? res.data;
  }
};

// Citizens use GET /v1/reports (permitted for ROLE_USER by SecurityConfig line 79).
// Normalises ReportResponse -> IncidentSummaryResponse shape so CitizenReportView
// does not need its own type mapping.
export const reportApi = {
  getMyReports: async (params?: ReportQueryParams): Promise<PaginatedResponse<CitizenTrackedReport>> => {
    const queryParams = buildReportQueryParams(params);
    const res = await client.get('/v1/reports', { params: queryParams });
    const body = res.data;
    // Backend returns ApiResponse<List<ReportResponse>> + ApiResponse.page (or Spring Page)
    const payload = body?.data ?? body;
    const items: any[] = Array.isArray(payload) ? payload : (payload?.content ?? []);
    const normalizedItems = items.map(normalizeCitizenReport);
    const pageMeta = normalizePageMetadata(
      body?.page ?? (!Array.isArray(payload) ? payload : undefined),
      normalizedItems.length,
      Number(queryParams.page ?? 0),
      Number(queryParams.size ?? 10)
    );
    return { data: normalizedItems, page: pageMeta };
  },
  fetchAllMyReports: async (
    params?: Omit<ReportQueryParams, 'page' | 'size'>,
    pageSize: number = 50
  ): Promise<CitizenTrackedReport[]> => {
    const safePageSize = Math.min(Math.max(1, Math.floor(pageSize)), 100);
    const first = await reportApi.getMyReports({ ...params, page: 0, size: safePageSize });
    const allItems: CitizenTrackedReport[] = [...first.data];
    const totalPages = Math.max(1, first.page.totalPages);
    for (let nextPage = 1; nextPage < totalPages; nextPage += 1) {
      const next = await reportApi.getMyReports({ ...params, page: nextPage, size: safePageSize });
      allItems.push(...next.data);
    }
    return allItems;
  }
};

export const healthApi = {
  getHealth: async (): Promise<HealthCheckResponse> => {
    const res = await client.get('/v1/health');
    return res.data;
  }
};

export const referenceApi = {
  // Correct path: GET /v1/categories  (CategoryController)
  getCategories: async (): Promise<CategoryResponse[]> => {
    const res = await client.get('/v1/categories');
    const body = res.data;
    return Array.isArray(body) ? body : (body?.data ?? []);
  },
  // Correct path: GET /v1/locations  (LocationController)
  getLocations: async (): Promise<LocationResponse[]> => {
    const res = await client.get('/v1/locations');
    const body = res.data;
    return Array.isArray(body) ? body : (body?.data ?? []);
  }
};


export const notificationApi = {
  getNotifications: async (unreadOnly: boolean = false): Promise<NotificationItem[]> => {
    const res = await client.get('/v1/notifications', { params: { unreadOnly } });
    const body = res.data;
    const items: any[] = Array.isArray(body) ? body : (body?.data ?? []);
    return items.map((n: any) => ({
      ...n,
      isRead: n.isRead ?? n.read ?? false
    }));
  },
  getUnreadCount: async (): Promise<number> => {
    const res = await client.get('/v1/notifications/unread-count');
    const body = res.data;
    return body?.unreadCount ?? body?.data?.unreadCount ?? body?.count ?? body?.data?.count ?? 0;
  },
  markAsRead: async (id: string | number): Promise<void> => {
    await client.post(`/v1/notifications/${id}/read`);
  },
  markAllAsRead: async (): Promise<void> => {
    await client.post('/v1/notifications/read-all');
  }
};

export const communicationApi = {
  getComments: async (incidentId: number | string): Promise<CommentItem[]> => {
    const res = await client.get(`/v1/incidents/${incidentId}/comments`);
    const body = res.data;
    const items: any[] = Array.isArray(body) ? body : (body?.data ?? []);
    return items.map((c: any) => ({
      ...c,
      isInternal: c.isInternal ?? c.internal ?? false
    }));
  },
  addComment: async (incidentId: number | string, payload: {
    content: string;
    isInternal?: boolean;
    internal?: boolean;
    messageType?: string;
    attachmentId?: number;
  }): Promise<CommentItem> => {
    const res = await client.post(`/v1/incidents/${incidentId}/comments`, {
      ...payload,
      isInternal: payload.isInternal ?? payload.internal ?? false,
      internal: payload.internal ?? payload.isInternal ?? false
    });
    const body = res.data;
    const c = body?.data ?? body;
    return {
      ...c,
      isInternal: c.isInternal ?? c.internal ?? false
    };
  }
};

export const attachmentApi = {
  getAttachments: async (incidentId: number | string): Promise<IncidentAttachment[]> => {
    const res = await client.get(`/v1/incidents/${incidentId}/attachments`);
    const body = res.data;
    const items: any[] = Array.isArray(body) ? body : (body?.data ?? []);
    return items.map((a: any) => ({
      ...a,
      id: a.id,
      incidentId: a.incidentId,
      fileName: a.fileName,
      fileType: a.fileType || a.contentType || 'application/octet-stream',
      contentType: a.fileType || a.contentType || 'application/octet-stream',
      fileSize: a.fileSize ?? a.fileSizeBytes ?? 0,
      fileSizeBytes: a.fileSize ?? a.fileSizeBytes ?? 0,
      description: a.description ?? null,
      downloadUrl: a.downloadUrl || `/api/v1/attachments/${a.id}/download`,
      uploader: a.uploader || a.uploadedBy,
      uploadedBy: a.uploader || a.uploadedBy,
      createdAt: a.createdAt
    }));
  },
  uploadAttachment: async (incidentId: number | string, file: File, description?: string): Promise<IncidentAttachment> => {
    const formData = new FormData();
    formData.append('file', file);
    if (description) {
      formData.append('description', description);
    }
    const res = await client.post(`/v1/incidents/${incidentId}/attachments`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    const a = res.data?.data ?? res.data;
    return {
      ...a,
      id: a.id,
      incidentId: a.incidentId,
      fileName: a.fileName,
      fileType: a.fileType || a.contentType || 'application/octet-stream',
      contentType: a.fileType || a.contentType || 'application/octet-stream',
      fileSize: a.fileSize ?? a.fileSizeBytes ?? 0,
      fileSizeBytes: a.fileSize ?? a.fileSizeBytes ?? 0,
      description: a.description ?? null,
      downloadUrl: a.downloadUrl || `/api/v1/attachments/${a.id}/download`,
      uploader: a.uploader || a.uploadedBy,
      uploadedBy: a.uploader || a.uploadedBy,
      createdAt: a.createdAt
    };
  },
  downloadAttachmentBlob: async (attachmentId: number | string): Promise<Blob> => {
    const res = await client.get(`/v1/attachments/${attachmentId}/download`, {
      responseType: 'blob'
    });
    return res.data;
  },
  getDownloadUrl: (attachmentId: number | string): string => {
    return `/api/v1/attachments/${attachmentId}/download`;
  }
};

export const api = {
  login: authApi.login,
  register: authApi.register,
  getIncidents: incidentApi.getIncidents,
  getIncidentById: incidentApi.getIncidentById,
  createIncident: incidentApi.createIncident,
  getPriorityQueueHeap: incidentApi.getPriorityQueueHeap,
  assignIncident: workflowApi.assignIncident,
  updateStatus: workflowApi.updateStatus,
  getOperatorWorkload: workflowApi.getOperatorWorkload,
  getAllStaff: staffApi.getAllStaff,
  createStaff: staffApi.createStaff,
  getOperationsAnalytics: analyticsApi.getOperationsAnalytics,
  getHealth: healthApi.getHealth,
  getCategories: referenceApi.getCategories,
  getLocations: referenceApi.getLocations,
  notification: notificationApi,
  communication: communicationApi,
  attachment: attachmentApi
};
