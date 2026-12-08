import type {
  IncidentQueryParams,
  PageMetadata,
  ReportQueryParams,
  SortDirection
} from '../types';

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

function normalizePageNumber(page?: number): number {
  if (typeof page !== 'number' || !Number.isFinite(page) || page < 0) {
    return 0;
  }
  return Math.floor(page);
}

function normalizePageSize(size?: number, fallback: number = DEFAULT_PAGE_SIZE): number {
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 1) {
    return fallback;
  }
  return Math.min(Math.floor(size), MAX_PAGE_SIZE);
}

function normalizeOptionalFilter(value?: string | number | null): string | undefined {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  if (!trimmed || trimmed.toUpperCase() === 'ALL') {
    return undefined;
  }
  return trimmed;
}

function normalizeSortDirection(direction?: SortDirection | string): SortDirection {
  return String(direction || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
}

export function buildIncidentQueryParams(params?: IncidentQueryParams): Record<string, string | number> {
  const query: Record<string, string | number> = {
    page: normalizePageNumber(params?.page),
    size: normalizePageSize(params?.size),
    sortBy: normalizeOptionalFilter(params?.sortBy) ?? 'currentPriorityScore',
    direction: normalizeSortDirection(params?.direction)
  };

  const status = normalizeOptionalFilter(params?.status);
  if (status) query.status = status;

  const priorityLevel = normalizeOptionalFilter(params?.priorityLevel);
  if (priorityLevel) query.priorityLevel = priorityLevel;

  const categoryId = normalizeOptionalFilter(params?.categoryId);
  if (categoryId) query.categoryId = categoryId;

  const locationId = normalizeOptionalFilter(params?.locationId);
  if (locationId) query.locationId = locationId;

  const search = typeof params?.search === 'string' ? params.search.trim() : '';
  if (search) query.search = search;

  return query;
}

export function buildReportQueryParams(params?: ReportQueryParams): Record<string, string | number> {
  const query: Record<string, string | number> = {
    page: normalizePageNumber(params?.page),
    size: normalizePageSize(params?.size),
    sortBy: normalizeOptionalFilter(params?.sortBy) ?? 'createdAt',
    direction: normalizeSortDirection(params?.direction)
  };

  const status = normalizeOptionalFilter(params?.status);
  if (status) query.status = status;

  const categoryId = normalizeOptionalFilter(params?.categoryId);
  if (categoryId) query.categoryId = categoryId;

  const locationId = normalizeOptionalFilter(params?.locationId);
  if (locationId) query.locationId = locationId;

  const incidentId = normalizeOptionalFilter(params?.incidentId);
  if (incidentId) query.incidentId = incidentId;

  const search = typeof params?.search === 'string' ? params.search.trim() : '';
  if (search) query.search = search;

  return query;
}

export function normalizePageMetadata(
  rawMeta: unknown,
  itemCount: number,
  fallbackPage: number = 0,
  fallbackSize: number = DEFAULT_PAGE_SIZE
): PageMetadata {
  const meta = (rawMeta && typeof rawMeta === 'object' ? rawMeta : {}) as Record<string, unknown>;
  const safeFallbackSize = normalizePageSize(fallbackSize);

  const page = typeof meta.page === 'number'
    ? Math.max(0, Math.floor(meta.page))
    : (typeof meta.number === 'number' ? Math.max(0, Math.floor(meta.number)) : normalizePageNumber(fallbackPage));

  const size = typeof meta.size === 'number' && meta.size > 0
    ? Math.floor(meta.size)
    : safeFallbackSize;

  const totalElements = typeof meta.totalElements === 'number' && meta.totalElements >= 0
    ? Math.floor(meta.totalElements)
    : Math.max(0, itemCount);

  const computedTotalPages = size > 0 ? Math.ceil(totalElements / size) : 0;
  const totalPages = typeof meta.totalPages === 'number' && meta.totalPages >= 0
    ? Math.floor(meta.totalPages)
    : computedTotalPages;

  return {
    page,
    size,
    totalElements,
    totalPages
  };
}

export function clampPageIndex(page: number, totalPages: number): number {
  if (!Number.isFinite(page) || page < 0 || totalPages <= 0) {
    return 0;
  }
  return Math.min(Math.floor(page), Math.floor(totalPages) - 1);
}
