import { sendSuccess, sendError } from '../utils/apiResponse.js';
import Turf from '../models/Turf.js';
import Booking from '../models/Booking.js';
import SlotHold from '../models/SlotHold.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_ITEMS = 6;
const TOTAL_DAILY_SLOTS = 12;

const CUSTOMER_RESTRICTED_REPLY =
  'Access restricted: As a Customer, I can only help with public Dhaka turfs, slot availability, platform booking features, and your own bookings — not turf owner financials or platform admin data.';

const OWNER_RESTRICTED_REPLY =
  'Access restricted: As a Turf Owner, I can only help with your own turfs, schedules, walk-ins, bookings, revenue, and reviews — not other owners\' venues or platform-wide admin moderation data.';

const CUSTOMER_RESTRICTED_PATTERN =
  /\b(owner\s*(revenue|payouts?|earnings?|income|financials?|profit|dashboard|stats?)|turf\s*owner\s*(revenue|payouts?|earnings?|income|financials?|profit)|revenue|payouts?|financials?|other\s*(users?|customers?|players?)|all\s*(users?|bookings?|customers?)|admin(\s*(panel|portal|dashboard|data|moderation|logs?))?|moderation|suspend(ed|ing)?|ban(ned|ning)?|unban|audit\s*logs?|platform\s*logs?|system\s*logs?|flagged\s*reviews?|pending\s*(turf\s*)?approvals?|verify\s*turf|password\s*hash)\b/i;

const OWNER_RESTRICTED_PATTERN =
  /\b(other\s*(owners?|turfs?\s*revenue|venues?\s*revenue)|all\s*(users?|platform\s*bookings?)|admin(\s*(panel|portal|dashboard|data|moderation|logs?))?|audit\s*logs?|platform\s*logs?|system\s*logs?|suspend(ed|ing)?\s*(a\s*)?(user|venue|turf)|ban(ned|ning)?\s*(a\s*)?(user|venue|turf)|unban|approve\s*(a\s*)?turf|reject\s*(a\s*)?turf|password\s*hash)\b/i;

const FALLBACK_KEY_NOTE =
  '(Add GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY to backend/.env for full AI replies.)';

