/**
 * Validation utilities for forms and user inputs
 */

export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  // RFC 5322 compliant regex simplified for real-world usage
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  return emailRegex.test(email.trim());
}

export function isValidPhone(phone) {
  if (!phone || typeof phone !== 'string') return false;
  // Indian 10-digit mobile number format
  const phoneRegex = /^[6-9]\d{9}$/;
  return phoneRegex.test(phone.trim().replace(/\D/g, ''));
}

export function sanitizeText(str) {
  if (typeof str !== 'string') return '';
  return str.trim();
}
