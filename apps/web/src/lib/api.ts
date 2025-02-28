import axios from 'axios';
import { getCookie } from 'cookies-next';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true, // Important for handling cookies/sessions
});

// Request interceptor for adding auth token
api.interceptors.request.use((config) => {
  const bloxswaps = getCookie('bloxswaps');

  if (bloxswaps) {
    try {
      const json = JSON.parse(bloxswaps.toString());
      config.headers.Authorization = `Bearer ${json?.accessToken ?? ''}`;
    } catch (e) {
      // Invalid cookie format
    }
  }
  return config;
});

// Response interceptor for handling errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized access
      // You might want to redirect to login or refresh token
    }
    return Promise.reject(error);
  }
);

export default api;