const PLATFORM_GUIDES = {
  CUSTOMER: `TurfHub Platform Guide (Player Features):
- 10-Minute Slot Hold: When you select an available 1.5-hour match slot on a turf's booking page (/turfs/:id/book), TurfHub places an atomic 10-minute lock (status: HELD) on that exact pitch, date, and time window so no other player can book it while you check out. A live countdown timer tracks your remaining hold time. Completing checkout within 10 minutes converts the hold into a confirmed BOOKED slot; if the 10-minute timer expires without confirming, the slot is automatically released back to AVAILABLE.
- Booking QR Pass: As soon as you confirm your booking at checkout (/checkout), TurfHub generates a unique booking reference (BK-YYYYMMDD-XXXX) and a digital QR pass. You can find and open your QR pass anytime by navigating to "My Bookings" (/my-bookings) and clicking on your confirmed booking. Present the QR pass at the turf venue for check-in and pay the remaining balance due at the venue.
- 1.5-Hour Match Windows & Pricing Tiers: Approved Dhaka turfs run 12 daily 1.5-hour slots from 06:00 to 00:00 — Daytime Off-Peak (06:00–18:00, lower off-peak hourly rate) and Prime Evening Floodlit (18:00–00:00, standard/peak hourly rate). Players pay only the advance percentage online (typically 30%) and settle the remaining due amount at the venue.
- Turf Discovery & GPS Search: On the Discover Turfs page (/turfs), players can browse approved Dhaka venues and filter by Dhaka area (e.g., Uttara, Bashundhara R/A, Dhanmondi, Mirpur, Gulshan, Banani, Badda, Mohammadpur), pitch format (5-a-side, 7-a-side, etc.), amenities (floodlights, parking, changing room, drinking water), rating, and GPS proximity.
- Reviews: Players can submit a 1–5 star rating and review for their booked venues directly from "My Bookings" (/my-bookings).`,

  TURF_OWNER: `TurfHub Platform Guide (Turf Owner Features):
- Owner Portal (/owner/dashboard): Manage all your registered Dhaka turfs, switch between venues, and monitor today's revenue, daily slot occupancy rate (out of 12 daily 1.5-hour slots), 7-day weekly booking & revenue analytics, active/cancelled bookings, and recent customer reviews.
- Registering a Turf: Add new Dhaka turfs from the Owner Dashboard with name, Dhaka area zone, street address, pitch dimensions, formats, amenities, and peak/off-peak hourly rates. Newly submitted turfs start in PENDING status until reviewed and approved by a Platform Admin.
- Slot Schedule, Blocking & Walk-Ins (/owner/turfs/:id/slots): View all 12 daily 1.5-hour slots (06:00–00:00), toggle-block open slots for maintenance or private bookings, create offline Walk-In Bookings directly on available slots (recording player name and phone), and update peak/off-peak hourly rates at any time.
- Bookings & Reviews (/owner/bookings): View online and walk-in bookings, verify player booking references/QR passes at check-in, update booking statuses (CONFIRMED, COMPLETED, CANCELLED), reply publicly to player reviews, or flag inappropriate reviews for Admin moderation.
- 10-Minute Slot Hold & Advance Payments: When online players reserve a slot, TurfHub locks it for 10 minutes during checkout to prevent double-bookings. Players pay the advance percentage online (typically 30%) and pay the remaining due balance at your venue.`,

  ADMIN: `TurfHub Platform Guide (Platform Admin Features):
- Admin Dashboard (/admin/dashboard): Monitor platform-wide KPIs including approved/pending/rejected turfs, user counts by role, suspended accounts, total bookings, active 10-minute slot holds, and flagged reviews.
- Pending Turf Moderation Queue (/admin/moderation): Inspect newly submitted turfs in PENDING status and either APPROVE them (making them live for player discovery and booking) or REJECT them with an explicit rejection reason.
- Venue & User Controls (/admin/users): Search users and venues and suspend/unsuspend reported accounts or deactivate/reactivate reported venues via toggle-ban controls. Every moderation action is logged automatically.
- Live Platform Logs & Flagged Reviews (/admin/logs): Review persistent AuditLog entries across categories (MODERATION, SECURITY, BOOKING, HOLD, REVIEW, SYSTEM) and dismiss or delete flagged reviews.`,
};

const isConfiguredKey = (value, placeholder) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return Boolean(trimmed && trimmed !== placeholder);
};

const sanitizeHistory = (rawHistory) => {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .slice(-MAX_HISTORY_ITEMS)
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' &&
        item.content.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, MAX_MESSAGE_LENGTH),
    }));
};

