// Simple in-memory sliding window limiter. Good enough for a single-process app.
const buckets = new Map();

export function rateLimit({ windowMs = 60_000, max = 30, message = 'Too many requests. Please slow down.' } = {}) {
  return (req, res, next) => {
    const key = `${req.baseUrl}${req.path}:${req.user?.id ?? req.ip}`;
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);

    if (hits.length >= max) {
      const retryAfter = Math.ceil((windowMs - (now - hits[0])) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ error: message, retryAfter });
    }

    hits.push(now);
    buckets.set(key, hits);
    next();
  };
}

// Keep the map from growing forever.
setInterval(() => {
  const now = Date.now();
  for (const [key, hits] of buckets) {
    const fresh = hits.filter((t) => now - t < 15 * 60_000);
    if (fresh.length) buckets.set(key, fresh);
    else buckets.delete(key);
  }
}, 10 * 60_000).unref?.();
