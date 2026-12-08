import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCitizenMetrics,
  isLinkedReportTarget,
  normalizeCitizenReport,
  resolveCitizenResolutionProof,
  resolveDrawerPriority
} from '../src/utils/citizenTracking.ts';
import { formatIncidentId } from '../src/utils/formatters.ts';

test('normalizes linked ReportResponse using real incident status and priority instead of LINKED / LOW (0.0)', () => {
  const normalized = normalizeCitizenReport({
    id: 'rep-1111',
    title: 'Main Block Power Outage',
    description: 'Entire 2nd floor lost power',
    category: { id: 'cat-1', name: 'Electrical' },
    location: { id: 'loc-1', name: 'Main Block' },
    estimatedAffectedPeople: 120,
    status: 'LINKED',
    incidentId: '98765432-aaaa-bbbb-cccc-1234567890ab',
    incidentDisplayId: 'INC-014',
    incidentStatus: 'IN_PROGRESS',
    priorityScore: 81.4,
    priorityLevel: 'CRITICAL',
    createdAt: '2026-12-07T08:00:00Z'
  });

  assert.equal(normalized.hasLinkedIncident, true);
  assert.equal(isLinkedReportTarget(normalized), true);
  assert.equal(normalized.id, '98765432-aaaa-bbbb-cccc-1234567890ab');
  assert.equal(normalized.reportId, 'rep-1111');
  assert.equal(normalized.displayId, 'INC-014');
  assert.equal(normalized.currentStatus, 'IN_PROGRESS');
  assert.equal(normalized.status, 'IN_PROGRESS');
  assert.equal(normalized.priorityScore, 81.4);
  assert.equal(normalized.priorityLevel, 'CRITICAL');
  assert.equal(formatIncidentId(normalized), 'INC-014');
});

test('handles unlinked SUBMITTED and DISMISSED reports without fabricating incident IDs, statuses, or LOW (0.0)', () => {
  const submitted = normalizeCitizenReport({
    id: 'abcdef12-3456-7890-abcd-ef1234567890',
    title: 'Pending Bus Shelter Light',
    description: 'Flickering bulb near north gate',
    category: { id: 'cat-1', name: 'Electrical' },
    location: { id: 'loc-2', name: 'North Gate' },
    estimatedAffectedPeople: 15,
    status: 'SUBMITTED',
    incidentId: null,
    incidentDisplayId: null,
    incidentStatus: null,
    priorityScore: null,
    priorityLevel: null
  });

  assert.equal(submitted.hasLinkedIncident, false);
  assert.equal(isLinkedReportTarget(submitted), false);
  assert.equal(submitted.incidentId, null);
  assert.equal(submitted.currentStatus, 'SUBMITTED');
  assert.equal(submitted.priorityScore, null);
  assert.equal(submitted.priorityLevel, null);
  assert.equal(formatIncidentId(submitted), 'RPT-ABCDEF12');

  const dismissed = normalizeCitizenReport({
    id: '11223344-5566-7788-99aa-bbccddeeff00',
    title: 'Spam Test Report',
    description: 'Duplicate noise',
    status: 'DISMISSED',
    incidentId: null,
    incidentStatus: null,
    priorityScore: null,
    priorityLevel: null
  });

  assert.equal(dismissed.hasLinkedIncident, false);
  assert.equal(dismissed.currentStatus, 'DISMISSED');
  assert.equal(dismissed.priorityScore, null);
  assert.equal(dismissed.priorityLevel, null);
});

test('calculates citizen KPI counters accurately across linked and unlinked statuses', () => {
  const items = [
    normalizeCitizenReport({
      id: 'r1',
      incidentId: 'i1',
      status: 'LINKED',
      incidentStatus: 'REPORTED',
      priorityScore: 55.0,
      priorityLevel: 'MEDIUM'
    }),
    normalizeCitizenReport({
      id: 'r2',
      incidentId: 'i2',
      status: 'LINKED',
      incidentStatus: 'TRIAGED',
      priorityScore: 68.0,
      priorityLevel: 'HIGH'
    }),
    normalizeCitizenReport({
      id: 'r3',
      incidentId: 'i3',
      status: 'LINKED',
      incidentStatus: 'ASSIGNED',
      priorityScore: 72.0,
      priorityLevel: 'HIGH'
    }),
    normalizeCitizenReport({
      id: 'r4',
      incidentId: 'i4',
      status: 'LINKED',
      incidentStatus: 'IN_PROGRESS',
      priorityScore: 86.0,
      priorityLevel: 'CRITICAL'
    }),
    normalizeCitizenReport({
      id: 'r5',
      incidentId: 'i5',
      status: 'LINKED',
      incidentStatus: 'RESOLVED',
      priorityScore: 40.0,
      priorityLevel: 'LOW'
    }),
    normalizeCitizenReport({
      id: 'r6',
      incidentId: 'i6',
      status: 'LINKED',
      incidentStatus: 'CLOSED',
      priorityScore: 30.0,
      priorityLevel: 'LOW'
    }),
    normalizeCitizenReport({
      id: 'r7',
      incidentId: null,
      status: 'SUBMITTED',
      incidentStatus: null,
      priorityScore: null,
      priorityLevel: null
    }),
    normalizeCitizenReport({
      id: 'r8',
      incidentId: null,
      status: 'DISMISSED',
      incidentStatus: null,
      priorityScore: null,
      priorityLevel: null
    })
  ];

  const metrics = calculateCitizenMetrics(items);
  assert.deepEqual(metrics, {
    total: 8,
    investigating: 4,
    resolved: 2
  });
});

