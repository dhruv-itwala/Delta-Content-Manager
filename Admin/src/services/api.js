import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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

