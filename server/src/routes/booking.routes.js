// server/src/routes/booking.routes.js
import { Router } from 'express';
import {
  getMyBookings,
  holdSeat,
  confirmPayment,
  cancelPendingHold,
  checkoutMyBooking,
  startAwayMode,
  resumeFromAway,
  extendBooking,
  toggleStudyBuddy,
} from '../controllers/booking.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { holdSeatSchema } from '../validators/booking.validator.js';

const router = Router();

router.get('/bookings/me', requireAuth, getMyBookings);
router.post('/bookings/hold', requireAuth, validate(holdSeatSchema), holdSeat);
router.post('/bookings/:id/pay', requireAuth, confirmPayment);
router.post('/bookings/:id/cancel', requireAuth, cancelPendingHold);
router.post('/bookings/:id/checkout', requireAuth, checkoutMyBooking);
router.post('/bookings/:id/away', requireAuth, startAwayMode);
router.post('/bookings/:id/resume', requireAuth, resumeFromAway);
router.post('/bookings/:id/extend', requireAuth, extendBooking);
router.patch('/bookings/:id/study-buddy', requireAuth, toggleStudyBuddy);

export default router;
