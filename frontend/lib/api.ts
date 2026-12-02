const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  if (window.location.hash && window.location.hash.startsWith('#token=')) {
    const token = decodeURIComponent(window.location.hash.slice('#token='.length));
    if (token) {
      localStorage.setItem('friday_token', token);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      return token;
    }
  }
  return localStorage.getItem('friday_token');
}

export async function fetchApi<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  if (endpoint === '/auth/logout' && typeof window !== 'undefined') {
    localStorage.removeItem('friday_token');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include', // Ensure cookies are sent with requests
  });

  if (!res.ok) {
    let errorMsg = `HTTP Error ${res.status}`;
    try {
      const data = await res.json();
      errorMsg = data.message || data.error || errorMsg;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  return res.json();
}

export const api = {
  get: <T = any>(url: string) => fetchApi<T>(url, { method: 'GET' }),
  post: <T = any>(url: string, body?: any) =>
    fetchApi<T>(url, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T = any>(url: string, body?: any) =>
    fetchApi<T>(url, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  patch: <T = any>(url: string, body?: any) =>
    fetchApi<T>(url, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  delete: <T = any>(url: string) => fetchApi<T>(url, { method: 'DELETE' }),
};
