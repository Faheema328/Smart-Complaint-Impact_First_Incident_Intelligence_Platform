import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REGISTRATION_RULES,
  validateAndBuildRegistrationPayload,
  validateAndNormalizeLoginPayload
} from '../src/utils/authValidation.ts';

test('uses provided non-campus email without synthesizing @campus.edu', () => {
  const result = validateAndBuildRegistrationPayload({
    fullName: '  Alice Rivera  ',
    email: '  Alice.Rivera+citizen@Gmail.COM ',
    password: 'Password123',
    confirmPassword: 'Password123'
  });

  assert.equal(result.valid, true);
  assert.equal(result.error, null);
  assert.deepEqual(result.payload, {
    fullName: 'Alice Rivera',
    email: 'alice.rivera+citizen@gmail.com',
    username: 'alice.rivera+citizen@gmail.com',
    password: 'Password123'
  });
});

test('keeps distinct emails for two citizens sharing the same name', () => {
  const first = validateAndBuildRegistrationPayload({
    fullName: 'John Doe',
    email: 'john.one@example.com',
    password: 'SecretPassword1',
    confirmPassword: 'SecretPassword1'
  });
  const second = validateAndBuildRegistrationPayload({
    fullName: 'John Doe',
    email: 'john.two@example.org',
    password: 'SecretPassword2',
    confirmPassword: 'SecretPassword2'
  });

  assert.equal(first.valid, true);
  assert.equal(second.valid, true);
  assert.equal(first.payload?.email, 'john.one@example.com');
  assert.equal(second.payload?.email, 'john.two@example.org');
  assert.notEqual(first.payload?.email, second.payload?.email);
});

test('rejects missing, malformed, and oversized emails', () => {
  const invalidEmails = [
    '',
    '   ',
    'plainname',
    'user@',
    '@example.com',
    'user@localhost',
    'user..name@example.com',
    'user name@example.com',
    `${'a'.repeat(90)}@example.com` // 102 chars > 100
  ];

  for (const badEmail of invalidEmails) {
    const result = validateAndBuildRegistrationPayload({
      fullName: 'Valid User',
      email: badEmail,
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    assert.equal(result.valid, false, `Expected "${badEmail}" to be rejected`);
    assert.ok(result.error);
    assert.equal(result.payload, null);
  }

  // Boundary: exact 100-char email is valid
  const exactMaxEmail = `${'a'.repeat(88)}@example.com`;
  assert.equal(exactMaxEmail.length, REGISTRATION_RULES.EMAIL_MAX_LENGTH);
  const boundaryResult = validateAndBuildRegistrationPayload({
    fullName: 'Valid User',
    email: exactMaxEmail,
    password: 'Password123',
    confirmPassword: 'Password123'
  });
  assert.equal(boundaryResult.valid, true);
});

test('enforces RegisterRequest full name bounds (2-100 trimmed characters)', () => {
  for (const badName of ['', '   ', 'A', ' A ', 'X'.repeat(101)]) {
    const result = validateAndBuildRegistrationPayload({
      fullName: badName,
      email: 'citizen@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    assert.equal(result.valid, false);
    assert.equal(result.payload, null);
  }

  for (const goodName of ['Jo', 'Y'.repeat(100)]) {
    const result = validateAndBuildRegistrationPayload({
      fullName: goodName,
      email: 'citizen@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    assert.equal(result.valid, true);
  }
});

test('enforces RegisterRequest password bounds (6-100 non-blank characters) and confirmation match', () => {
  for (const badPassword of ['', '      ', '12345', 'P'.repeat(101)]) {
    const result = validateAndBuildRegistrationPayload({
      fullName: 'Valid User',
      email: 'citizen@example.com',
      password: badPassword,
      confirmPassword: badPassword
    });
    assert.equal(result.valid, false);
    assert.equal(result.payload, null);
  }

  for (const goodPassword of ['123456', 'P'.repeat(100)]) {
    const result = validateAndBuildRegistrationPayload({
      fullName: 'Valid User',
      email: 'citizen@example.com',
      password: goodPassword,
      confirmPassword: goodPassword
    });
    assert.equal(result.valid, true);
    assert.equal(result.payload?.password, goodPassword);
  }

  const mismatch = validateAndBuildRegistrationPayload({
    fullName: 'Valid User',
    email: 'citizen@example.com',
    password: 'Password123',
    confirmPassword: 'Password124'
  });
  assert.equal(mismatch.valid, false);
  assert.match(mismatch.error ?? '', /do not match/i);
});

test('enforces email-only citizen sign-in without synthesizing @campus.edu and preserves staff ingress handles', () => {
  const validCitizen = validateAndNormalizeLoginPayload({
    identifier: '  Citizen.One@Gmail.COM ',
    password: 'Password123',
    isOperationsIngress: false
  });
  assert.deepEqual(validCitizen, {
    valid: true,
    error: null,
    payload: {
      username: 'citizen.one@gmail.com',
      email: 'citizen.one@gmail.com'
    }
  });

  // Citizen bare name must be rejected rather than auto-suffixed with @campus.edu
  for (const bareCitizenInput of ['alice', 'john.doe', 'operator1', 'invalid@']) {
    const rejected = validateAndNormalizeLoginPayload({
      identifier: bareCitizenInput,
      password: 'Password123',
      isOperationsIngress: false
    });
    assert.equal(rejected.valid, false);
    assert.equal(rejected.payload, null);
    assert.ok((rejected.error ?? '').length > 0);
  }

  // Operations ingress preserves staff handle convenience while accepting full staff email
  const staffHandle = validateAndNormalizeLoginPayload({
    identifier: ' admin ',
    password: 'AdminPassword',
    isOperationsIngress: true
  });
  assert.deepEqual(staffHandle, {
    valid: true,
    error: null,
    payload: {
      username: 'admin@smartcomplaint.com',
      email: 'admin@smartcomplaint.com'
    }
  });

  const staffFullEmail = validateAndNormalizeLoginPayload({
    identifier: 'Ops.Lead@smartcomplaint.com',
    password: 'OpsPassword',
    isOperationsIngress: true
  });
  assert.deepEqual(staffFullEmail, {
    valid: true,
    error: null,
    payload: {
      username: 'ops.lead@smartcomplaint.com',
      email: 'ops.lead@smartcomplaint.com'
    }
  });

  const missingPassword = validateAndNormalizeLoginPayload({
    identifier: 'citizen@example.com',
    password: '',
    isOperationsIngress: false
  });
  assert.equal(missingPassword.valid, false);
  assert.equal(missingPassword.payload, null);
});
