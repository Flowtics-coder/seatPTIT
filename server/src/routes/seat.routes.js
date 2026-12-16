// server/src/routes/seat.routes.js
import { Router } from 'express';
import { listSeats, getSeatByCode } from '../controllers/seat.controller.js';
import { smartFindSeats } from '../controllers/feature.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/seats', requireAuth, listSeats);
router.get('/seats/smart-find', requireAuth, smartFindSeats);
router.get('/seats/:code', requireAuth, getSeatByCode);

export default router;