const buildCustomerContext = async (customerId) => {
  const [turfs, bookings] = await Promise.all([
    Turf.find({ verificationStatus: 'APPROVED', isActive: true })
      .select(
        'name area address dimensions pitchFormats amenities hourlyRate offPeakHourlyRate advancePercentage ratingSummary operatingHours'
      )
      .lean(),
    Booking.find({ customerId })
      .populate('turfId', 'name area')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const sanitizedBookings = bookings.map((b) => ({
    bookingRef: b.bookingRef,
    turfName: b.turfId?.name || 'Unknown Turf',
    turfArea: b.turfId?.area || '',
    slotDate: b.slotDate,
    startTime: b.startTime,
    endTime: b.endTime,
    totalPrice: b.totalPrice,
    advanceAmount: b.advanceAmount,
    dueAmountAtVenue: b.dueAmountAtVenue,
    status: b.status,
    hasQrPass: Boolean(b.qrPayload),
    createdAt: b.createdAt,
  }));

  return {
    approvedTurfCount: turfs.length,
    approvedTurfs: turfs,
    myBookingCount: sanitizedBookings.length,
    myBookings: sanitizedBookings,
  };
};

const buildOwnerContext = async (ownerId) => {
  const turfs = await Turf.find({ ownerId })
    .select(
      'name area address dimensions pitchFormats amenities hourlyRate offPeakHourlyRate advancePercentage verificationStatus rejectionReason isActive ratingSummary operatingHours createdAt'
    )
    .sort({ createdAt: -1 })
    .lean();

  const ownedTurfIds = turfs.map((t) => t._id);
  if (ownedTurfIds.length === 0) {
    return {
      ownedTurfCount: 0,
      ownedTurfs: [],
      stats: {
        todaysRevenue: 0,
        totalRevenue: 0,
        confirmedBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
        todayOccupiedSlots: 0,
        totalDailySlotsPerTurf: TOTAL_DAILY_SLOTS,
      },
      recentBookings: [],
      recentReviews: [],
    };
  }

  const today = new Date().toISOString().split('T')[0];
  const now = new Date();

  const [bookings, todayHolds, reviews] = await Promise.all([
    Booking.find({ turfId: { $in: ownedTurfIds } })
      .populate('turfId', 'name area')
      .populate('customerId', 'fullName phone')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    SlotHold.find({ turfId: { $in: ownedTurfIds }, slotDate: today }).lean(),
    Review.find({ turfId: { $in: ownedTurfIds } })
      .populate('turfId', 'name')
      .populate('customerId', 'fullName')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const nonCancelled = bookings.filter((b) => b.status !== 'CANCELLED');
  const todaysRevenue = nonCancelled
    .filter((b) => b.slotDate === today)
    .reduce((sum, b) => sum + (b.totalPrice || 0), 0);
  const totalRevenue = nonCancelled.reduce((sum, b) => sum + (b.totalPrice || 0), 0);

  const todayOccupiedSlots = todayHolds.filter(
    (h) =>
      h.status === 'BOOKED' ||
      h.status === 'BLOCKED' ||
      (h.status === 'HELD' && h.lockedUntil && new Date(h.lockedUntil) > now)
  ).length;

  return {
    ownedTurfCount: turfs.length,
    ownedTurfs: turfs.map((t) => ({
      name: t.name,
      area: t.area,
      address: t.address,
      dimensions: t.dimensions,
      pitchFormats: t.pitchFormats,
      amenities: t.amenities,
      hourlyRate: t.hourlyRate,
      offPeakHourlyRate: t.offPeakHourlyRate,
      advancePercentage: t.advancePercentage,
      verificationStatus: t.verificationStatus,
      rejectionReason: t.rejectionReason || '',
      isActive: t.isActive,
      ratingSummary: t.ratingSummary,
      operatingHours: t.operatingHours,
    })),
    stats: {
      todayDate: today,
      todaysRevenue,
      totalRevenue,
      confirmedBookings: bookings.filter((b) => b.status === 'CONFIRMED').length,
      completedBookings: bookings.filter((b) => b.status === 'COMPLETED').length,
      cancelledBookings: bookings.filter((b) => b.status === 'CANCELLED').length,
      todayOccupiedSlots,
      totalDailySlotsPerTurf: TOTAL_DAILY_SLOTS,
    },
    recentBookings: bookings.slice(0, 12).map((b) => ({
      bookingRef: b.bookingRef,
      turfName: b.turfId?.name || 'Unknown Turf',
      playerName: b.isWalkIn ? b.walkInName || 'Walk-in Player' : b.customerId?.fullName || 'Customer',
      isWalkIn: Boolean(b.isWalkIn),
      slotDate: b.slotDate,
      startTime: b.startTime,
      endTime: b.endTime,
      totalPrice: b.totalPrice,
      advanceAmount: b.advanceAmount,
      dueAmountAtVenue: b.dueAmountAtVenue,
      status: b.status,
    })),
    recentReviews: reviews.map((r) => ({
      turfName: r.turfId?.name || 'Unknown Turf',
      customerName: r.customerId?.fullName || 'Player',
      rating: r.rating,
      comment: r.comment,
      ownerReply: r.ownerReply,
      isFlagged: r.isFlagged,
      createdAt: r.createdAt,
    })),
  };
};

const buildAdminContext = async () => {
  const now = new Date();
  const [
    turfStatusAgg,
    pendingTurfs,
    userRoleAgg,
    suspendedUserCount,
    recentAuditLogs,
    flaggedReviewCount,
    totalBookings,
    activeSlotHoldCount,
  ] = await Promise.all([
    Turf.aggregate([{ $group: { _id: '$verificationStatus', count: { $sum: 1 } } }]),
    Turf.find({ verificationStatus: 'PENDING' })
      .select('name area createdAt')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    User.countDocuments({ isSuspended: true }),
    AuditLog.find()
      .select('category severity action message actorName createdAt')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    Review.countDocuments({ isFlagged: true }),
    Booking.countDocuments(),
    SlotHold.countDocuments({ status: 'HELD', lockedUntil: { $gt: now } }),
  ]);

  const turfCounts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
  for (const row of turfStatusAgg) {
    if (row._id in turfCounts) {
      turfCounts[row._id] = row.count;
    }
  }

  const userCountsByRole = { CUSTOMER: 0, TURF_OWNER: 0, ADMIN: 0 };
  for (const row of userRoleAgg) {
    if (row._id in userCountsByRole) {
      userCountsByRole[row._id] = row.count;
    }
  }

  return {
    turfCounts,
    pendingTurfs: pendingTurfs.map((t) => ({
      name: t.name,
      area: t.area,
      submittedAt: t.createdAt,
    })),
    userCountsByRole,
    suspendedUserCount,
    flaggedReviewCount,
    totalBookings,
    activeSlotHoldCount,
    recentAuditLogs: recentAuditLogs.map((log) => ({
      category: log.category,
      severity: log.severity,
      action: log.action,
      message: log.message,
      actorName: log.actorName,
      createdAt: log.createdAt,
    })),
  };
};

const buildCustomerFallbackReply = (context, message, note = FALLBACK_KEY_NOTE) => {
  if (/10[\s-]*min|slot\s*hold/i.test(message)) {
    return (
      'When you select an available 1.5-hour slot on a turf booking page, TurfHub places an atomic 10-minute lock (HELD) on that pitch, date, and time window so nobody else can book it while you check out. ' +
      'Confirm and pay the advance before the 10-minute countdown expires to lock in your booking; otherwise, the hold expires automatically and the slot becomes available again.'
    );
  }
  if (/qr\s*pass|my\s*bookings?/i.test(message)) {
    const latestBooking = context.myBookings[0];
    const extra = latestBooking
      ? ` Your latest booking is ${latestBooking.bookingRef} at ${latestBooking.turfName} (${latestBooking.slotDate}, ${latestBooking.startTime}-${latestBooking.endTime}, status: ${latestBooking.status}).`
      : ' You do not have any confirmed bookings yet — once you book a slot, your QR pass will appear there automatically.';
    return (
      'You can find your booking QR pass anytime under "My Bookings" (/my-bookings) in the navigation bar. Open your confirmed booking to display the QR pass and reference number for check-in at the venue.' +
      extra
    );
  }

  const { approvedTurfCount, approvedTurfs, myBookingCount, myBookings } = context;
  const topTurfs = approvedTurfs
    .slice(0, 5)
    .map((t) => `${t.name} (${t.area}, BDT ${t.hourlyRate}/hr)`)
    .join('; ');

  const turfSummary =
    approvedTurfCount > 0
      ? `There are currently ${approvedTurfCount} active approved Dhaka turfs on TurfHub${topTurfs ? `, including: ${topTurfs}` : ''}.`
      : 'There are currently no active approved turfs listed.';

  const latestBooking = myBookings[0];
  const bookingSummary =
    myBookingCount > 0
      ? `You have ${myBookingCount} booking(s) on record (latest: ${latestBooking.bookingRef} at ${latestBooking.turfName} on ${latestBooking.slotDate} ${latestBooking.startTime}-${latestBooking.endTime}, status: ${latestBooking.status}).`
      : 'You currently have 0 bookings on your account.';

  return `${turfSummary} ${bookingSummary} ${note}`;
};

const buildOwnerFallbackReply = (context, note = FALLBACK_KEY_NOTE) => {
  const { ownedTurfCount, ownedTurfs, stats, recentReviews } = context;
  if (ownedTurfCount === 0) {
    return `You have not registered any turfs yet. Use the Owner Dashboard (/owner/dashboard) to add your first Dhaka turf for admin verification. ${note}`;
  }
  const turfNames = ownedTurfs
    .slice(0, 5)
    .map((t) => `${t.name} (${t.area}, ${t.verificationStatus}, BDT ${t.hourlyRate}/hr)`)
    .join('; ');

  return (
    `Owner Summary — You own ${ownedTurfCount} turf(s): ${turfNames}. ` +
    `Revenue: BDT ${stats.todaysRevenue} today, BDT ${stats.totalRevenue} recent total. ` +
    `Bookings: ${stats.confirmedBookings} confirmed, ${stats.completedBookings} completed, ${stats.cancelledBookings} cancelled. ` +
    `Today's occupied slots: ${stats.todayOccupiedSlots}. Recent reviews loaded: ${recentReviews.length}. ${note}`
  );
};

const buildAdminFallbackReply = (context, note = FALLBACK_KEY_NOTE) => {
  const {
    turfCounts,
    pendingTurfs,
    userCountsByRole,
    suspendedUserCount,
    flaggedReviewCount,
    totalBookings,
    activeSlotHoldCount,
    recentAuditLogs,
  } = context;

  const pendingList =
    pendingTurfs.length > 0
      ? ` Pending queue: ${pendingTurfs.slice(0, 5).map((t) => `${t.name} (${t.area})`).join(', ')}.`
      : '';

  const latestLog = recentAuditLogs[0];
  const logSummary = latestLog
    ? ` Latest audit log: [${latestLog.category}/${latestLog.severity}] ${latestLog.action} by ${latestLog.actorName} — ${latestLog.message}.`
    : ' No audit logs recorded yet.';

  return (
    `Platform Oversight Summary — Turfs: ${turfCounts.APPROVED} approved, ${turfCounts.PENDING} pending, ${turfCounts.REJECTED} rejected.${pendingList} ` +
    `Users: ${userCountsByRole.CUSTOMER} customers, ${userCountsByRole.TURF_OWNER} owners, ${userCountsByRole.ADMIN} admins (${suspendedUserCount} suspended). ` +
    `Activity: ${totalBookings} total bookings, ${activeSlotHoldCount} active slot holds, ${flaggedReviewCount} flagged reviews, ${recentAuditLogs.length} recent audit log entries loaded.${logSummary} ${note}`
  );
};

const buildFallbackReply = (role, context, message, note = FALLBACK_KEY_NOTE) => {
  if (role === 'ADMIN') return buildAdminFallbackReply(context, note);
  if (role === 'TURF_OWNER') return buildOwnerFallbackReply(context, note);
  return buildCustomerFallbackReply(context, message, note);
};

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];

const callGemini = async (apiKey, systemPrompt, history, message) => {
  const rawContents = [
    ...history.map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  // Merge consecutive messages with the same role for Gemini API compatibility
  const contents = [];
  for (const entry of rawContents) {
    const prev = contents[contents.length - 1];
    if (prev && prev.role === entry.role) {
      prev.parts.push(...entry.parts);
    } else {
      contents.push(entry);
    }
  }

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents,
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 600,
          },
        }),
        signal: AbortSignal.timeout(8500),
      }
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      lastError = new Error(`Gemini API (${model}) ${response.status}: ${errText.slice(0, 200)}`);
      if (response.status === 404) continue;
      throw lastError;
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      throw new Error(`Gemini API (${model}) returned an empty response`);
    }
    return text;
  }

  throw lastError || new Error('No available Gemini model succeeded');
};

