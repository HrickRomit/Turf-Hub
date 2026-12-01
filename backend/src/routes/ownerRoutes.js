import express from 'express';
import {
  getOwnerDashboard,
  createOwnerTurf,
  getOwnerTurfSlots,
  toggleSlotBlock,
  createWalkInBooking,
  updateTurfRates,
  getOwnerBookingsAndReviews,
  updateBookingStatus,
  updateOwnerReview,
} from '../controllers/ownerController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('TURF_OWNER', 'ADMIN'));

router.get('/dashboard', getOwnerDashboard);
router.post('/turfs', createOwnerTurf);

// Owner Pic 2: Schedule, Block, Walk-in & Pitch Rates
router.get('/turfs/:turfId/slots', getOwnerTurfSlots);
router.post('/turfs/:turfId/slots/block', toggleSlotBlock);
router.post('/turfs/:turfId/slots/walk-in', createWalkInBooking);
router.patch('/turfs/:turfId/rates', updateTurfRates);

// Owner Pic 3: Bookings & Reviews
router.get('/bookings', getOwnerBookingsAndReviews);
router.patch('/bookings/:bookingId/status', updateBookingStatus);
router.patch('/reviews/:reviewId', updateOwnerReview);

export default router;
