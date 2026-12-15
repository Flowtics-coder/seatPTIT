// client/src/api/seatptit.api.js
import { http } from './http.js';

export const authApi = {
  register: (payload) => http.post('/auth/register', payload),
  login: (payload) => http.post('/auth/login', payload),
  me: () => http.get('/auth/me'),
};

export const seatApi = {
  list: () => http.get('/seats'),
  detail: (code) => http.get(`/seats/${encodeURIComponent(code)}`),
};

export const bookingApi = {
  me: () => http.get('/bookings/me'),
  hold: (seatCode) => http.post('/bookings/hold', { seatCode }),
  confirmPayment: (bookingId) => http.post(`/bookings/${bookingId}/pay`),
  cancelHold: (bookingId, mode = 'cancel') =>
    http.post(`/bookings/${bookingId}/cancel`, { mode }),
  checkout: (bookingId) => http.post(`/bookings/${bookingId}/checkout`),
};

export const receptionistApi = {
  dashboard: (q = '') =>
    http.get('/receptionist/dashboard', { params: q ? { q } : undefined }),
  checkoutById: (bookingId) => http.post(`/receptionist/checkout/${bookingId}`),
  checkoutByCode: (code) => http.post('/receptionist/checkout-by-code', { code }),
  unbanUser: (userId) => http.post(`/receptionist/users/${userId}/unban`),
};

export const adminApi = {
  overview: () => http.get('/admin/overview'),
  updateSeat: (code, payload) =>
    http.patch(`/admin/seats/${encodeURIComponent(code)}`, payload),
  listUsers: (params = {}) => http.get('/admin/users', { params }),
  updateUserRole: (userId, role) =>
    http.patch(`/admin/users/${userId}/role`, { role }),
};
