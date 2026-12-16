// server/src/routes/admin.routes.js
import { Router } from 'express';
import {
  getAdminOverview,
  updateLibraryConfig,
  updateSeatAdmin,
  listAdminUsers,
  updateUserRole,
} from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const adminOnly = [requireAuth, requireRole('admin')];

router.get('/admin/overview', ...adminOnly, getAdminOverview);
router.patch('/admin/config', ...adminOnly, updateLibraryConfig);
router.patch('/admin/seats/:code', ...adminOnly, updateSeatAdmin);
router.get('/admin/users', ...adminOnly, listAdminUsers);
router.patch('/admin/users/:id/role', ...adminOnly, updateUserRole);

export default router;
