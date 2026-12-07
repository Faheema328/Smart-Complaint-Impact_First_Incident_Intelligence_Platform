import test from 'node:test';
import assert from 'node:assert/strict';
import { parseApiError } from '../src/utils/apiError.ts';
import { evaluateIncidentSla } from '../src/utils/slaEngine.ts';

test('parseApiError handles timeouts, rate limits, auth failures, and sanitized backend details', () => {
  assert.equal(
    parseApiError({ code: 'ECONNABORTED', message: 'timeout of 60000ms exceeded' }),
    'Request timed out while waiting for the server. Please try again.'
  );

  assert.equal(
    parseApiError({ code: 'ERR_NETWORK', message: 'Network Error' }),
    'Unable to connect to the server. Please check your network connection.'
  );

  assert.equal(
    parseApiError({ response: { status: 401 } }),
    'Authentication failed. Please check your credentials or log in again.'
  );

  assert.equal(
    parseApiError({ response: { status: 403 } }),
    'Access denied. You do not have permission to perform this action.'
  );

  assert.equal(
    parseApiError({
      response: {
        status: 429,
        data: { error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many authentication attempts. Please try again later.' } }
      }
    }),
    'Too many authentication attempts. Please try again later.'
  );

  assert.equal(
    parseApiError({ response: { status: 429, data: {} } }),
    'Too many requests. Please wait a moment and try again.'
  );

  assert.equal(
    parseApiError({
      response: {
        status: 400,
        data: {
          error: {
            message: 'Validation failed',
            details: ['Field must not be blank', 'at com.smartcomplaint.InternalClass(File.java:10)']
          }
        }
      }
    }),
    'Field must not be blank'
  );
});

test('evaluateIncidentSla treats CLOSED and RESOLVED as completed and flags breached active incidents', () => {
  const createdTwoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  const resolvedOneHourLater = new Date(new Date(createdTwoHoursAgo).getTime() + 1 * 3600 * 1000).toISOString();

  const closedResult = evaluateIncidentSla(createdTwoHoursAgo, 'CRITICAL', 'CLOSED', resolvedOneHourLater);
  assert.equal(closedResult.status, 'RESOLVED_MET_SLA');
  assert.equal(closedResult.isOverdue, false);
  assert.equal(closedResult.badgeLabel, 'MET SLA');

  const breachedStart = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
  const activeCritical = evaluateIncidentSla(breachedStart, 'CRITICAL', 'IN_PROGRESS', null);
  assert.equal(activeCritical.status, 'BREACHED');
  assert.equal(activeCritical.isOverdue, true);

  const missingTs = evaluateIncidentSla(null, 'HIGH', 'REPORTED', null);
  assert.equal(missingTs.status, 'UNAVAILABLE');
  assert.equal(missingTs.isOverdue, false);
});
