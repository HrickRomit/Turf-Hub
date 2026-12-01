import crypto from 'crypto';
import Booking from '../models/Booking.js';
import SlotHold from '../models/SlotHold.js';
import Review from '../models/Review.js';
import Turf from '../models/Turf.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const buildBookingRef = (slotDate) => {
  const datePart = (slotDate || new Date().toISOString().split('T')[0]).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BK-${datePart}-${randPart}`;
};

export const confirmBooking = async (req, res) => {
  try {
    const { slotHoldId } = req.body;
    if (!slotHoldId) {
      return sendError(res, 400, 'slotHoldId is required');
    }

    const now = new Date();
    const slotHold = await SlotHold.findOneAndUpdate(
      {
        _id: slotHoldId,
        status: 'HELD',
        lockedUntil: { $gt: now },
      },
      {
        $set: {
          status: 'BOOKED',
          heldByUserId: req.user._id,
          lockedUntil: null,
        },
      },
      { returnDocument: 'after' }
    );

    if (!slotHold) {
      return sendError(res, 410, 'Slot hold has expired or is no longer available');
    }

    const bookingRef = buildBookingRef(slotHold.slotDate);
    const qrPayload = JSON.stringify({
      ref: bookingRef,
      turfId: slotHold.turfId,
      date: slotHold.slotDate,
      time: `${slotHold.startTime}-${slotHold.endTime}`,
      player: req.user.fullName,
    });

    const booking = await Booking.create({
      bookingRef,
      customerId: req.user._id,
      turfId: slotHold.turfId,
      slotHoldId: slotHold._id,
      slotDate: slotHold.slotDate,
      startTime: slotHold.startTime,
      endTime: slotHold.endTime,
      totalPrice: slotHold.price,
      advanceAmount: slotHold.advanceAmount,
      dueAmountAtVenue: slotHold.price - slotHold.advanceAmount,
      status: 'CONFIRMED',
      qrPayload,
    });

    const populated = await Booking.findById(booking._id)
      .populate('turfId', 'name area address images dimensions')
      .lean();

    return sendSuccess(res, 201, 'Booking confirmed & QR pass generated', { booking: populated });
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, 'Booking already exists for this slot hold');
    }
    return sendError(res, 500, 'Failed to confirm booking', err.message);
  }
};

export const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ customerId: req.user._id })
      .populate('turfId', 'name area address images dimensions')
      .sort({ createdAt: -1 })
      .lean();

    const bookingIds = bookings.map((b) => b._id);
    const reviews = await Review.find({ bookingId: { $in: bookingIds } }).lean();
    const reviewMap = new Map(reviews.map((r) => [String(r.bookingId), r]));

    const enriched = bookings.map((b) => ({
      ...b,
      review: reviewMap.get(String(b._id)) || null,
    }));

    return sendSuccess(res, 200, 'Bookings retrieved successfully', { bookings: enriched });
  } catch (err) {
    return sendError(res, 500, 'Failed to load bookings', err.message);
  }
};

export const submitReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment = '' } = req.body;

    const numericRating = Number(rating);
    if (!numericRating || numericRating < 1 || numericRating > 5) {
      return sendError(res, 400, 'Rating must be between 1 and 5');
    }

    const booking = await Booking.findOne({ _id: id, customerId: req.user._id });
    if (!booking) {
      return sendError(res, 404, 'Booking not found');
    }

    const review = await Review.create({
      bookingId: booking._id,
      customerId: req.user._id,
      turfId: booking.turfId,
      rating: numericRating,
      comment: comment.trim(),
    });

    const stats = await Review.aggregate([
      { $match: { turfId: booking.turfId } },
      { $group: { _id: '$turfId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);

    if (stats[0]) {
      await Turf.findByIdAndUpdate(booking.turfId, {
        $set: {
          'ratingSummary.average': Number(stats[0].avg.toFixed(1)),
          'ratingSummary.reviewCount': stats[0].count,
        },
      });
    }

    return sendSuccess(res, 201, 'Review submitted successfully', { review });
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, 'You have already reviewed this booking');
    }
    return sendError(res, 500, 'Failed to submit review', err.message);
  }
};
