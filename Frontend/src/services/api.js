import axios from 'axios';

const getApiBaseUrl = () => {
  const backendUrl = import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL;
  if (backendUrl) {
    const trimmed = backendUrl.trim().replace(/\/+$/, '');
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
  }
  return import.meta.env.PROD ? '/api' : 'http://localhost:5000/api';
};

export const API_BASE_URL = getApiBaseUrl();

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('delta_user_token');
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return config;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/google') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const storedRefreshToken = localStorage.getItem('delta_user_refresh_token');
        const refreshRes = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          storedRefreshToken ? { refreshToken: storedRefreshToken } : {},
          { withCredentials: true }
        );

        const newToken = refreshRes.data?.token;
        const newRefreshToken = refreshRes.data?.refreshToken;
        if (newToken) {
          localStorage.setItem('delta_user_token', newToken);
          if (newRefreshToken) {
            localStorage.setItem('delta_user_refresh_token', newRefreshToken);
          }
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          processQueue(null, newToken);
          return apiClient(originalRequest);
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        localStorage.removeItem('delta_user_token');
        localStorage.removeItem('delta_user_refresh_token');
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    if (error.response?.status === 401 && error.response?.data?.message?.includes('User account not found')) {
      localStorage.removeItem('delta_user_token');
    }
    return Promise.reject(error);
  }
);

const api = {
  // Authentication (Google Login + Session)
  auth: {
    googleLogin: (payload) => apiClient.post('/auth/google', payload),
    refresh: () => apiClient.post('/auth/refresh'),
    logout: () => apiClient.post('/auth/logout'),
    getMe: () => apiClient.get('/auth/me'),
  },

  // Brands
  brands: {
    getAll: () => apiClient.get('/brands', { params: { _t: Date.now() } }),
    create: (data) => apiClient.post('/brands', data),
    getById: (id) => apiClient.get(`/brands/${id}`),
    update: (id, updates) => apiClient.patch(`/brands/${id}`, updates),
    delete: (id) => apiClient.delete(`/brands/${id}`),
    getContent: (brandId, params = {}) =>
      apiClient.get(`/brands/${brandId}/content`, { params: { ...params, _t: Date.now() } }),
    getCalendars: (brandId, params = {}) =>
      apiClient.get(`/brands/${brandId}/calendars`, { params: { ...params, _t: Date.now() } }),
  },

  // Content Posts
  content: {
    create: (data) => apiClient.post('/content', data),
    update: (id, updates) => apiClient.patch(`/content/${id}`, updates),
    delete: (id) => apiClient.delete(`/content/${id}`),
  },

  // Calendars & Planning
  calendars: {
    create: (data) => apiClient.post('/calendars', data),
    getAssignments: (calendarId) => apiClient.get(`/calendars/${calendarId}/assignments`, { params: { _t: Date.now() } }),
  },

  // Assignments & Feed Reorder
  assignments: {
    getAll: (params = {}) => apiClient.get('/assignments', { params: { ...params, _t: Date.now() } }),
    schedule: (data) => apiClient.post('/assignments', data),
    reschedule: (assignmentId, data) => apiClient.patch(`/assignments/${assignmentId}`, data),
    unassign: (assignmentId) => apiClient.delete(`/assignments/${assignmentId}`),
    batchReorder: (calendarPlanId, assignmentIds) =>
      apiClient.post('/assignments/batch-reorder', { calendarPlanId, assignmentIds }),
  },

  // Google Drive URL parsing (for post media links)
  google: {
    parseDriveUrl: (url) => apiClient.post('/google/drive/parse-url', { url }),
  },

  // Public Instagram Profile Scraper & Live Sync
  instagram: {
    syncPublic: (brandId) => apiClient.post(`/instagram/sync-public/${brandId}`),
    scrapeProfile: (urlOrHandle) => apiClient.post('/instagram/scrape-profile', { url: urlOrHandle }),
  },

  // Media & Library Assets
  media: {
    upload: (file) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiClient.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
  },
  library: {
    getAll: (params) => apiClient.get('/library', { params }),
    create: (data) => apiClient.post('/library', data),
    delete: (id) => apiClient.delete(`/library/${id}`),
  },

  // Activity Logs
  activity: {
    getLogs: (params) => apiClient.get('/activity', { params }),
  },

  // Live Trends & Hugging Face AI Suggestions
  trends: {
    getLive: (params = {}) => apiClient.get('/trends/live', { params }),
    generateSuggestions: (data) => apiClient.post('/trends/suggestions', data),
  },
};

export { api, apiClient };
export default api;
