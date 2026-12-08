import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  buildIncidentQueryParams,
  buildReportQueryParams,
  clampPageIndex,
  normalizePageMetadata
} from '../src/utils/pagination.ts';

test('buildIncidentQueryParams builds combined filters, sorting, defaults, and bounds', () => {
  assert.deepEqual(buildIncidentQueryParams(), {
    page: 0,
    size: DEFAULT_PAGE_SIZE,
    sortBy: 'currentPriorityScore',
    direction: 'DESC'
  });

  assert.deepEqual(
    buildIncidentQueryParams({
      page: -3,
      size: 500,
      sortBy: 'createdAt',
      direction: 'ASC',
      status: 'IN_PROGRESS',
      priorityLevel: 'HIGH',
      categoryId: 'cat-uuid-1',
      locationId: 'loc-uuid-2',
      search: '  breaker spark  '
    }),
    {
      page: 0,
      size: MAX_PAGE_SIZE,
      sortBy: 'createdAt',
      direction: 'ASC',
      status: 'IN_PROGRESS',
      priorityLevel: 'HIGH',
      categoryId: 'cat-uuid-1',
      locationId: 'loc-uuid-2',
      search: 'breaker spark'
    }
  );

  // Omits ALL sentinel and whitespace-only filters
  assert.deepEqual(
    buildIncidentQueryParams({
      page: 2,
      size: 10,
      status: 'ALL',
      priorityLevel: 'ALL',
      categoryId: 'ALL',
      locationId: 'ALL',
      search: '   '
    }),
    {
      page: 2,
      size: 10,
      sortBy: 'currentPriorityScore',
      direction: 'DESC'
    }
  );
});

test('buildReportQueryParams includes citizen filters and sort while omitting empty values', () => {
  assert.deepEqual(
    buildReportQueryParams({
      page: 1,
      size: 25,
      sortBy: 'userReportedSeverity',
      direction: 'ASC',
      status: 'LINKED',
      categoryId: 'cat-1',
      locationId: 'loc-2',
      incidentId: 'inc-9',
      search: '  hostel leak  '
    }),
    {
      page: 1,
      size: 25,
      sortBy: 'userReportedSeverity',
      direction: 'ASC',
      status: 'LINKED',
      categoryId: 'cat-1',
      locationId: 'loc-2',
      incidentId: 'inc-9',
      search: 'hostel leak'
    }
  );

  assert.deepEqual(
    buildReportQueryParams({
      status: 'ALL',
      categoryId: 'ALL',
      locationId: 'ALL',
      search: ''
    }),
    {
      page: 0,
      size: DEFAULT_PAGE_SIZE,
      sortBy: 'createdAt',
      direction: 'DESC'
    }
  );
});

test('normalizePageMetadata and clampPageIndex handle multi-page boundaries and empty results', () => {
  assert.deepEqual(
    normalizePageMetadata({ page: 1, size: 10, totalElements: 23, totalPages: 3 }, 10),
    { page: 1, size: 10, totalElements: 23, totalPages: 3 }
  );

  assert.deepEqual(
    normalizePageMetadata({ number: 2, size: 10, totalElements: 0, totalPages: 0 }, 0),
    { page: 2, size: 10, totalElements: 0, totalPages: 0 }
  );

  assert.deepEqual(normalizePageMetadata(undefined, 7, 0, 10), {
    page: 0,
    size: 10,
    totalElements: 7,
    totalPages: 1
  });

  assert.equal(clampPageIndex(-1, 3), 0);
  assert.equal(clampPageIndex(0, 3), 0);
  assert.equal(clampPageIndex(2, 3), 2);
  assert.equal(clampPageIndex(5, 3), 2);
  assert.equal(clampPageIndex(4, 0), 0);
});
