export function fail(res, err, message = 'Request failed.') {
  console.error(message, err?.message || err);
  if (res.headersSent) return;
  return res.status(500).json({ error: message });
}

export function text(value, max = 2000) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, max);
}

export function int(value, fallback = 0) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ''));
}
