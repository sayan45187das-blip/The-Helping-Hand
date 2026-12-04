// Supabase (PostgREST) client for the API server.
// Uses plain fetch so the server needs no extra dependency.

// Credentials come from the environment (see server/.env.example). No project URL or
// key is hardcoded, so this repository never ships a real Supabase project's details.
export const SUPABASE_URL = process.env.SUPABASE_URL || '';

export const SUPABASE_KEY = process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || '';

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error(
    'SUPABASE_URL and SUPABASE_KEY must be set (copy server/.env.example to server/.env).'
  );
}

const REST_URL = `${SUPABASE_URL}/rest/v1`;

/**
 * Call the Supabase REST API.
 * path is a PostgREST path such as `users?select=*&id=eq.1`.
 * Resolves with { data, error, count } and never throws for HTTP errors.
 */
export async function sb(path, { method = 'GET', body, count = false, prefer } = {}) {
  const prefers = [];
  if (prefer) prefers.push(prefer);
  if (method !== 'GET' && method !== 'HEAD' && !prefers.some((p) => p.includes('return='))) {
    prefers.push('return=representation');
  }
  if (count) prefers.push('count=exact');

  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
  };
  // Row level security only opens the tables for requests carrying this header.
  // The value never reaches the browser; it is read from the server environment.
  if (process.env.DB_GATEWAY_SECRET) {
    headers['x-app-gateway'] = process.env.DB_GATEWAY_SECRET;
  }
  if (prefers.length) headers.Prefer = prefers.join(',');

  let res;
  try {
    res = await fetch(`${REST_URL}/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    return { data: null, error: { message: err.message || 'Supabase request failed' }, count: 0 };
  }

  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    return {
      data: null,
      error: {
        message: (parsed && parsed.message) || res.statusText || `HTTP ${res.status}`,
        code: parsed && parsed.code,
        details: parsed && parsed.details,
      },
      count: 0,
    };
  }

  let total = null;
  const range = res.headers.get('content-range');
  if (range && range.includes('/')) {
    const value = range.split('/')[1];
    if (value && value !== '*') total = Number(value);
  }

  return {
    data: parsed,
    error: null,
    count: total ?? (Array.isArray(parsed) ? parsed.length : 0),
  };
}

// Fails loudly at boot when the Supabase project is unreachable.
export async function checkDbConnection() {
  const { error } = await sb('users?select=id&limit=1');
  if (error) throw new Error(`Supabase connection failed: ${error.message}`);
}
