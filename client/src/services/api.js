import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').trim().replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 45000,
});

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.code === 'ECONNABORTED') {
    return 'Request timed out. Please check your connection and try again.';
  }
  if (error?.message === 'Network Error') {
    return 'Unable to reach the server. Make sure the backend is running.';
  }
  return fallback;
}

export const authAPI = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (payload) => api.put('/users/profile', payload),
};

export const workoutAPI = {
  create: (payload) => api.post('/workouts', payload),
  list: (params) => api.get('/workouts', { params }),
  getById: (id) => api.get(`/workouts/${id}`),
  remove: (id) => api.delete(`/workouts/${id}`),
};

export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getAnalytics: () => api.get('/dashboard/analytics'),
  getInsights: () => api.get('/dashboard/insights'),
  getCalendar: (month) => api.get('/dashboard/calendar', { params: { month } }),
  getLeaderboard: () => api.get('/dashboard/leaderboard'),
};

export default api;
