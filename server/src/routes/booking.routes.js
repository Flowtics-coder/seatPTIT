// server/src/routes/booking.routes.js
import { Router } from 'express';
import {
  getMyBookings,
  holdSeat,
  confirmPayment,
  cancelPendingHold,
  checkoutMyBooking,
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

export default router;
