// Sanitize helpers - CRITICAL: all data comes from a public JSON that anyone can PR.
// We assume the JSON is untrusted and apply defensive rendering everywhere.

/** Only allow http(s) URLs. Blocks javascript:, data:, etc. */
export function safeUrl(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed, window.location.origin);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch (_) {
    return null;
  }
  return null;
}

/** Only allow tel: links with digits/+/space/dot/dash. */
export function safeTel(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (cleaned.length < 6 || cleaned.length > 20) return null;
  return 'tel:' + cleaned;
}

/** Format a phone number with spaces for display. */
export function formatPhone(raw) {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/[^\d+]/g, '');
  // Simple formatting for French numbers starting with +33 or 0
  if (digits.startsWith('+33') && digits.length === 12) {
    return `+33 ${digits.slice(3, 4)} ${digits.slice(4, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`;
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return digits.replace(/(\d{2})(?=\d)/g, '$1 ').trim();
  }
  return digits;
}

/** Coerce to safe string (truncates & keeps it a string). */
export function str(v, max = 500) {
  if (v == null) return '';
  const s = String(v);
  return s.length > max ? s.slice(0, max) + '…' : s;
}

/** Validate numeric coords. */
export function isValidCoord(lat, lng) {
  return (
    typeof lat === 'number' && typeof lng === 'number' &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180
  );
}

/** Allow only hex colors (#RGB, #RRGGBB, #RRGGBBAA) to avoid CSS injection. */
export function safeColor(c, fallback = '#3b82f6') {
  if (typeof c !== 'string') return fallback;
  return /^#[0-9a-fA-F]{3,8}$/.test(c.trim()) ? c.trim() : fallback;
}
