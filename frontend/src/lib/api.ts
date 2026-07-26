const ACCESS_TOKEN_KEY = 'omnimind_access_token';
const REFRESH_TOKEN_KEY = 'omnimind_refresh_token';

export const tokens = {
  getAccess: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  set: (access: string, refresh: string) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, access);
    localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};

export async function apiRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<any> {
  const url = endpoint.startsWith('/api') ? endpoint : `/api/v1${endpoint}`;
  const headers = new Headers(options.headers || {});

  const token = tokens.getAccess();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const activeOrgId = localStorage.getItem('omnimind_active_org_id');
  if (activeOrgId) {
    headers.set('x-tenant-id', activeOrgId);
  }

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...options, headers });

  // Handle Token Expiration and Refresh
  if (response.status === 401 && tokens.getRefresh()) {
    try {
      const refreshResponse = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.getRefresh() }),
      });

      if (refreshResponse.ok) {
        const refreshData = await refreshResponse.json();
        const { accessToken, refreshToken } = refreshData.data;
        tokens.set(accessToken, refreshToken);

        // Retry the original request with the new token
        headers.set('Authorization', `Bearer ${accessToken}`);
        const retryResponse = await fetch(url, { ...options, headers });
        if (!retryResponse.ok) {
          throw new Error('API request failed after refresh');
        }
        return await retryResponse.json();
      } else {
        // Invalidate tokens if refresh fails
        tokens.clear();
        window.location.href = '/login';
      }
    } catch (err) {
      tokens.clear();
      window.location.href = '/login';
      throw err;
    }
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || 'Something went wrong');
  }

  // Return full response for stream contents
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('text/event-stream')) {
    return response;
  }

  return await response.json();
}
