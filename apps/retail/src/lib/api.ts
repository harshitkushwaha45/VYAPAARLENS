import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

export const AGENCY_APP_URL =
  import.meta.env.VITE_AGENCY_URL || 'http://localhost:5173';

const ACCESS_KEY = 'vl_access_token';
const REFRESH_KEY = 'vl_refresh_token';
const BUSINESS_KEY = 'vl_active_business_id';

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
    activeBusinessId: localStorage.getItem(BUSINESS_KEY),
  };
}

export function setStoredSession(params: {
  accessToken?: string | null;
  refreshToken?: string | null;
  activeBusinessId?: string | null;
}) {
  if (params.accessToken !== undefined) {
    if (params.accessToken) localStorage.setItem(ACCESS_KEY, params.accessToken);
    else localStorage.removeItem(ACCESS_KEY);
  }
  if (params.refreshToken !== undefined) {
    if (params.refreshToken) localStorage.setItem(REFRESH_KEY, params.refreshToken);
    else localStorage.removeItem(REFRESH_KEY);
  }
  if (params.activeBusinessId !== undefined) {
    if (params.activeBusinessId) localStorage.setItem(BUSINESS_KEY, params.activeBusinessId);
    else localStorage.removeItem(BUSINESS_KEY);
  }
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const { accessToken, activeBusinessId } = getStoredTokens();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (activeBusinessId) {
    config.headers['x-business-id'] = activeBusinessId;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error?.config as
      | (typeof error.config & { _retry?: boolean; url?: string })
      | undefined;
    if (
      error?.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      const { refreshToken } = getStoredTokens();
      if (refreshToken) {
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh`, { refreshToken })
              .then((res) => {
                const { accessToken, refreshToken: nextRefresh } = res.data.data;
                setStoredSession({ accessToken, refreshToken: nextRefresh });
                return accessToken as string;
              })
              .catch(() => {
                setStoredSession({ accessToken: null, refreshToken: null, activeBusinessId: null });
                return null;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const nextToken = await refreshPromise;
          if (nextToken) {
            original.headers.Authorization = `Bearer ${nextToken}`;
            return api(original);
          }
        } catch {
          setStoredSession({ accessToken: null, refreshToken: null, activeBusinessId: null });
        }
      }
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err: unknown, fallback = 'Request failed.'): string {
  const e = err as { response?: { data?: { error?: { message?: string } } }; message?: string };
  return e?.response?.data?.error?.message || e?.message || fallback;
}
