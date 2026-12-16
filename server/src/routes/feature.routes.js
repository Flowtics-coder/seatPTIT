// server/src/routes/feature.routes.js
import { Router } from 'express';
import {
  listLockers,
  assignLocker,
  releaseMyLocker,
  createSeatReport,
  getMyReports,
  listSeatReservations,
  getMyReservations,
  createReservation,
  cancelReservation,
  checkInReservation,
  getMyWaitlist,
  joinWaitlist,
  leaveWaitlist,
} from '../controllers/feature.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

const optionalImageUpload = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    return uploadImage(req, res, next);
  }
  return next();
};

// 1. Tủ đồ (16 tủ L01..L16)
router.get('/lockers', requireAuth, listLockers);
router.post('/lockers/assign', requireAuth, assignLocker);
router.post('/lockers/release', requireAuth, releaseMyLocker);

// 2. Báo cáo chiếm chỗ trái phép
router.get('/reports/me', requireAuth, getMyReports);
router.post('/reports', requireAuth, optionalImageUpload, createSeatReport);

// 3. Đặt lịch trước theo khung giờ (Advance Booking)
router.get('/reservations', requireAuth, listSeatReservations);
router.get('/reservations/me', requireAuth, getMyReservations);
router.post('/reservations', requireAuth, createReservation);
router.post('/reservations/:id/cancel', requireAuth, cancelReservation);
router.post('/reservations/:id/checkin', requireAuth, checkInReservation);

// 4. Hàng chờ theo khu vực (Waitlist)
router.get('/waitlist/me', requireAuth, getMyWaitlist);
router.post('/waitlist', requireAuth, joinWaitlist);
router.delete('/waitlist/:id', requireAuth, leaveWaitlist);

export default router;
