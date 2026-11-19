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
    const token = localStorage.getItem('agency_token');
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const rawStore =
      localStorage.getItem('delta_content_manager_store_v5') ||
      localStorage.getItem('delta_content_manager_store_v4');
    if (rawStore) {
      const parsed = JSON.parse(rawStore);
      const agencyId = parsed?.state?.currentAgency?.agencyId || parsed?.state?.agency?.agencyId;
      if (agencyId) {
        config.headers['x-agency-id'] = agencyId;
      }
    }
  } catch (e) {}
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.response?.data?.message?.includes('User account not found')) {
      localStorage.removeItem('agency_token');
    }
    return Promise.reject(error);
  }
);

const api = {
  // Authentication
  auth: {
    register: (data) => apiClient.post('/auth/register', data),
    login: (credentials) => apiClient.post('/auth/login', credentials),
    logout: () => apiClient.post('/auth/logout'),
    getMe: () => apiClient.get('/auth/me'),
  },

  // Brands
  brands: {
    getAll: (organizationId) =>
      apiClient.get('/brands', { params: { organizationId, _t: Date.now() } }),
    create: (data) => apiClient.post('/brands', data),
    getById: (id) => apiClient.get(`/brands/${id}`),
    update: (id, updates) => apiClient.patch(`/brands/${id}`, updates),
    delete: (id) => apiClient.delete(`/brands/${id}`),
    getContent: (brandId, params = {}) =>
      apiClient.get(`/brands/${brandId}/content`, { params: { ...params, _t: Date.now() } }),
    getUnscheduled: (brandId, planId) =>
      apiClient.get(`/brands/${brandId}/content/unscheduled`, { params: { planId, _t: Date.now() } }),
    getCalendars: (brandId, params = {}) =>
      apiClient.get(`/brands/${brandId}/calendars`, { params: { ...params, _t: Date.now() } }),
  },

  // Content Deliverables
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

  // Google APIs (Drive + Sheets)
  google: {
    parseDriveUrl: (url) => apiClient.post('/google/drive/parse-url', { url }),
    exportSheets: (calendarPlanId) => apiClient.get(`/google/sheets/export/${calendarPlanId}`),
    importSheets: (payload) => apiClient.post('/google/sheets/import', payload),
    testConnection: (data) => apiClient.post('/google/sheets/test-connection', data),
    testSheetConnection: (data) => apiClient.post('/google/sheets/test-connection', data),
    autoSync: (data) => apiClient.post('/google/sheets/auto-sync', data),
    write: (data) => apiClient.post('/google/sheets/write', data),
    tabs: (data) => apiClient.post('/google/sheets/tabs', data),
    pull: (data) => apiClient.post('/google/sheets/pull', data),
    push: (data) => apiClient.post('/google/sheets/push', data),
  },

  // Public Instagram Sync & Insights
  instagram: {
    syncPublic: (brandId) => apiClient.post(`/instagram/sync-public/${brandId}`),
    scrapeProfile: (urlOrHandle) => apiClient.post('/instagram/scrape-profile', { url: urlOrHandle }),
  },

  // Team & Memberships
  team: {
    getAll: (organizationId) => apiClient.get('/memberships', { params: { organizationId } }),
    invite: (data) => apiClient.post('/memberships/invite', data),
    update: (id, data) => apiClient.patch(`/memberships/${id}`, data),
    updateRole: (id, data) => apiClient.patch(`/memberships/${id}`, data),
    remove: (id) => apiClient.delete(`/memberships/${id}`),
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

  // Super Admin Management
  admin: {
    login: (credentials) => apiClient.post('/admin/login', credentials),
    getAgencies: () => apiClient.get('/admin/agencies'),
    createAgency: (data) => apiClient.post('/admin/agencies', data),
    updateAgency: (id, data) => apiClient.patch(`/admin/agencies/${id}`, data),
    deleteAgency: (id) => apiClient.delete(`/admin/agencies/${id}`),
  },

  // Agency Owner & Team Portal
  agency: {
    login: (credentials) => apiClient.post('/agencies/login', credentials),
    getTeamMembers: (agencyId) => apiClient.get(`/agencies/${agencyId}/team`),
    addTeamMember: (agencyId, data) => apiClient.post(`/agencies/${agencyId}/team`, data),
    updateTeamMember: (agencyId, memberId, data) =>
      apiClient.patch(`/agencies/${agencyId}/team/${memberId}`, data),
    removeTeamMember: (agencyId, memberId) =>
      apiClient.delete(`/agencies/${agencyId}/team/${memberId}`),
  },
};

export { api, apiClient };
export default api;
