function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function sanitizeString(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function toSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isPositiveNumber(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0;
}

function isNonNegativeInt(val) {
  const n = Number(val);
  return Number.isInteger(n) && n >= 0;
}

function isValidImageUrl(url) {
  if (!url) return true;
  return /^(\/|https?:\/\/)/i.test(url);
}

module.exports = {
  isValidEmail,
  sanitizeString,
  toSlug,
  isPositiveNumber,
  isNonNegativeInt,
  isValidImageUrl
};
