import mongoose from 'mongoose';
import User from '../models/User.js';
import Turf from '../models/Turf.js';
import Booking from '../models/Booking.js';
import SlotHold from '../models/SlotHold.js';
import Review from '../models/Review.js';
import AuditLog from '../models/AuditLog.js';
import { DHAKA_BOUNDS, DHAKA_ZONE_NAMES } from '../constants/dhakaZones.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const DB_STATES = {
  0: 'DISCONNECTED',
  1: 'CONNECTED',
  2: 'CONNECTING',
  3: 'DISCONNECTING',
};

const isWithinDhakaBounds = (coords) => {
  if (!Array.isArray(coords) || coords.length !== 2) return false;
  const [lng, lat] = coords;
  return (
    lng >= DHAKA_BOUNDS.minLng &&
    lng <= DHAKA_BOUNDS.maxLng &&
    lat >= DHAKA_BOUNDS.minLat &&
    lat <= DHAKA_BOUNDS.maxLat
  );
};

const shortCode = (id) => String(id).slice(-5).toUpperCase();

const recordAuditLog = async ({
  category = 'SYSTEM',
  severity = 'info',
  action,
  message,
  actor = null,
  targetEntity = 'SYSTEM',
  targetId = null,
  targetLabel = '',
  metadata = {},
}) => {
  try {
    await AuditLog.create({
      category,
      severity,
      action,
      message,
      actorId: actor?._id || null,
      actorName: actor?.fullName || actor?.email || 'Platform Admin',
      targetEntity,
      targetId,
      targetLabel,
      metadata,
    });
  } catch (err) {
    console.error('[AuditLog Warning]: Failed to record audit log:', err.message);
  }
};

const buildSystemHealth = () => {
  const mem = process.memoryUsage();
  return {
    dbConnected: mongoose.connection.readyState === 1,
    dbState: DB_STATES[mongoose.connection.readyState] || 'UNKNOWN',
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: Math.round(mem.rss / (1024 * 1024)),
    nodeVersion: process.version,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  };
};

const buildLiveLogs = async ({ limit = 25, category = 'ALL' } = {}) => {
  const now = new Date();
  const [auditDocs, recentBookings, activeHolds, recentTurfs] = await Promise.all([
    AuditLog.find(category && category !== 'ALL' ? { category } : {})
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
    !category || category === 'ALL' || category === 'BOOKING'
      ? Booking.find({})
          .populate('turfId', 'name area')
          .populate('customerId', 'fullName')
          .sort({ createdAt: -1 })
          .limit(15)
          .lean()
      : [],
    !category || category === 'ALL' || category === 'HOLD'
      ? SlotHold.find({ status: 'HELD', lockedUntil: { $gt: now } })
          .populate('turfId', 'name area')
          .sort({ updatedAt: -1 })
          .limit(15)
          .lean()
      : [],
    !category || category === 'ALL' || category === 'MODERATION'
      ? Turf.find({ verificationStatus: 'PENDING' })
          .populate('ownerId', 'fullName')
          .sort({ createdAt: -1 })
          .limit(10)
          .lean()
      : [],
  ]);

  const events = [];

  for (const log of auditDocs) {
    events.push({
      id: `audit-${log._id}`,
      category: log.category,
      severity: log.severity,
      action: log.action,
      message: log.message,
      actorName: log.actorName,
      targetLabel: log.targetLabel,
      timestamp: log.createdAt,
      source: 'AUDIT',
    });
  }

  for (const hold of activeHolds) {
    const turfName = hold.turfId?.name || 'Turf Venue';
    events.push({
      id: `hold-${hold._id}`,
      category: 'HOLD',
      severity: 'warning',
      action: 'SLOT_HOLD_ACTIVE',
      message: `User hold initialized: ${turfName} (${hold.slotDate} ${hold.startTime})`,
      actorName: 'Checkout Engine',
      targetLabel: turfName,
      timestamp: hold.updatedAt || hold.createdAt,
      source: 'LIVE_HOLD',
    });
  }

  for (const b of recentBookings) {
    const turfName = b.turfId?.name || 'Turf Venue';
    const methodLabel = b.isWalkIn ? 'Walk-in confirmed' : 'Payment verified';
    events.push({
      id: `booking-${b._id}`,
      category: 'BOOKING',
      severity: b.status === 'CANCELLED' ? 'danger' : 'success',
      action: `BOOKING_${b.status}`,
      message: `${methodLabel}: ${b.bookingRef} — ${turfName} (BDT ${(b.totalPrice || 0).toLocaleString()})`,
      actorName: b.isWalkIn ? b.walkInName || 'Walk-in' : b.customerId?.fullName || 'Customer',
      targetLabel: b.bookingRef,
      timestamp: b.createdAt,
      source: 'LIVE_BOOKING',
    });
  }

  for (const t of recentTurfs) {
    events.push({
      id: `pending-${t._id}`,
      category: 'MODERATION',
      severity: 'info',
      action: 'TURF_SUBMITTED',
      message: `Pending venue submission: ${t.name} (${t.area})`,
      actorName: t.ownerId?.fullName || 'Turf Owner',
      targetLabel: t.name,
      timestamp: t.createdAt,
      source: 'QUEUE',
    });
  }

  events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  return events.slice(0, limit);
};

