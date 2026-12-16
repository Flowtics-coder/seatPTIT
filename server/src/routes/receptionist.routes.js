// server/src/routes/receptionist.routes.js
import { Router } from 'express';
import {
  getReceptionistDashboard,
  checkoutBookingById,
  checkoutByLookupCode,
  clearUserBan,
  resolveSeatReport,
  releaseLockerByStaff,
} from '../controllers/receptionist.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const staffOnly = [requireAuth, requireRole('receptionist', 'admin')];

router.get('/receptionist/dashboard', ...staffOnly, getReceptionistDashboard);
router.post('/receptionist/checkout/:bookingId', ...staffOnly, checkoutBookingById);
router.post('/receptionist/checkout-by-code', ...staffOnly, checkoutByLookupCode);
router.post('/receptionist/users/:userId/unban', ...staffOnly, clearUserBan);
router.patch('/receptionist/reports/:id', ...staffOnly, resolveSeatReport);
router.post('/receptionist/lockers/:code/release', ...staffOnly, releaseLockerByStaff);

export default router;
