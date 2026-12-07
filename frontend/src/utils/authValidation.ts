import type { RegisterPayload } from '../types';

export const REGISTRATION_RULES = {
  FULL_NAME_MIN_LENGTH: 2,
  FULL_NAME_MAX_LENGTH: 100,
  EMAIL_MAX_LENGTH: 100,
  PASSWORD_MIN_LENGTH: 6,
  PASSWORD_MAX_LENGTH: 100
} as const;

const EMAIL_PATTERN =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export interface RegistrationFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface RegistrationValidationResult {
  valid: boolean;
  error: string | null;
  payload: RegisterPayload | null;
}

/**
 * Validates citizen registration fields against backend RegisterRequest constraints
 * and builds the normalized registration request payload using the caller's real email.
 */
export function validateAndBuildRegistrationPayload(
  values: RegistrationFormValues
): RegistrationValidationResult {
  const cleanName = values.fullName.trim();
  if (!cleanName) {
    return { valid: false, error: 'Full name is required.', payload: null };
  }
  if (
    cleanName.length < REGISTRATION_RULES.FULL_NAME_MIN_LENGTH ||
    cleanName.length > REGISTRATION_RULES.FULL_NAME_MAX_LENGTH
  ) {
    return {
      valid: false,
      error: `Full name must be between ${REGISTRATION_RULES.FULL_NAME_MIN_LENGTH} and ${REGISTRATION_RULES.FULL_NAME_MAX_LENGTH} characters.`,
      payload: null
    };
  }

  const cleanEmail = values.email.trim().toLowerCase();
  if (!cleanEmail) {
    return { valid: false, error: 'Email is required.', payload: null };
  }
  if (cleanEmail.length > REGISTRATION_RULES.EMAIL_MAX_LENGTH) {
    return {
      valid: false,
      error: `Email cannot exceed ${REGISTRATION_RULES.EMAIL_MAX_LENGTH} characters.`,
      payload: null
    };
  }
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { valid: false, error: 'Email must be valid.', payload: null };
  }

  const rawPassword = values.password ?? '';
  if (!rawPassword.trim()) {
    return { valid: false, error: 'Password is required.', payload: null };
  }
  if (
    rawPassword.length < REGISTRATION_RULES.PASSWORD_MIN_LENGTH ||
    rawPassword.length > REGISTRATION_RULES.PASSWORD_MAX_LENGTH
  ) {
    return {
      valid: false,
      error: `Password must be between ${REGISTRATION_RULES.PASSWORD_MIN_LENGTH} and ${REGISTRATION_RULES.PASSWORD_MAX_LENGTH} characters.`,
      payload: null
    };
  }

  if (rawPassword !== (values.confirmPassword ?? '')) {
    return {
      valid: false,
      error: 'Passwords do not match. Please re-enter your password.',
      payload: null
    };
  }

  return {
    valid: true,
    error: null,
    payload: {
      fullName: cleanName,
      email: cleanEmail,
      username: cleanEmail,
      password: rawPassword
    }
  };
}