const callOpenAICompatible = async (url, apiKey, model, systemPrompt, history, message) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 600,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: message },
      ],
    }),
    signal: AbortSignal.timeout(8500),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Provider API ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('Provider API returned an empty response');
  }
  return text;
};

const generateAiReply = async ({ role, systemPrompt, history, message, context }) => {
  const geminiKey = isConfiguredKey(process.env.GEMINI_API_KEY, 'your_gemini_api_key')
    ? process.env.GEMINI_API_KEY.trim()
    : null;
  const groqKey = isConfiguredKey(process.env.GROQ_API_KEY, 'your_groq_api_key')
    ? process.env.GROQ_API_KEY.trim()
    : null;
  const openaiKey = isConfiguredKey(process.env.OPENAI_API_KEY, 'your_openai_api_key')
    ? process.env.OPENAI_API_KEY.trim()
    : null;

  if (!geminiKey && !groqKey && !openaiKey) {
    return buildFallbackReply(role, context, message);
  }

  try {
    if (geminiKey) {
      return await callGemini(geminiKey, systemPrompt, history, message);
    }
    if (groqKey) {
      return await callOpenAICompatible(
        'https://api.groq.com/openai/v1/chat/completions',
        groqKey,
        'llama-3.3-70b-versatile',
        systemPrompt,
        history,
        message
      );
    }
    return await callOpenAICompatible(
      'https://api.openai.com/v1/chat/completions',
      openaiKey,
      'gpt-4o-mini',
      systemPrompt,
      history,
      message
    );
  } catch (err) {
    console.error('[Chatbot AI Provider Error]:', err.message);
    const unavailableNote = '(AI provider temporarily unavailable; showing live TurfHub data.)';
    return buildFallbackReply(role, context, message, unavailableNote);
  }
};