test('resolveDrawerPriority prioritizes detail.currentPriority and keeps unlinked reports pending', () => {
  const linkedTarget = normalizeCitizenReport({
    id: 'r1',
    incidentId: 'i1',
    status: 'LINKED',
    incidentStatus: 'ASSIGNED',
    priorityScore: 52.0,
    priorityLevel: 'MEDIUM'
  });

  const fromDetail = resolveDrawerPriority(
    {
      id: 'i1',
      title: 'Leak',
      description: 'Pipe leak',
      categoryId: 'c1',
      locationId: 'l1',
      priorityScore: 84.2,
      priorityLevel: 'CRITICAL',
      currentStatus: 'IN_PROGRESS',
      currentPriority: {
        incidentId: 'i1',
        finalScore: 84.2,
        priorityLevel: 'CRITICAL'
      }
    },
    linkedTarget
  );
  assert.deepEqual(fromDetail, {
    pending: false,
    score: 84.2,
    level: 'CRITICAL'
  });

  const beforeDetailLoaded = resolveDrawerPriority(null, linkedTarget);
  assert.deepEqual(beforeDetailLoaded, {
    pending: false,
    score: 52.0,
    level: 'MEDIUM'
  });

  const unlinkedTarget = normalizeCitizenReport({
    id: 'r2',
    incidentId: null,
    status: 'SUBMITTED',
    incidentStatus: null,
    priorityScore: null,
    priorityLevel: null
  });
  const unlinkedDrawer = resolveDrawerPriority(null, unlinkedTarget);
  assert.deepEqual(unlinkedDrawer, {
    pending: true,
    score: null,
    level: null
  });
});

test('resolves citizen resolution proof from uploaded attachment URL, fallback attachment, and blocks internal storage leaks', () => {
  const attachments = [
    {
      id: 'att-901',
      incidentId: 'inc-1',
      fileName: 'fixed-breaker.jpg',
      contentType: 'image/jpeg',
      description: 'Resolution proof photo',
      downloadUrl: '/api/v1/attachments/att-901/download',
      createdAt: '2026-12-08T00:00:00Z'
    }
  ];

  // Matches attachment ID inside resolutionRecord.proofImageUrl
  const fromDownloadUrl = resolveCitizenResolutionProof(
    {
      id: 'inc-1',
      title: 'Outage',
      description: 'Fixed',
      categoryId: 'c1',
      locationId: 'l1',
      priorityScore: 80,
      priorityLevel: 'HIGH',
      currentStatus: 'RESOLVED',
      resolutionRecord: {
        resolutionSummary: 'Breaker replaced',
        proofImageUrl: '/api/v1/attachments/att-901/download'
      }
    },
    attachments
  );
  assert.deepEqual(fromDownloadUrl, {
    kind: 'attachment',
    attachmentId: 'att-901',
    label: 'fixed-breaker.jpg',
    attachment: attachments[0]
  });

  // Blocks raw Supabase/S3 storage URL and falls back to uploaded proof attachment
  const blockedPrivateStorage = resolveCitizenResolutionProof(
    {
      id: 'inc-1',
      title: 'Outage',
      description: 'Fixed',
      categoryId: 'c1',
      locationId: 'l1',
      priorityScore: 80,
      priorityLevel: 'HIGH',
      currentStatus: 'RESOLVED',
      resolutionRecord: {
        resolutionSummary: 'Breaker replaced',
        proofImageUrl: 'https://demo.storage.supabase.co/storage/v1/s3/private-bucket/proof.jpg'
      }
    },
    attachments
  );
  assert.deepEqual(blockedPrivateStorage, {
    kind: 'attachment',
    attachmentId: 'att-901',
    label: 'fixed-breaker.jpg',
    attachment: attachments[0]
  });

  // Allows safe external https URL when no internal storage leak exists
  const safeExternal = resolveCitizenResolutionProof(
    {
      id: 'inc-1',
      title: 'Outage',
      description: 'Fixed',
      categoryId: 'c1',
      locationId: 'l1',
      priorityScore: 80,
      priorityLevel: 'HIGH',
      currentStatus: 'RESOLVED',
      resolutionRecord: {
        resolutionSummary: 'Breaker replaced',
        proofImageUrl: 'https://portal.campus.edu/reports/proof-123.jpg'
      }
    },
    []
  );
  assert.deepEqual(safeExternal, {
    kind: 'external',
    url: 'https://portal.campus.edu/reports/proof-123.jpg'
  });

  // Cleanly reports none when no proof exists or private URL has no safe fallback attachment
  assert.deepEqual(resolveCitizenResolutionProof(null, []), { kind: 'none' });
  assert.deepEqual(
    resolveCitizenResolutionProof(
      {
        id: 'inc-1',
        title: 'Outage',
        description: 'Fixed',
        categoryId: 'c1',
        locationId: 'l1',
        priorityScore: 80,
        priorityLevel: 'HIGH',
        currentStatus: 'RESOLVED',
        resolutionRecord: {
          resolutionSummary: 'Done',
          proofImageUrl: 's3://internal-bucket/secret.png'
        }
      },
      []
    ),
    { kind: 'none' }
  );
});
