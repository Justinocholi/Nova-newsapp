const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(error?.error || `Request failed (HTTP ${response.status})`, response.status);
  }
  return response.json();
}

export const api = {
  get: <T>(endpoint: string, token?: string) => request<T>(endpoint, { token }),
  post: <T>(endpoint: string, body?: unknown, token?: string) => request<T>(endpoint, { method: 'POST', body, token }),
  put: <T>(endpoint: string, body?: unknown, token?: string) => request<T>(endpoint, { method: 'PUT', body, token }),
  delete: <T>(endpoint: string, token?: string) => request<T>(endpoint, { method: 'DELETE', token }),
};

export default api;
