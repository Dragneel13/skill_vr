const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('skillweave_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('skillweave_token', token);
  else localStorage.removeItem('skillweave_token');
}

export async function api(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
