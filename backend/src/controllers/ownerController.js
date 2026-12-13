import crypto from 'crypto';
import Turf from '../models/Turf.js';
import Booking from '../models/Booking.js';
import SlotHold from '../models/SlotHold.js';
import Review from '../models/Review.js';
import { DHAKA_ZONES, DHAKA_ZONE_NAMES } from '../constants/dhakaZones.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const TOTAL_DAILY_SLOTS = 12;

const STANDARD_SLOTS = [
  { startTime: '06:00', endTime: '07:30', tier: 'DAYTIME_OFF_PEAK', label: 'Morning Kickoff' },
  { startTime: '07:30', endTime: '09:00', tier: 'DAYTIME_OFF_PEAK', label: 'Early Match' },
  { startTime: '09:00', endTime: '10:30', tier: 'DAYTIME_OFF_PEAK', label: 'Morning Session' },
  { startTime: '10:30', endTime: '12:00', tier: 'DAYTIME_OFF_PEAK', label: 'Midday Match' },
  { startTime: '12:00', endTime: '13:30', tier: 'DAYTIME_OFF_PEAK', label: 'Afternoon Kickoff' },
  { startTime: '13:30', endTime: '15:00', tier: 'DAYTIME_OFF_PEAK', label: 'Afternoon Match' },
  { startTime: '15:00', endTime: '16:30', tier: 'DAYTIME_OFF_PEAK', label: 'Pre-Sunset Match' },
  { startTime: '16:30', endTime: '18:00', tier: 'DAYTIME_OFF_PEAK', label: 'Sunset Match' },
  { startTime: '18:00', endTime: '19:30', tier: 'PRIME_EVENING_FLOODLIT', label: 'Prime Floodlit' },
  { startTime: '19:30', endTime: '21:00', tier: 'PRIME_EVENING_FLOODLIT', label: 'Peak Hour Match' },
  { startTime: '21:00', endTime: '22:30', tier: 'PRIME_EVENING_FLOODLIT', label: 'Late Floodlit Match' },
  { startTime: '22:30', endTime: '00:00', tier: 'PRIME_EVENING_FLOODLIT', label: 'Night Owl Match' },
];

const verifyOwnedTurf = async (turfId, user) => {
  const query = user.role === 'ADMIN' ? { _id: turfId } : { _id: turfId, ownerId: user._id };
  return Turf.findOne(query);
};