const recalculateTurfRating = async (turfId) => {
  const stats = await Review.aggregate([
    { $match: { turfId: new mongoose.Types.ObjectId(turfId) } },
    {
      $group: {
        _id: '$turfId',
        average: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const summary = stats[0]
    ? { average: Number(stats[0].average.toFixed(1)), reviewCount: stats[0].reviewCount }
    : { average: 0, reviewCount: 0 };

  await Turf.findByIdAndUpdate(turfId, { $set: { ratingSummary: summary } });
};

/**
 * GET /api/v1/admin/dashboard
 * System Admin Dashboard & Metrics (Proposal Section 3, Screen 1)
 */
export const getAdminDashboard = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();

    const [
      pendingTurfs,
      activeVenues,
      totalVenues,
      suspendedVenues,
      rejectedTurfs,
      activeHolds,
      todayRevenueAgg,
      totalRevenueAgg,
      totalUsers,
      customerCount,
      ownerCount,
      suspendedUsers,
      totalBookings,
      flaggedReviews,
      pendingPreview,
      liveLogs,
    ] = await Promise.all([
      Turf.countDocuments({ verificationStatus: 'PENDING' }),
      Turf.countDocuments({ verificationStatus: 'APPROVED', isActive: true }),
      Turf.countDocuments({}),
      Turf.countDocuments({ isActive: false }),
      Turf.countDocuments({ verificationStatus: 'REJECTED' }),
      SlotHold.countDocuments({ status: 'HELD', lockedUntil: { $gt: now } }),
      Booking.aggregate([
        { $match: { slotDate: today, status: { $ne: 'CANCELLED' } } },
        { $group: { _id: null, total: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $match: { status: { $ne: 'CANCELLED' } } },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
      User.countDocuments({}),
      User.countDocuments({ role: 'CUSTOMER' }),
      User.countDocuments({ role: 'TURF_OWNER' }),
      User.countDocuments({ isSuspended: true }),
      Booking.countDocuments({ status: { $ne: 'CANCELLED' } }),
      Review.countDocuments({ isFlagged: true }),
      Turf.find({ verificationStatus: 'PENDING' })
        .populate('ownerId', 'fullName email phone')
        .sort({ createdAt: -1 })
        .limit(4)
        .lean(),
      buildLiveLogs({ limit: 20, category: 'ALL' }),
    ]);

    return sendSuccess(res, 200, 'Admin dashboard retrieved successfully', {
      metrics: {
        pendingTurfs,
        activeVenues,
        totalVenues,
        suspendedVenues,
        rejectedTurfs,
        activeHolds,
        todaysRevenue: todayRevenueAgg[0]?.total || 0,
        todaysBookingsCount: todayRevenueAgg[0]?.count || 0,
        totalRevenue: totalRevenueAgg[0]?.total || 0,
        totalUsers,
        customerCount,
        ownerCount,
        suspendedUsers,
        totalBookings,
        flaggedReviews,
      },
      pendingPreview,
      liveLogs,
      systemHealth: buildSystemHealth(),
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to load admin dashboard', err.message);
  }
};

/**
 * GET /api/v1/admin/pending-turfs
 * Pending Turf Moderation Queue (PRD Section 9.5 & Proposal Section 3, Screen 2)
 */
export const getPendingTurfs = async (req, res) => {
  try {
    const { status = 'PENDING', area, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (status && status !== 'ALL') {
      filter.verificationStatus = status.toUpperCase();
    }
    if (area && area !== 'ALL' && area !== 'All Areas') {
      filter.area = area;
    }
    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { address: regex }, { area: regex }, { dimensions: regex }];
    }

    const [docs, total, pendingCount, approvedCount, rejectedCount, allCount] = await Promise.all([
      Turf.find(filter)
        .populate('ownerId', 'fullName email phone isSuspended')
        .populate('reviewedBy', 'fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Turf.countDocuments(filter),
      Turf.countDocuments({ verificationStatus: 'PENDING' }),
      Turf.countDocuments({ verificationStatus: 'APPROVED' }),
      Turf.countDocuments({ verificationStatus: 'REJECTED' }),
      Turf.countDocuments({}),
    ]);

    const turfs = docs.map((t) => {
      const coords = t.location?.coordinates || [0, 0];
      const [lng, lat] = coords;
      return {
        ...t,
        shortId: shortCode(t._id),
        coordinates: { lat, lng },
        coordinatesVerified: isWithinDhakaBounds(coords),
        googleMapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
        heroImage: t.images?.find((img) => img.isHero)?.url || t.images?.[0]?.url || null,
      };
    });

    return sendSuccess(res, 200, 'Moderation queue retrieved successfully', {
      turfs,
      counts: {
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        all: allCount,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      zones: DHAKA_ZONE_NAMES,
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch moderation queue', err.message);
  }
};

/**
 * PATCH /api/v1/admin/verify-turf
 * Approve or Reject a Turf Registration (PRD Section 9.5 & FR-ADM-01)
 */
export const verifyTurf = async (req, res) => {
  try {
    const { turfId, status, rejectionReason = '' } = req.body;

    if (!turfId || !mongoose.Types.ObjectId.isValid(turfId)) {
      return sendError(res, 400, 'Valid turfId is required');
    }

    const normalizedStatus = String(status || '').toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(normalizedStatus)) {
      return sendError(res, 400, 'Status must be APPROVED or REJECTED');
    }

    if (normalizedStatus === 'REJECTED' && !String(rejectionReason).trim()) {
      return sendError(res, 400, 'Rejection feedback reason is mandatory when rejecting a venue');
    }

    const turf = await Turf.findById(turfId);
    if (!turf) {
      return sendError(res, 404, 'Turf venue not found');
    }

    turf.verificationStatus = normalizedStatus;
    turf.isActive = normalizedStatus === 'APPROVED';
    turf.rejectionReason = normalizedStatus === 'REJECTED' ? String(rejectionReason).trim() : '';
    turf.reviewedAt = new Date();
    turf.reviewedBy = req.user._id;
    await turf.save();

    await recordAuditLog({
      category: 'MODERATION',
      severity: normalizedStatus === 'APPROVED' ? 'success' : 'danger',
      action: normalizedStatus === 'APPROVED' ? 'TURF_APPROVED' : 'TURF_REJECTED',
      message:
        normalizedStatus === 'APPROVED'
          ? `Approved & activated venue: ${turf.name} (${turf.area})`
          : `Rejected venue: ${turf.name} — "${turf.rejectionReason}"`,
      actor: req.user,
      targetEntity: 'TURF',
      targetId: turf._id,
      targetLabel: turf.name,
      metadata: { status: normalizedStatus, rejectionReason: turf.rejectionReason },
    });

    const populated = await Turf.findById(turf._id)
      .populate('ownerId', 'fullName email phone')
      .lean();

    return sendSuccess(
      res,
      200,
      normalizedStatus === 'APPROVED'
        ? `${turf.name} has been approved and activated`
        : `${turf.name} has been rejected with feedback`,
      { turf: populated }
    );
  } catch (err) {
    return sendError(res, 500, 'Failed to update turf verification status', err.message);
  }
};

/**
 * GET /api/v1/admin/controls
 * Venue & User Controls (Proposal Section 3, Screen 3)
 */
export const getVenueAndUserControls = async (req, res) => {
  try {
    const { search, area, role, status } = req.query;

    const venueFilter = {};
    if (area && area !== 'ALL' && area !== 'All Areas') {
      venueFilter.area = area;
    }
    if (status === 'ACTIVE') venueFilter.isActive = true;
    if (status === 'SUSPENDED') venueFilter.isActive = false;
    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      venueFilter.$or = [{ name: regex }, { area: regex }, { address: regex }];
    }

    const userFilter = {};
    if (role && role !== 'ALL') {
      userFilter.role = role.toUpperCase();
    }
    if (status === 'ACTIVE') userFilter.isSuspended = false;
    if (status === 'SUSPENDED') userFilter.isSuspended = true;
    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      userFilter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
    }

    const [
      venueDocs,
      userDocs,
      bookingByUserAgg,
      bookingByTurfAgg,
      turfByOwnerAgg,
      totalVenues,
      activeVenues,
      suspendedVenues,
      totalUsers,
      activeUsers,
      suspendedUsers,
    ] = await Promise.all([
      Turf.find(venueFilter)
        .populate('ownerId', 'fullName email phone')
        .sort({ isActive: -1, createdAt: -1 })
        .lean(),
      User.find(userFilter).select('-passwordHash').sort({ createdAt: -1 }).lean(),
      Booking.aggregate([
        { $match: { customerId: { $ne: null }, status: { $ne: 'CANCELLED' } } },
        { $group: { _id: '$customerId', count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $match: { status: { $ne: 'CANCELLED' } } },
        { $group: { _id: '$turfId', count: { $sum: 1 }, revenue: { $sum: '$totalPrice' } } },
      ]),
      Turf.aggregate([{ $group: { _id: '$ownerId', count: { $sum: 1 } } }]),
      Turf.countDocuments({}),
      Turf.countDocuments({ isActive: true }),
      Turf.countDocuments({ isActive: false }),
      User.countDocuments({}),
      User.countDocuments({ isSuspended: false }),
      User.countDocuments({ isSuspended: true }),
    ]);

    const userBookingMap = new Map(bookingByUserAgg.map((r) => [String(r._id), r.count]));
    const turfBookingMap = new Map(
      bookingByTurfAgg.map((r) => [String(r._id), { count: r.count, revenue: r.revenue }])
    );
    const ownerTurfMap = new Map(turfByOwnerAgg.map((r) => [String(r._id), r.count]));

    const venues = venueDocs.map((v) => {
      const stats = turfBookingMap.get(String(v._id)) || { count: 0, revenue: 0 };
      return {
        ...v,
        shortId: shortCode(v._id),
        bookingCount: stats.count,
        totalRevenue: stats.revenue,
        heroImage: v.images?.find((img) => img.isHero)?.url || v.images?.[0]?.url || null,
      };
    });

    const users = userDocs.map((u) => ({
      ...u,
      shortId: shortCode(u._id),
      matchesPlayed: userBookingMap.get(String(u._id)) || 0,
      turfsOwned: ownerTurfMap.get(String(u._id)) || 0,
      isSelf: String(u._id) === String(req.user._id),
    }));

    return sendSuccess(res, 200, 'Venue and user controls retrieved', {
      venues,
      users,
      counts: {
        totalVenues,
        activeVenues,
        suspendedVenues,
        totalUsers,
        activeUsers,
        suspendedUsers,
      },
      zones: DHAKA_ZONE_NAMES,
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to load venue and user controls', err.message);
  }
};

/**
 * PATCH /api/v1/admin/toggle-ban
 * Suspend or Restore a User or Turf Listing (PRD Section 9.5 & Proposal Screen 3)
 * Body: { targetEntity: 'USER' | 'TURF', entityId, state: boolean (true = suspend), reason? }
 */
export const toggleBan = async (req, res) => {
  try {
    const { targetEntity, entityId, state, reason = '' } = req.body;

    const entity = String(targetEntity || '').toUpperCase();
    if (!['USER', 'TURF'].includes(entity)) {
      return sendError(res, 400, 'targetEntity must be USER or TURF');
    }

    if (!entityId || !mongoose.Types.ObjectId.isValid(entityId)) {
      return sendError(res, 400, 'Valid entityId is required');
    }

    if (typeof state !== 'boolean') {
      return sendError(res, 400, 'Boolean state (true to suspend, false to restore) is required');
    }

    if (entity === 'USER') {
      const user = await User.findById(entityId);
      if (!user) {
        return sendError(res, 404, 'User not found');
      }

      if (String(user._id) === String(req.user._id) || user.role === 'ADMIN') {
        return sendError(res, 403, 'Administrator accounts cannot be suspended');
      }

      user.isSuspended = state;
      await user.save();

      await recordAuditLog({
        category: 'SECURITY',
        severity: state ? 'danger' : 'success',
        action: state ? 'USER_SUSPENDED' : 'USER_RESTORED',
        message: state
          ? `Suspended user account: ${user.fullName} (${user.email})${reason ? ` — ${reason}` : ''}`
          : `Restored user account: ${user.fullName} (${user.email})`,
        actor: req.user,
        targetEntity: 'USER',
        targetId: user._id,
        targetLabel: user.fullName,
        metadata: { state, reason },
      });

      return sendSuccess(
        res,
        200,
        state
          ? `User ${user.fullName} has been suspended`
          : `User ${user.fullName} has been restored`,
        { user }
      );
    }

    // targetEntity === 'TURF'
    const turf = await Turf.findById(entityId);
    if (!turf) {
      return sendError(res, 404, 'Turf listing not found');
    }

    turf.isActive = !state;
    await turf.save();

    await recordAuditLog({
      category: 'MODERATION',
      severity: state ? 'danger' : 'success',
      action: state ? 'TURF_SUSPENDED' : 'TURF_REACTIVATED',
      message: state
        ? `Suspended venue listing: ${turf.name} (${turf.area})${reason ? ` — ${reason}` : ''}`
        : `Reactivated venue listing: ${turf.name} (${turf.area})`,
      actor: req.user,
      targetEntity: 'TURF',
      targetId: turf._id,
      targetLabel: turf.name,
      metadata: { state, isActive: turf.isActive, reason },
    });

    return sendSuccess(
      res,
      200,
      state
        ? `${turf.name} has been suspended (existing bookings preserved)`
        : `${turf.name} is now active`,
      { turf }
    );
  } catch (err) {
    return sendError(res, 500, 'Failed to update suspension state', err.message);
  }
};

/**
 * GET /api/v1/admin/logs
 * Live Platform Logs, System Stats & Flagged Reviews Moderation
 */
export const getPlatformLogs = async (req, res) => {
  try {
    const category = String(req.query.category || 'ALL').toUpperCase();
    const limit = Math.min(100, Math.max(10, parseInt(req.query.limit, 10) || 40));

    const [
      logs,
      flaggedReviews,
      usersCount,
      turfsCount,
      bookingsCount,
      slotHoldsCount,
      reviewsCount,
      auditLogsCount,
    ] = await Promise.all([
      buildLiveLogs({ limit, category }),
      Review.find({ isFlagged: true })
        .populate('turfId', 'name area')
        .populate('customerId', 'fullName email')
        .sort({ updatedAt: -1 })
        .lean(),
      User.countDocuments({}),
      Turf.countDocuments({}),
      Booking.countDocuments({}),
      SlotHold.countDocuments({}),
      Review.countDocuments({}),
      AuditLog.countDocuments({}),
    ]);

    return sendSuccess(res, 200, 'Platform logs and system stats retrieved', {
      logs,
      flaggedReviews,
      systemHealth: buildSystemHealth(),
      collectionStats: {
        users: usersCount,
        turfs: turfsCount,
        bookings: bookingsCount,
        slotHolds: slotHoldsCount,
        reviews: reviewsCount,
        auditLogs: auditLogsCount,
      },
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to load platform logs', err.message);
  }
};

/**
 * PATCH /api/v1/admin/reviews/:reviewId
 * Dismiss flag on a review
 */
export const dismissFlaggedReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return sendError(res, 400, 'Invalid reviewId');
    }

    const review = await Review.findByIdAndUpdate(
      reviewId,
      { $set: { isFlagged: false } },
      { returnDocument: 'after' }
    ).populate('turfId', 'name');

    if (!review) {
      return sendError(res, 404, 'Review not found');
    }

    await recordAuditLog({
      category: 'REVIEW',
      severity: 'info',
      action: 'REVIEW_FLAG_DISMISSED',
      message: `Dismissed flag on review for ${review.turfId?.name || 'Turf'}`,
      actor: req.user,
      targetEntity: 'REVIEW',
      targetId: review._id,
      targetLabel: review.turfId?.name || 'Review',
    });

    return sendSuccess(res, 200, 'Review flag dismissed', { review });
  } catch (err) {
    return sendError(res, 500, 'Failed to dismiss review flag', err.message);
  }
};

/**
 * DELETE /api/v1/admin/reviews/:reviewId
 * Remove a disputed/abusive review & recalculate turf rating summary
 */
export const deleteFlaggedReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return sendError(res, 400, 'Invalid reviewId');
    }

    const review = await Review.findById(reviewId).populate('turfId', 'name');
    if (!review) {
      return sendError(res, 404, 'Review not found');
    }

    const turfId = review.turfId?._id || review.turfId;
    const turfName = review.turfId?.name || 'Turf';

    await Review.deleteOne({ _id: review._id });
    if (turfId) {
      await recalculateTurfRating(turfId);
    }

    await recordAuditLog({
      category: 'REVIEW',
      severity: 'danger',
      action: 'REVIEW_DELETED',
      message: `Deleted flagged review on ${turfName}`,
      actor: req.user,
      targetEntity: 'REVIEW',
      targetId: review._id,
      targetLabel: turfName,
    });

    return sendSuccess(res, 200, 'Review deleted and turf rating recalculated', null);
  } catch (err) {
    return sendError(res, 500, 'Failed to delete review', err.message);
  }
};
