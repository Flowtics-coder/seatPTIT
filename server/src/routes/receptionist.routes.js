// server/src/routes/receptionist.routes.js
import { Router } from 'express';
import {
  getReceptionistDashboard,
  checkoutBookingById,
  checkoutByLookupCode,
  clearUserBan,
} from '../controllers/receptionist.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const staffOnly = [requireAuth, requireRole('receptionist', 'admin')];

router.get('/receptionist/dashboard', ...staffOnly, getReceptionistDashboard);
router.post('/receptionist/checkout/:bookingId', ...staffOnly, checkoutBookingById);
router.post('/receptionist/checkout-by-code', ...staffOnly, checkoutByLookupCode);
router.post('/receptionist/users/:userId/unban', ...staffOnly, clearUserBan);

export default router;