export const handleChatMessage = async (req, res, next) => {
  try {
    const userId = req.user?._id;
    const role = req.user?.role;

    if (role !== 'CUSTOMER' && role !== 'TURF_OWNER' && role !== 'ADMIN') {
      return sendError(res, 403, 'You do not have permission to access this resource');
    }

    const rawMessage = req.body?.message;
    if (typeof rawMessage !== 'string') {
      return sendError(res, 400, 'Message must be a non-empty string');
    }

    const message = rawMessage.trim();
    if (!message) {
      return sendError(res, 400, 'Message cannot be empty');
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return sendError(res, 400, `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`);
    }

    const history = sanitizeHistory(req.body?.history);

    if (role === 'CUSTOMER') {
      if (CUSTOMER_RESTRICTED_PATTERN.test(message)) {
        return sendSuccess(res, 200, 'Restricted', {
          reply: CUSTOMER_RESTRICTED_REPLY,
          restricted: true,
        });
      }

      const context = await buildCustomerContext(userId);
      const systemPrompt =
        'You are TurfHub AI (Player Assistant) for Dhaka football turf bookings.\n' +
        'Instructions:\n' +
        '1. Read the user\'s question carefully and thoroughly. Answer accurately, clearly, and helpfully using ONLY the TurfHub Platform Guide and Live Data below. Speak naturally in plain text (avoid raw markdown symbols like ** or backticks and never mention "JSON", "Live Data", or internal field names).\n' +
        '2. Never invent turfs, prices, slots, or bookings that are not present in the Live JSON Context.\n' +
        '3. Refuse any question about turf owners\' financials, other users, moderation, or admin data.\n' +
        '4. IRRELEVANT / OFF-TOPIC QUESTIONS: If the user\'s message is unrelated to TurfHub, Dhaka football turfs, slot holds, bookings, QR passes, or reviews (e.g., general trivia, coding, recipes, math, politics, movies, weather), do NOT answer the off-topic subject. Instead reply politely: "I\'m sorry, that question is outside my scope. As TurfHub AI (Player Assistant), I can only help with Dhaka football turf discovery, 1.5-hour slots, 10-minute slot holds, pricing, and your bookings or QR passes."\n\n' +
        `${PLATFORM_GUIDES.CUSTOMER}\n\n` +
        `Live JSON Context:\n${JSON.stringify(context)}`;

      const aiText = await generateAiReply({
        role,
        systemPrompt,
        history,
        message,
        context,
      });

      return sendSuccess(res, 200, 'Reply generated', {
        reply: aiText,
        restricted: false,
      });
    }

    if (role === 'TURF_OWNER') {
      if (OWNER_RESTRICTED_PATTERN.test(message)) {
        return sendSuccess(res, 200, 'Restricted', {
          reply: OWNER_RESTRICTED_REPLY,
          restricted: true,
        });
      }

      const context = await buildOwnerContext(userId);
      const systemPrompt =
        'You are TurfHub AI (Owner Assistant) for Dhaka football turf owners.\n' +
        'Instructions:\n' +
        '1. Read the owner\'s question carefully and thoroughly. Answer accurately, clearly, and helpfully using ONLY the TurfHub Platform Guide and Live Data below (which contains ONLY this owner\'s turfs, bookings, revenue, occupancy, and reviews). Speak naturally in plain text (avoid raw markdown symbols like ** or backticks and never mention "JSON", "Live Data", or internal field names).\n' +
        '2. Never invent turfs, revenue figures, bookings, or reviews that are not in the Live JSON Context.\n' +
        '3. Refuse any question about other turf owners\' venues/financials or platform-wide admin moderation/audit logs.\n' +
        '4. IRRELEVANT / OFF-TOPIC QUESTIONS: If the message is unrelated to TurfHub or managing the owner\'s turfs, slots, walk-ins, bookings, revenue, or reviews (e.g., general trivia, coding, recipes, math, politics, movies, weather), do NOT answer the off-topic subject. Instead reply politely: "I\'m sorry, that question is outside my scope. As TurfHub AI (Owner Assistant), I can only help with managing your Dhaka turfs, slot schedules, walk-in bookings, rates, revenue, and customer reviews."\n\n' +
        `${PLATFORM_GUIDES.TURF_OWNER}\n\n` +
        `Live JSON Context:\n${JSON.stringify(context)}`;

      const aiText = await generateAiReply({
        role,
        systemPrompt,
        history,
        message,
        context,
      });

      return sendSuccess(res, 200, 'Reply generated', {
        reply: aiText,
        restricted: false,
      });
    }

    const context = await buildAdminContext();
    const systemPrompt =
      'You are TurfHub AI (Admin Assistant) for TurfHub platform administration.\n' +
      'Instructions:\n' +
      '1. Read the admin\'s question carefully and thoroughly. Answer accurately, clearly, and helpfully using ONLY the TurfHub Platform Guide and Live Data below (platform metrics, moderation queue, and audit logs). Speak naturally in plain text (avoid raw markdown symbols like ** or backticks and never mention "JSON", "Live Data", or internal field names).\n' +
      '2. Never invent turfs, users, metrics, or audit logs not present in the Live JSON Context.\n' +
      '3. Stay strictly within admin oversight scope.\n' +
      '4. IRRELEVANT / OFF-TOPIC QUESTIONS: If the message is unrelated to TurfHub platform oversight, venue verification, user/venue moderation, flagged reviews, or audit logs (e.g., general trivia, coding, recipes, math, politics, movies, weather), do NOT answer the off-topic subject. Instead reply politely: "I\'m sorry, that question is outside my scope. As TurfHub AI (Admin Assistant), I can only help with TurfHub platform metrics, pending turf approvals, user/venue moderation, flagged reviews, and audit logs."\n\n' +
      `${PLATFORM_GUIDES.ADMIN}\n\n` +
      `Live JSON Context:\n${JSON.stringify(context)}`;

    const aiText = await generateAiReply({
      role,
      systemPrompt,
      history,
      message,
      context,
    });

    return sendSuccess(res, 200, 'Reply generated', {
      reply: aiText,
      restricted: false,
    });
  } catch (error) {
    return next(error);
  }
};

export default { handleChatMessage };