export const getOwnerDashboard = async (req, res) => {
  try {
    const turfs = await Turf.find({ ownerId: req.user._id }).sort({ createdAt: -1 }).lean();

    if (turfs.length === 0) {
      return sendSuccess(res, 200, 'No turfs registered yet', {
        turfs: [],
        selectedTurf: null,
        stats: {
          todaysRevenue: 0,
          occupancyRate: 0,
          occupiedSlots: 0,
          totalDailySlots: TOTAL_DAILY_SLOTS,
          activeBookings: 0,
          cancelledBookings: 0,
        },
        weeklyAnalytics: [],
        recentBookings: [],
        recentReviews: [],
        todayHolds: [],
        zones: DHAKA_ZONE_NAMES,
      });
    }

    const { turfId } = req.query;
    const selectedTurf = (turfId && turfs.find((t) => String(t._id) === turfId)) || turfs[0];
    const today = new Date().toISOString().split('T')[0];

    const last7Dates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return {
        date: d.toISOString().split('T')[0],
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      };
    });

    const [allTurfBookings, todayHolds, recentReviews] = await Promise.all([
      Booking.find({ turfId: selectedTurf._id })
        .populate('customerId', 'fullName phone')
        .sort({ createdAt: -1 })
        .lean(),
      SlotHold.find({ turfId: selectedTurf._id, slotDate: today }).lean(),
      Review.find({ turfId: selectedTurf._id })
        .populate('customerId', 'fullName')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const todayBookings = allTurfBookings.filter(
      (b) => b.slotDate === today && b.status !== 'CANCELLED'
    );
    const todaysRevenue = todayBookings.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
    const activeBookings = allTurfBookings.filter((b) => b.status === 'CONFIRMED').length;
    const cancelledBookings = allTurfBookings.filter((b) => b.status === 'CANCELLED').length;

    const now = new Date();
    const occupiedSlots = todayHolds.filter(
      (h) =>
        h.status === 'BOOKED' ||
        h.status === 'BLOCKED' ||
        (h.status === 'HELD' && h.lockedUntil && new Date(h.lockedUntil) > now)
    ).length;
    const occupancyRate = Math.min(100, Math.round((occupiedSlots / TOTAL_DAILY_SLOTS) * 100));

    const weeklyAnalytics = last7Dates.map(({ date, day }) => {
      const dayItems = allTurfBookings.filter(
        (b) => b.slotDate === date && b.status !== 'CANCELLED'
      );
      return {
        date,
        day,
        count: dayItems.length,
        revenue: dayItems.reduce((sum, b) => sum + (b.totalPrice || 0), 0),
        isToday: date === today,
      };
    });

    return sendSuccess(res, 200, 'Owner dashboard retrieved', {
      turfs,
      selectedTurf,
      stats: {
        todaysRevenue,
        occupancyRate,
        occupiedSlots,
        totalDailySlots: TOTAL_DAILY_SLOTS,
        activeBookings,
        cancelledBookings,
      },
      weeklyAnalytics,
      recentBookings: allTurfBookings.slice(0, 6),
      recentReviews,
      todayHolds,
      zones: DHAKA_ZONE_NAMES,
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to load owner dashboard', err.message);
  }
};

export const createOwnerTurf = async (req, res) => {
  try {
    const {
      name,
      area,
      address,
      description,
      dimensions = '7-a-side: 40m x 20m',
      hourlyRate,
      offPeakHourlyRate,
      pitchFormats = ['7-a-side'],
      amenities = ['FLOODLIGHTS', 'PARKING', 'DRINKING_WATER'],
    } = req.body;

    if (!name?.trim() || !area || !address?.trim() || !hourlyRate) {
      return sendError(res, 400, 'Name, Dhaka area, address, and hourly rate are required');
    }

    const zone = DHAKA_ZONES.find((z) => z.name === area);
    if (!zone) {
      return sendError(res, 400, 'Invalid Dhaka zone selected');
    }

    const peak = Number(hourlyRate);
    const offPeak = Number(offPeakHourlyRate) || Math.round(peak * 0.75);

    const turf = await Turf.create({
      ownerId: req.user._id,
      name: name.trim(),
      area: zone.name,
      address: address.trim(),
      description:
        description?.trim() || `Synthetic grass football turf in ${zone.name}, Dhaka.`,
      dimensions,
      location: { type: 'Point', coordinates: zone.coordinates },
      hourlyRate: peak,
      offPeakHourlyRate: offPeak,
      pitchFormats,
      amenities,
      verificationStatus: 'PENDING',
      isActive: true,
    });

    return sendSuccess(res, 201, 'Turf venue submitted for admin verification', { turf });
  } catch (err) {
    return sendError(res, 500, 'Failed to register turf', err.message);
  }
};

// =========================================================================
// Owner Pic 2: Daily Schedule, Manual Block/Unblock, Walk-in & Pitch Rates
// =========================================================================

export const getOwnerTurfSlots = async (req, res) => {
  try {
    const { turfId } = req.params;
    const slotDate = req.query.date || new Date().toISOString().split('T')[0];
    const turf = await verifyOwnedTurf(turfId, req.user);
    if (!turf) return sendError(res, 404, 'Turf not found or unauthorized');

    const [holds, bookings] = await Promise.all([
      SlotHold.find({ turfId, slotDate }).lean(),
      Booking.find({ turfId, slotDate, status: { $ne: 'CANCELLED' } })
        .populate('customerId', 'fullName phone')
        .lean(),
    ]);

    const holdMap = new Map(holds.map((h) => [h.startTime, h]));
    const bookingMap = new Map(bookings.map((b) => [b.startTime, b]));
    const now = new Date();
    const peakRate = turf.hourlyRate || 2500;
    const offPeakRate = turf.offPeakHourlyRate || Math.round(peakRate * 0.72);

    const slots = STANDARD_SLOTS.map((tpl) => {
      const hold = holdMap.get(tpl.startTime);
      const booking = bookingMap.get(tpl.startTime);
      let status = hold?.status || 'AVAILABLE';
      if (status === 'HELD' && hold?.lockedUntil && new Date(hold.lockedUntil) <= now) {
        status = 'AVAILABLE';
      }
      const price = tpl.tier === 'PRIME_EVENING_FLOODLIT' ? peakRate : offPeakRate;

      return {
        ...tpl,
        timeWindow: `${tpl.startTime} - ${tpl.endTime}`,
        price,
        status,
        booking: booking
          ? {
              _id: booking._id,
              bookingRef: booking.bookingRef,
              isWalkIn: booking.isWalkIn,
              playerName: booking.isWalkIn
                ? booking.walkInName
                : booking.customerId?.fullName || 'Customer',
              phone: booking.isWalkIn ? booking.walkInPhone : booking.customerId?.phone || '',
              status: booking.status,
            }
          : null,
      };
    });

    return sendSuccess(res, 200, 'Owner schedule retrieved', { turf, slotDate, slots });
  } catch (err) {
    return sendError(res, 500, 'Failed to load owner schedule', err.message);
  }
};

export const toggleSlotBlock = async (req, res) => {
  try {
    const { turfId } = req.params;
    const { slotDate, startTime, endTime, tier, price } = req.body;
    const turf = await verifyOwnedTurf(turfId, req.user);
    if (!turf) return sendError(res, 404, 'Turf not found or unauthorized');

    const existing = await SlotHold.findOne({ turfId, slotDate, startTime });
    const now = new Date();

    if (existing) {
      if (existing.status === 'BOOKED') {
        return sendError(res, 409, 'Cannot block a slot that is already booked');
      }
      if (existing.status === 'HELD' && existing.lockedUntil && new Date(existing.lockedUntil) > now) {
        return sendError(res, 409, 'Slot is currently held by a customer in checkout');
      }
      existing.status = existing.status === 'BLOCKED' ? 'AVAILABLE' : 'BLOCKED';
      existing.lockedUntil = null;
      await existing.save();
      return sendSuccess(res, 200, `Slot marked as ${existing.status}`, { slot: existing });
    }

    const created = await SlotHold.create({
      turfId,
      slotDate,
      startTime,
      endTime,
      tier: tier || 'DAYTIME_OFF_PEAK',
      price: Number(price) || turf.hourlyRate,
      advanceAmount: Math.round(((Number(price) || turf.hourlyRate) * (turf.advancePercentage || 30)) / 100),
      status: 'BLOCKED',
    });

    return sendSuccess(res, 201, 'Slot blocked for maintenance', { slot: created });
  } catch (err) {
    return sendError(res, 500, 'Failed to toggle slot block', err.message);
  }
};

export const createWalkInBooking = async (req, res) => {
  try {
    const { turfId } = req.params;
    const { slotDate, startTime, endTime, tier, price, walkInName, walkInPhone = '' } = req.body;
    if (!slotDate || !startTime || !endTime || !walkInName?.trim()) {
      return sendError(res, 400, 'Slot date, time, and player name are required');
    }

    const turf = await verifyOwnedTurf(turfId, req.user);
    if (!turf) return sendError(res, 404, 'Turf not found or unauthorized');

    const now = new Date();
    const slotPrice = Number(price) || turf.hourlyRate;
    const advanceAmount = Math.round((slotPrice * (turf.advancePercentage || 30)) / 100);

    const slotHold = await SlotHold.findOneAndUpdate(
      {
        turfId,
        slotDate,
        startTime,
        $or: [
          { status: 'AVAILABLE' },
          { status: 'BLOCKED' },
          { status: 'HELD', lockedUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          endTime,
          tier: tier || 'PRIME_EVENING_FLOODLIT',
          price: slotPrice,
          advanceAmount,
          status: 'BOOKED',
          lockedUntil: null,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    if (!slotHold) {
      return sendError(res, 409, 'Slot is already booked or held by a customer');
    }

    const datePart = slotDate.replace(/-/g, '');
    const bookingRef = `WK-${datePart}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const booking = await Booking.create({
      bookingRef,
      isWalkIn: true,
      walkInName: walkInName.trim(),
      walkInPhone: walkInPhone.trim(),
      turfId: turf._id,
      slotHoldId: slotHold._id,
      slotDate,
      startTime,
      endTime,
      totalPrice: slotPrice,
      advanceAmount: slotPrice,
      dueAmountAtVenue: 0,
      status: 'CONFIRMED',
      qrPayload: JSON.stringify({ ref: bookingRef, walkIn: walkInName.trim(), slotDate, startTime }),
    });

    return sendSuccess(res, 201, 'Walk-in booking confirmed', { booking });
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, 'Slot is already booked');
    }
    return sendError(res, 500, 'Failed to create walk-in booking', err.message);
  }
};

export const updateTurfRates = async (req, res) => {
  try {
    const { turfId } = req.params;
    const { hourlyRate, offPeakHourlyRate, advancePercentage } = req.body;
    const turf = await verifyOwnedTurf(turfId, req.user);
    if (!turf) return sendError(res, 404, 'Turf not found or unauthorized');

    if (hourlyRate) turf.hourlyRate = Number(hourlyRate);
    if (offPeakHourlyRate) turf.offPeakHourlyRate = Number(offPeakHourlyRate);
    if (advancePercentage) turf.advancePercentage = Number(advancePercentage);
    await turf.save();

    return sendSuccess(res, 200, 'Pitch rates updated', { turf });
  } catch (err) {
    return sendError(res, 500, 'Failed to update rates', err.message);
  }
};

// =========================================================================
// Owner Pic 3: Bookings Management & Verified Reviews Feed
// =========================================================================

export const getOwnerBookingsAndReviews = async (req, res) => {
  try {
    const { turfId, status } = req.query;
    const turf = turfId
      ? await verifyOwnedTurf(turfId, req.user)
      : await Turf.findOne({ ownerId: req.user._id });

    if (!turf) {
      return sendSuccess(res, 200, 'No turf found', { bookings: [], reviews: [] });
    }

    const bookingQuery = { turfId: turf._id };
    if (status && status !== 'ALL') bookingQuery.status = status;

    const [bookings, reviews] = await Promise.all([
      Booking.find(bookingQuery)
        .populate('customerId', 'fullName phone email')
        .sort({ slotDate: -1, startTime: -1 })
        .lean(),
      Review.find({ turfId: turf._id })
        .populate('customerId', 'fullName')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return sendSuccess(res, 200, 'Bookings and reviews retrieved', { bookings, reviews });
  } catch (err) {
    return sendError(res, 500, 'Failed to load bookings and reviews', err.message);
  }
};

export const updateBookingStatus = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { status } = req.body;
    if (!['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      return sendError(res, 400, 'Invalid booking status');
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) return sendError(res, 404, 'Booking not found');

    const turf = await verifyOwnedTurf(booking.turfId, req.user);
    if (!turf) return sendError(res, 403, 'Unauthorized to update this booking');

    booking.status = status;
    await booking.save();

    if (status === 'CANCELLED' && booking.slotHoldId) {
      await SlotHold.findByIdAndUpdate(booking.slotHoldId, {
        $set: { status: 'AVAILABLE', lockedUntil: null, heldByUserId: null, holderSessionId: null },
      });
    }

    return sendSuccess(res, 200, `Booking marked as ${status}`, { booking });
  } catch (err) {
    return sendError(res, 500, 'Failed to update booking status', err.message);
  }
};

export const updateOwnerReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { ownerReply, isFlagged } = req.body;

    const review = await Review.findById(reviewId);
    if (!review) return sendError(res, 404, 'Review not found');

    const turf = await verifyOwnedTurf(review.turfId, req.user);
    if (!turf) return sendError(res, 403, 'Unauthorized');

    if (typeof ownerReply === 'string') review.ownerReply = ownerReply.trim();
    if (typeof isFlagged === 'boolean') review.isFlagged = isFlagged;
    await review.save();

    return sendSuccess(res, 200, 'Review updated', { review });
  } catch (err) {
    return sendError(res, 500, 'Failed to update review', err.message);
  }
};
