import express from 'express';
import {
  getAdminDashboard,
  getPendingTurfs,
  verifyTurf,
  getVenueAndUserControls,
  toggleBan,
  getPlatformLogs,
  dismissFlaggedReview,
  deleteFlaggedReview,
} from '../controllers/adminController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Strictly restricted to Platform Administrators (PRD FR-AUTH-03 & TC-AUTH-01)
router.use(protect, authorizeRoles('ADMIN'));

// Screen 1: System Admin Dashboard & Metrics
router.get('/dashboard', getAdminDashboard);

// Screen 2: Pending Turf Moderation Queue (PRD Section 9.5)
router.get('/pending-turfs', getPendingTurfs);
router.patch('/verify-turf', verifyTurf);

// Screen 3: Venue & User Controls (PRD Section 9.5)
router.get('/controls', getVenueAndUserControls);
router.patch('/toggle-ban', toggleBan);

// Screen 4: Live Platform Logs, System Health & Flagged Review Moderation
router.get('/logs', getPlatformLogs);
router.patch('/reviews/:reviewId', dismissFlaggedReview);
router.delete('/reviews/:reviewId', deleteFlaggedReview);

export default router;
