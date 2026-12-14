// client/src/api/http.js
import axios from 'axios';

const TOKEN_KEY = 'seatptit_token';

export const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

// Gắn JWT vào mọi request
http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Trả về nguyên envelope { data, meta? }. Lỗi ném ra: { status, code, message, details }
http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status ?? 0;
    const payload = error.response?.data?.error;
    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('seatptit:unauthorized'));
    }
    return Promise.reject({
      status,
      code: payload?.code ?? 'NETWORK_ERROR',
      message: payload?.message ?? 'Không thể kết nối tới máy chủ',
      details: payload?.details,
    });
  }
);
