import express from 'express';
import {
  confirmBooking,
  getMyBookings,
  submitReview,
} from '../controllers/bookingController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('CUSTOMER'));

router.post('/confirm', confirmBooking);
router.get('/my-bookings', getMyBookings);
router.post('/:id/review', submitReview);

export default router;
