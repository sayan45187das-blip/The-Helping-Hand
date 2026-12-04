const TOKEN_KEY = 'helping_hand_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function authHeaders(extra = {}) {
  const token = getToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function apiFetch(path, options = {}) {
  const headers = authHeaders({
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  });

  const res = await fetch(path, { ...options, headers });
  return parse(res);
}

// Multipart upload (files). Do not set Content-Type: the browser adds the boundary.
export async function apiUpload(path, formData, options = {}) {
  const res = await fetch(path, {
    ...options,
    method: options.method || 'POST',
    headers: authHeaders(options.headers || {}),
    body: formData,
  });
  return parse(res);
}

// Downloads an authenticated file and saves it with the given filename.
export async function apiDownload(path, filename) {
  const res = await fetch(path, { headers: authHeaders() });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Download failed.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'download';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function fileUrl(path) {
  return path || '';
}
