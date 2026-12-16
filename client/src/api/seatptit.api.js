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
  smartFind: (params = {}) => http.get('/seats/smart-find', { params }),
};

export const bookingApi = {
  me: () => http.get('/bookings/me'),
  hold: (seatCode) => http.post('/bookings/hold', { seatCode }),
  confirmPayment: (bookingId, plannedHours) =>
    http.post(`/bookings/${bookingId}/pay`, plannedHours ? { plannedHours } : {}),
  cancelHold: (bookingId, mode = 'cancel') =>
    http.post(`/bookings/${bookingId}/cancel`, { mode }),
  checkout: (bookingId) => http.post(`/bookings/${bookingId}/checkout`),
  startAway: (bookingId) => http.post(`/bookings/${bookingId}/away`),
  resumeAway: (bookingId) => http.post(`/bookings/${bookingId}/resume`),
  extend: (bookingId, hours = 1) => http.post(`/bookings/${bookingId}/extend`, { hours }),
  toggleStudyBuddy: (bookingId, payload) =>
    http.patch(`/bookings/${bookingId}/study-buddy`, payload),
};

export const lockerApi = {
  list: () => http.get('/lockers'),
  assign: (lockerCode = '') => http.post('/lockers/assign', lockerCode ? { lockerCode } : {}),
  release: () => http.post('/lockers/release'),
};

export const reportApi = {
  mine: () => http.get('/reports/me'),
  create: (payload) => http.post('/reports', payload),
};

export const reservationApi = {
  list: (seatCode = '') =>
    http.get('/reservations', { params: seatCode ? { seatCode } : undefined }),
  mine: () => http.get('/reservations/me'),
  create: (payload) => http.post('/reservations', payload),
  cancel: (id) => http.post(`/reservations/${id}/cancel`),
  checkIn: (id) => http.post(`/reservations/${id}/checkin`),
};

export const waitlistApi = {
  mine: () => http.get('/waitlist/me'),
  join: (zone) => http.post('/waitlist', { zone }),
  leave: (id) => http.delete(`/waitlist/${id}`),
};

export const receptionistApi = {
  dashboard: (q = '') =>
    http.get('/receptionist/dashboard', { params: q ? { q } : undefined }),
  checkoutById: (bookingId) => http.post(`/receptionist/checkout/${bookingId}`),
  checkoutByCode: (code) => http.post('/receptionist/checkout-by-code', { code }),
  unbanUser: (userId) => http.post(`/receptionist/users/${userId}/unban`),
  resolveReport: (id, payload) => http.patch(`/receptionist/reports/${id}`, payload),
  releaseLocker: (code) => http.post(`/receptionist/lockers/${encodeURIComponent(code)}/release`),
};

export const adminApi = {
  overview: () => http.get('/admin/overview'),
  updateConfig: (payload) => http.patch('/admin/config', payload),
  updateSeat: (code, payload) =>
    http.patch(`/admin/seats/${encodeURIComponent(code)}`, payload),
  listUsers: (params = {}) => http.get('/admin/users', { params }),
  updateUserRole: (userId, role) =>
    http.patch(`/admin/users/${userId}/role`, { role }),
};
