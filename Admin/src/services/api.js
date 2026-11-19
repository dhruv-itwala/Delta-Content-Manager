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

export const api = {
  admin: {
    login: (credentials) => apiClient.post('/admin/login', credentials),
    getAgencies: () => apiClient.get('/admin/agencies'),
    createAgency: (data) => apiClient.post('/admin/agencies', data),
    updateAgency: (id, data) => apiClient.patch(`/admin/agencies/${id}`, data),
    deleteAgency: (id) => apiClient.delete(`/admin/agencies/${id}`),
  },
};

export default apiClient;

