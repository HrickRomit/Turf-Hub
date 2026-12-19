import crypto from 'crypto';
import Turf from '../models/Turf.js';
import SlotHold from '../models/SlotHold.js';
import Booking from '../models/Booking.js';

export const STANDARD_SLOTS = [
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

const formatIsoDate = (dateObj) => dateObj.toISOString().split('T')[0];

const getNext7Days = () =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = formatIsoDate(d);
    const shortLabel =
      i === 0
        ? `Today (${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`
        : i === 1
          ? `Tomorrow (${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`
          : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    return { iso, label: shortLabel };
  });

const formatSlotPrice = (turf, tier) => {
  const peak = turf.hourlyRate || 2500;
  const offPeak = turf.offPeakHourlyRate || Math.round(peak * 0.72);
  return tier === 'PRIME_EVENING_FLOODLIT' ? peak : offPeak;
};

const toTime12 = (hhmm) => {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  if (h === 0) return `12:${mStr} AM`;
  if (h < 12) return `${h}:${mStr} AM`;
  if (h === 12) return `12:${mStr} PM`;
  return `${h - 12}:${mStr} PM`;
};

const parseDateFromText = (text) => {
  const lower = text.toLowerCase();
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const today = new Date();
  if (/\btoday\b/.test(lower)) return formatIsoDate(today);
  if (/\btomorrow\b|\btmrw\b/.test(lower)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return formatIsoDate(d);
  }
  if (/\bday\s+after\s+tomorrow\b/.test(lower)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 2);
    return formatIsoDate(d);
  }

  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  for (let i = 0; i < weekdays.length; i += 1) {
    if (new RegExp(`\\b${weekdays[i]}\\b`, 'i').test(lower)) {
      const diff = (i - today.getDay() + 7) % 7 || 7;
      const d = new Date(today);
      d.setDate(d.getDate() + diff);
      return formatIsoDate(d);
    }
  }

  const monthMap = {
    jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
    may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7,
    sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
  };
  const mdMatch = lower.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/
  );
  if (mdMatch) {
    const monthIdx = monthMap[mdMatch[1]];
    const day = Number(mdMatch[2]);
    if (day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(today.getFullYear(), monthIdx, day));
      return formatIsoDate(d);
    }
  }

  const dmMatch = lower.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/
  );
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const monthIdx = monthMap[dmMatch[2]];
    if (day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(today.getFullYear(), monthIdx, day));
      return formatIsoDate(d);
    }
  }

  return null;
};

const parseSlotFromText = (text) => {
  // Exact 24h HH:mm match first
  const hhmmMatch = text.match(/\b([01]?\d|2[0-3]):(00|30)\b/);
  if (hhmmMatch) {
    const candidate = `${String(Number(hhmmMatch[1])).padStart(2, '0')}:${hhmmMatch[2]}`;
    const exact = STANDARD_SLOTS.find((s) => s.startTime === candidate);
    if (exact) return exact;
  }

  // 12h format e.g. "6 pm", "7:30pm", "9 am"
  const ampmMatch = text.match(/\b(1[0-2]|0?[1-9])(?::(00|30))?\s*(am|pm)\b/i);
  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = ampmMatch[2] || '00';
    const mer = ampmMatch[3].toLowerCase();
    if (mer === 'pm' && h !== 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    const mins = h * 60 + Number(m);

    // Match exact or nearest 1.5h window start
    let best = null;
    let bestDiff = Infinity;
    for (const s of STANDARD_SLOTS) {
      const [sh, sm] = s.startTime.split(':').map(Number);
      const diff = Math.abs(sh * 60 + sm - mins);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = s;
      }
    }
    if (best && bestDiff <= 45) return best;
  }

  return null;
};

const matchTurfFromText = (turfs, text) => {
  const lower = text.toLowerCase();
  // 1. Direct full or partial name match (longest name first to avoid ambiguity)
  const sorted = [...turfs].sort((a, b) => b.name.length - a.name.length);
  for (const t of sorted) {
    const shortName = t.name.split(/[–-]/)[0].trim().toLowerCase();
    if (lower.includes(t.name.toLowerCase()) || (shortName.length >= 4 && lower.includes(shortName))) {
      return t;
    }
  }
  // 2. Unique area match (only if single turf matches that area)
  const areaMatches = turfs.filter((t) => t.area && lower.includes(t.area.toLowerCase()));
  if (areaMatches.length === 1) return areaMatches[0];
  return null;
};

const getLiveSlotsForDate = async (turf, slotDate, userId = null) => {
  const [holds, bookings] = await Promise.all([
    SlotHold.find({ turfId: turf._id, slotDate }).lean(),
    Booking.find({ turfId: turf._id, slotDate, status: { $ne: 'CANCELLED' } })
      .populate('customerId', 'fullName')
      .lean(),
  ]);

  const now = new Date();
  const holdMap = new Map();
  for (const h of holds) {
    let effectiveStatus = h.status;
    if (h.status === 'HELD' && h.lockedUntil && new Date(h.lockedUntil) <= now) {
      effectiveStatus = 'AVAILABLE';
    }
    holdMap.set(h.startTime, { ...h, effectiveStatus });
  }
  const bookingMap = new Map(bookings.map((b) => [b.startTime, b]));

  const advancePercent = turf.advancePercentage || 30;
  return STANDARD_SLOTS.map((tpl) => {
    const hold = holdMap.get(tpl.startTime);
    const booking = bookingMap.get(tpl.startTime);
    const status = hold ? hold.effectiveStatus : 'AVAILABLE';
    const price = formatSlotPrice(turf, tpl.tier);
    const advanceAmount = Math.round((price * advancePercent) / 100);
    const isHeldByMe = Boolean(
      userId && hold && status === 'HELD' && String(hold.heldByUserId) === String(userId)
    );

    return {
      ...tpl,
      timeWindow: `${tpl.startTime} - ${tpl.endTime}`,
      price,
      advanceAmount,
      dueAtVenue: price - advanceAmount,
      status,
      isHeldByMe,
      booking: booking
        ? {
            _id: booking._id,
            bookingRef: booking.bookingRef,
            playerName: booking.isWalkIn
              ? booking.walkInName
              : booking.customerId?.fullName || 'Customer',
            isWalkIn: booking.isWalkIn,
          }
        : null,
    };
  });
};

// =========================================================================
// CUSTOMER INTERACTIVE BOOKING FLOW (Telegram-style Inline Keyboards)
// =========================================================================

const customerShowTurfs = async (intro = 'Select a verified Dhaka turf to start booking:') => {
  const turfs = await Turf.find({ verificationStatus: 'APPROVED', isActive: true })
    .select('name area hourlyRate offPeakHourlyRate')
    .sort({ 'ratingSummary.average': -1, name: 1 })
    .limit(12)
    .lean();

  if (turfs.length === 0) {
    return { reply: 'No approved Dhaka turfs are currently available for booking.', buttons: [] };
  }

  return {
    reply: intro,
    columns: 1,
    buttons: turfs.map((t) => ({
      label: `${t.name} (${t.area}) • BDT ${t.hourlyRate}`,
      action: 'CUSTOMER_PICK_TURF',
      payload: { turfId: String(t._id) },
    })),
  };
};

const customerShowDates = async (turfId) => {
  const turf = await Turf.findOne({ _id: turfId, verificationStatus: 'APPROVED', isActive: true })
    .select('name area hourlyRate offPeakHourlyRate')
    .lean();

  if (!turf) {
    return customerShowTurfs('That venue is unavailable. Please choose another turf:');
  }

  return {
    reply: `Venue selected: ${turf.name} (${turf.area}).\nDaytime Off-Peak: BDT ${turf.offPeakHourlyRate || Math.round(turf.hourlyRate * 0.72)} | Prime Floodlit: BDT ${turf.hourlyRate}.\n\nPick a match date:`,
    columns: 2,
    buttons: [
      ...getNext7Days().map((d) => ({
        label: d.label,
        action: 'CUSTOMER_PICK_DATE',
        payload: { turfId: String(turf._id), slotDate: d.iso },
      })),
      { label: '← Change Venue', action: 'CUSTOMER_START_BOOKING', payload: {}, variant: 'secondary' },
    ],
  };
};

const customerShowSlots = async (turfId, slotDate, userId, prefixMsg = '') => {
  const turf = await Turf.findOne({ _id: turfId, verificationStatus: 'APPROVED', isActive: true }).lean();
  if (!turf) return customerShowTurfs('That venue is unavailable. Choose another turf:');

  const slots = await getLiveSlotsForDate(turf, slotDate, userId);
  const available = slots.filter((s) => s.status === 'AVAILABLE' || s.isHeldByMe);

  if (available.length === 0) {
    return {
      reply: `${prefixMsg ? `${prefixMsg}\n\n` : ''}All 12 slots at ${turf.name} on ${slotDate} are currently booked or blocked. Pick another date:`,
      columns: 2,
      buttons: getNext7Days().map((d) => ({
        label: d.label,
        action: 'CUSTOMER_PICK_DATE',
        payload: { turfId: String(turf._id), slotDate: d.iso },
      })),
    };
  }

  return {
    reply: `${prefixMsg ? `${prefixMsg}\n\n` : ''}Available 1.5-hour slots at ${turf.name} on ${slotDate} (${available.length} open).\nTap a slot to lock it for 10 minutes:`,
    columns: 2,
    buttons: [
      ...available.map((s) => ({
        label: `${toTime12(s.startTime)} • ৳${s.price}`,
        action: 'CUSTOMER_HOLD_SLOT',
        payload: { turfId: String(turf._id), slotDate, startTime: s.startTime },
      })),
      {
        label: '← Change Date',
        action: 'CUSTOMER_PICK_TURF',
        payload: { turfId: String(turf._id) },
        variant: 'secondary',
      },
    ],
  };
};

const customerHoldSlot = async ({ turfId, slotDate, startTime, userId }) => {
  const turf = await Turf.findOne({ _id: turfId, verificationStatus: 'APPROVED', isActive: true }).lean();
  if (!turf) return { reply: 'Venue not found or no longer active.', buttons: [] };

  const tpl = STANDARD_SLOTS.find((s) => s.startTime === startTime);
  if (!tpl) return customerShowSlots(turfId, slotDate, userId, 'Invalid time slot selected.');

  const price = formatSlotPrice(turf, tpl.tier);
  const advancePercent = turf.advancePercentage || 30;
  const advanceAmount = Math.round((price * advancePercent) / 100);
  const dueAtVenue = price - advanceAmount;

  const now = new Date();
  const lockedUntil = new Date(now.getTime() + 10 * 60 * 1000);
  const sessionToken = `AI-USER-${String(userId)}`;

  let slotHold = null;
  try {
    slotHold = await SlotHold.findOneAndUpdate(
      {
        turfId: turf._id,
        slotDate,
        startTime: tpl.startTime,
        $or: [
          { status: 'AVAILABLE' },
          { status: 'HELD', lockedUntil: { $lte: now } },
          { status: 'HELD', heldByUserId: userId },
          { status: 'HELD', holderSessionId: sessionToken },
        ],
      },
      {
        $set: {
          endTime: tpl.endTime,
          tier: tpl.tier,
          price,
          advanceAmount,
          status: 'HELD',
          heldByUserId: userId,
          holderSessionId: sessionToken,
          lockedUntil,
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
  }

  if (!slotHold) {
    return customerShowSlots(
      turfId,
      slotDate,
      userId,
      `Sorry, ${tpl.startTime} - ${tpl.endTime} on ${slotDate} was just taken or blocked.`
    );
  }

  const checkout = {
    turf: {
      _id: String(turf._id),
      name: turf.name,
      area: turf.area,
      address: turf.address,
      dimensions: turf.dimensions,
      advancePercentage: advancePercent,
    },
    selectedSlot: {
      slotHoldId: String(slotHold._id),
      startTime: tpl.startTime,
      endTime: tpl.endTime,
      timeWindow: `${tpl.startTime} - ${tpl.endTime}`,
      tier: tpl.tier,
      label: tpl.label,
      price,
      advanceAmount,
      dueAtVenue,
      lockedUntil: slotHold.lockedUntil,
    },
    selectedDate: slotDate,
  };

  return {
    reply:
      `Slot locked for 10 minutes!\n` +
      `Venue: ${turf.name} (${turf.area})\n` +
      `Date: ${slotDate} | Time: ${tpl.startTime} - ${tpl.endTime}\n` +
      `Total: BDT ${price.toLocaleString()} | Advance (${advancePercent}%): BDT ${advanceAmount.toLocaleString()} | Due at Venue: BDT ${dueAtVenue.toLocaleString()}\n\n` +
      `Click below to complete payment & generate your QR pass:`,
    checkout,
    columns: 2,
    buttons: [
      {
        label: 'Release Hold',
        action: 'CUSTOMER_RELEASE_HOLD',
        payload: { slotHoldId: String(slotHold._id) },
        variant: 'danger',
      },
      {
        label: 'Pick Another Slot',
        action: 'CUSTOMER_PICK_DATE',
        payload: { turfId: String(turf._id), slotDate },
        variant: 'secondary',
      },
    ],
  };
};

const customerReleaseHold = async (slotHoldId, userId) => {
  const released = await SlotHold.findOneAndUpdate(
    { _id: slotHoldId, status: 'HELD', heldByUserId: userId },
    { $set: { status: 'AVAILABLE', lockedUntil: null, heldByUserId: null, holderSessionId: null } },
    { returnDocument: 'after' }
  );

  if (!released) {
    return {
      reply: 'That hold was already released, confirmed, or expired.',
      buttons: [{ label: 'Book a Slot', action: 'CUSTOMER_START_BOOKING', payload: {} }],
    };
  }

  return {
    reply: `Released your hold for ${released.slotDate} (${released.startTime} - ${released.endTime}). The slot is available again.`,
    buttons: [{ label: 'Book Another Slot', action: 'CUSTOMER_START_BOOKING', payload: {} }],
  };
};

// =========================================================================
// TURF OWNER INTERACTIVE ACTIONS (Strictly Scoped to ownerId === userId)
// =========================================================================

const getOwnedTurfs = (ownerId) =>
  Turf.find({ ownerId })
    .select('name area address hourlyRate offPeakHourlyRate advancePercentage verificationStatus')
    .sort({ createdAt: -1 })
    .lean();

const verifyOwnedTurf = (turfId, ownerId) => Turf.findOne({ _id: turfId, ownerId });

const ownerActionHub = (intro = 'Choose an action to manage your turf:') => ({
  reply: intro,
  columns: 2,
  buttons: [
    { label: 'Block / Unblock Slot', action: 'OWNER_START_SCHEDULE', payload: {} },
    { label: 'Block Full Day', action: 'OWNER_START_BLOCK_DAY', payload: {} },
    { label: "Cancel Day's Bookings", action: 'OWNER_START_CANCEL_DAY', payload: {}, variant: 'danger' },
    { label: 'Add Walk-In Booking', action: 'OWNER_START_WALKIN', payload: {} },
    { label: 'Update Pitch Rates', action: 'OWNER_START_RATES', payload: {}, variant: 'secondary' },
  ],
});

const ownerPickVenueOrContinue = async (ownerId, nextAction, promptText) => {
  const turfs = await getOwnedTurfs(ownerId);
  if (turfs.length === 0) {
    return {
      reply: 'You have no registered turfs yet. Add your first venue from the Owner Dashboard (/owner/dashboard).',
      buttons: [],
    };
  }
  if (turfs.length === 1) {
    return { autoTurf: turfs[0] };
  }
  return {
    reply: promptText,
    columns: 1,
    buttons: turfs.map((t) => ({
      label: `${t.name} (${t.area})`,
      action: nextAction,
      payload: { turfId: String(t._id) },
    })),
  };
};

const ownerShowDatesFor = async (ownerId, turfId, nextAction, title) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or not owned by your account.', buttons: [] };

  return {
    reply: `${title} — ${turf.name} (${turf.area}).\nSelect a date:`,
    columns: 2,
    buttons: [
      ...getNext7Days().map((d) => ({
        label: d.label,
        action: nextAction,
        payload: { turfId: String(turf._id), slotDate: d.iso },
      })),
      { label: '← Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' },
    ],
  };
};

const ownerShowScheduleSlots = async (ownerId, turfId, slotDate, prefixMsg = '') => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const slots = await getLiveSlotsForDate(turf, slotDate);
  const buttons = slots
    .filter((s) => s.status === 'AVAILABLE' || s.status === 'BLOCKED')
    .map((s) => ({
      label:
        s.status === 'BLOCKED'
          ? `Unblock ${toTime12(s.startTime)}`
          : `Block ${toTime12(s.startTime)}`,
      action: 'OWNER_TOGGLE_SLOT',
      payload: { turfId: String(turf._id), slotDate, startTime: s.startTime },
      variant: s.status === 'BLOCKED' ? 'primary' : 'secondary',
    }));

  const bookedCount = slots.filter((s) => s.status === 'BOOKED').length;
  const blockedCount = slots.filter((s) => s.status === 'BLOCKED').length;
  const openCount = slots.filter((s) => s.status === 'AVAILABLE').length;

  return {
    reply:
      `${prefixMsg ? `${prefixMsg}\n\n` : ''}${turf.name} • ${slotDate}\n` +
      `Open: ${openCount} | Blocked: ${blockedCount} | Booked: ${bookedCount}\n` +
      `Tap any slot below to block or unblock it:`,
    columns: 2,
    buttons: [
      ...buttons,
      {
        label: 'Block All Open Slots',
        action: 'OWNER_PROMPT_BLOCK_DAY',
        payload: { turfId: String(turf._id), slotDate },
        variant: 'danger',
      },
      {
        label: '← Change Date',
        action: 'OWNER_SCHEDULE_DATES',
        payload: { turfId: String(turf._id) },
        variant: 'secondary',
      },
    ],
  };
};

const ownerToggleSlot = async (ownerId, turfId, slotDate, startTime) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const tpl = STANDARD_SLOTS.find((s) => s.startTime === startTime);
  if (!tpl) return ownerShowScheduleSlots(ownerId, turfId, slotDate, 'Invalid slot.');

  const existing = await SlotHold.findOne({ turfId: turf._id, slotDate, startTime });
  const now = new Date();

  if (existing) {
    if (existing.status === 'BOOKED') {
      return ownerShowScheduleSlots(
        ownerId,
        turfId,
        slotDate,
        `Cannot block ${tpl.startTime} - ${tpl.endTime} because it is already booked. Cancel the booking first if needed.`
      );
    }
    if (existing.status === 'HELD' && existing.lockedUntil && new Date(existing.lockedUntil) > now) {
      return ownerShowScheduleSlots(
        ownerId,
        turfId,
        slotDate,
        `Cannot block ${tpl.startTime} - ${tpl.endTime} right now — a customer is actively checking out.`
      );
    }
    existing.status = existing.status === 'BLOCKED' ? 'AVAILABLE' : 'BLOCKED';
    existing.lockedUntil = null;
    await existing.save();
    return {
      ...(await ownerShowScheduleSlots(
        ownerId,
        turfId,
        slotDate,
        `Updated: ${tpl.startTime} - ${tpl.endTime} on ${slotDate} is now ${existing.status}.`
      )),
      mutated: true,
    };
  }

  const price = formatSlotPrice(turf, tpl.tier);
  await SlotHold.create({
    turfId: turf._id,
    slotDate,
    startTime: tpl.startTime,
    endTime: tpl.endTime,
    tier: tpl.tier,
    price,
    advanceAmount: Math.round((price * (turf.advancePercentage || 30)) / 100),
    status: 'BLOCKED',
  });

  return {
    ...(await ownerShowScheduleSlots(
      ownerId,
      turfId,
      slotDate,
      `Blocked ${tpl.startTime} - ${tpl.endTime} on ${slotDate} for maintenance.`
    )),
    mutated: true,
  };
};

const ownerPromptBlockFullDay = async (ownerId, turfId, slotDate) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const slots = await getLiveSlotsForDate(turf, slotDate);
  const openCount = slots.filter((s) => s.status === 'AVAILABLE').length;
  const bookedCount = slots.filter((s) => s.status === 'BOOKED').length;

  if (openCount === 0) {
    return {
      reply: `No open slots left to block at ${turf.name} on ${slotDate} (${bookedCount} booked).`,
      buttons: [{ label: '← Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' }],
    };
  }

  return {
    reply: `Confirm blocking all ${openCount} open slot(s) at ${turf.name} on ${slotDate} for maintenance? (${bookedCount} existing booking(s) will remain untouched.)`,
    columns: 2,
    buttons: [
      {
        label: `Confirm Block (${openCount})`,
        action: 'OWNER_CONFIRM_BLOCK_DAY',
        payload: { turfId: String(turf._id), slotDate },
        variant: 'danger',
      },
      { label: 'Cancel', action: 'CANCEL_ACTION', payload: {}, variant: 'secondary' },
    ],
  };
};

const ownerConfirmBlockFullDay = async (ownerId, turfId, slotDate) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const now = new Date();
  let blockedNow = 0;

  for (const tpl of STANDARD_SLOTS) {
    const existing = await SlotHold.findOne({ turfId: turf._id, slotDate, startTime: tpl.startTime });
    if (existing) {
      const activeHold = existing.status === 'HELD' && existing.lockedUntil && new Date(existing.lockedUntil) > now;
      if (existing.status === 'BOOKED' || existing.status === 'BLOCKED' || activeHold) continue;
      existing.status = 'BLOCKED';
      existing.lockedUntil = null;
      await existing.save();
      blockedNow += 1;
    } else {
      const price = formatSlotPrice(turf, tpl.tier);
      await SlotHold.create({
        turfId: turf._id,
        slotDate,
        startTime: tpl.startTime,
        endTime: tpl.endTime,
        tier: tpl.tier,
        price,
        advanceAmount: Math.round((price * (turf.advancePercentage || 30)) / 100),
        status: 'BLOCKED',
      });
      blockedNow += 1;
    }
  }

  return {
    reply: `Done! Blocked ${blockedNow} open slot(s) at ${turf.name} on ${slotDate} for maintenance.`,
    mutated: true,
    columns: 2,
    buttons: [
      {
        label: 'View Day Schedule',
        action: 'OWNER_VIEW_SCHEDULE',
        payload: { turfId: String(turf._id), slotDate },
      },
      { label: 'Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' },
    ],
  };
};

const ownerPromptCancelDay = async (ownerId, turfId, slotDate) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const bookings = await Booking.find({
    turfId: turf._id,
    slotDate,
    status: 'CONFIRMED',
  })
    .populate('customerId', 'fullName')
    .sort({ startTime: 1 })
    .lean();

  if (bookings.length === 0) {
    return {
      reply: `There are no active CONFIRMED bookings at ${turf.name} on ${slotDate}.`,
      columns: 2,
      buttons: [
        {
          label: 'Pick Another Date',
          action: 'OWNER_CANCEL_DAY_DATES',
          payload: { turfId: String(turf._id) },
        },
        { label: 'Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' },
      ],
    };
  }

  const lines = bookings.map(
    (b) =>
      `• ${b.bookingRef} | ${b.startTime}-${b.endTime} | ${b.isWalkIn ? b.walkInName : b.customerId?.fullName || 'Customer'} (BDT ${b.totalPrice})`
  );

  return {
    reply: `Found ${bookings.length} confirmed booking(s) at ${turf.name} on ${slotDate}:\n${lines.join('\n')}\n\nConfirm cancellation (slots will automatically reopen as AVAILABLE):`,
    columns: 1,
    buttons: [
      {
        label: `Confirm Cancel All (${bookings.length}) Bookings on ${slotDate}`,
        action: 'OWNER_CONFIRM_CANCEL_DAY',
        payload: { turfId: String(turf._id), slotDate },
        variant: 'danger',
      },
      ...bookings.slice(0, 4).map((b) => ({
        label: `Cancel Only ${b.bookingRef} (${toTime12(b.startTime)})`,
        action: 'OWNER_CONFIRM_CANCEL_ONE',
        payload: { bookingId: String(b._id) },
        variant: 'secondary',
      })),
      { label: 'Abort (Keep Bookings)', action: 'CANCEL_ACTION', payload: {}, variant: 'secondary' },
    ],
  };
};

const ownerConfirmCancelDay = async (ownerId, turfId, slotDate) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const bookings = await Booking.find({ turfId: turf._id, slotDate, status: 'CONFIRMED' });
  if (bookings.length === 0) {
    return { reply: `No confirmed bookings left to cancel on ${slotDate}.`, buttons: [] };
  }

  const holdIds = [];
  for (const b of bookings) {
    b.status = 'CANCELLED';
    await b.save();
    if (b.slotHoldId) holdIds.push(b.slotHoldId);
  }

  if (holdIds.length > 0) {
    await SlotHold.updateMany(
      { _id: { $in: holdIds } },
      { $set: { status: 'AVAILABLE', lockedUntil: null, heldByUserId: null, holderSessionId: null } }
    );
  }

  return {
    reply: `Cancelled ${bookings.length} booking(s) at ${turf.name} on ${slotDate}. All ${holdIds.length} slot(s) have been released back to AVAILABLE.`,
    mutated: true,
    columns: 2,
    buttons: [
      {
        label: `Block ${slotDate} Now`,
        action: 'OWNER_PROMPT_BLOCK_DAY',
        payload: { turfId: String(turf._id), slotDate },
      },
      { label: 'Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' },
    ],
  };
};

const ownerConfirmCancelOne = async (ownerId, bookingId) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) return { reply: 'Booking not found.', buttons: [] };

  const turf = await verifyOwnedTurf(booking.turfId, ownerId);
  if (!turf) return { reply: 'Unauthorized to cancel this booking.', buttons: [] };

  if (booking.status === 'CANCELLED') {
    return { reply: `Booking ${booking.bookingRef} is already cancelled.`, buttons: [] };
  }

  booking.status = 'CANCELLED';
  await booking.save();

  if (booking.slotHoldId) {
    await SlotHold.findByIdAndUpdate(booking.slotHoldId, {
      $set: { status: 'AVAILABLE', lockedUntil: null, heldByUserId: null, holderSessionId: null },
    });
  }

  return {
    reply: `Cancelled booking ${booking.bookingRef} (${booking.slotDate}, ${booking.startTime}-${booking.endTime}) at ${turf.name}. The slot is now AVAILABLE again.`,
    mutated: true,
    buttons: [{ label: 'Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' }],
  };
};

const ownerShowWalkInSlots = async (ownerId, turfId, slotDate) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const slots = await getLiveSlotsForDate(turf, slotDate);
  const openSlots = slots.filter((s) => s.status === 'AVAILABLE');

  if (openSlots.length === 0) {
    return {
      reply: `No open slots available for walk-in at ${turf.name} on ${slotDate}.`,
      buttons: [{ label: '← Pick Another Date', action: 'OWNER_WALKIN_DATES', payload: { turfId: String(turf._id) }, variant: 'secondary' }],
    };
  }

  return {
    reply: `Pick an open slot at ${turf.name} on ${slotDate} to log a Counter Walk-In booking:`,
    columns: 2,
    buttons: [
      ...openSlots.map((s) => ({
        label: `${toTime12(s.startTime)} • ৳${s.price}`,
        action: 'OWNER_CONFIRM_WALKIN',
        payload: { turfId: String(turf._id), slotDate, startTime: s.startTime, walkInName: 'Counter Walk-In' },
      })),
      { label: '← Change Date', action: 'OWNER_WALKIN_DATES', payload: { turfId: String(turf._id) }, variant: 'secondary' },
    ],
  };
};

const ownerConfirmWalkIn = async (ownerId, { turfId, slotDate, startTime, walkInName = 'Counter Walk-In' }) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  const tpl = STANDARD_SLOTS.find((s) => s.startTime === startTime);
  if (!tpl) return { reply: 'Invalid time slot.', buttons: [] };

  const now = new Date();
  const slotPrice = formatSlotPrice(turf, tpl.tier);
  const advanceAmount = Math.round((slotPrice * (turf.advancePercentage || 30)) / 100);

  let slotHold = null;
  try {
    slotHold = await SlotHold.findOneAndUpdate(
      {
        turfId: turf._id,
        slotDate,
        startTime: tpl.startTime,
        $or: [
          { status: 'AVAILABLE' },
          { status: 'BLOCKED' },
          { status: 'HELD', lockedUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          endTime: tpl.endTime,
          tier: tpl.tier,
          price: slotPrice,
          advanceAmount,
          status: 'BOOKED',
          lockedUntil: null,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
  }

  if (!slotHold) {
    return {
      reply: `Could not add walk-in: ${tpl.startTime} - ${tpl.endTime} on ${slotDate} is already booked or held.`,
      buttons: [{ label: 'Pick Another Slot', action: 'OWNER_WALKIN_SLOTS', payload: { turfId: String(turf._id), slotDate } }],
    };
  }

  const bookingRef = `WK-${slotDate.replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const booking = await Booking.create({
    bookingRef,
    isWalkIn: true,
    walkInName: walkInName.trim() || 'Counter Walk-In',
    walkInPhone: '',
    turfId: turf._id,
    slotHoldId: slotHold._id,
    slotDate,
    startTime: tpl.startTime,
    endTime: tpl.endTime,
    totalPrice: slotPrice,
    advanceAmount: slotPrice,
    dueAmountAtVenue: 0,
    status: 'CONFIRMED',
    qrPayload: JSON.stringify({ ref: bookingRef, walkIn: walkInName.trim(), slotDate, startTime: tpl.startTime }),
  });

  return {
    reply: `Walk-in booking confirmed!\nRef: ${booking.bookingRef}\nVenue: ${turf.name}\nPlayer: ${booking.walkInName}\nSlot: ${slotDate} • ${tpl.startTime} - ${tpl.endTime} (BDT ${slotPrice.toLocaleString()})`,
    mutated: true,
    buttons: [{ label: 'Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' }],
  };
};

const ownerConfirmUpdateRates = async (ownerId, { turfId, hourlyRate, offPeakHourlyRate, advancePercentage }) => {
  const turf = await verifyOwnedTurf(turfId, ownerId);
  if (!turf) return { reply: 'Venue not found or unauthorized.', buttons: [] };

  if (hourlyRate) turf.hourlyRate = Number(hourlyRate);
  if (offPeakHourlyRate) turf.offPeakHourlyRate = Number(offPeakHourlyRate);
  if (advancePercentage) turf.advancePercentage = Number(advancePercentage);
  await turf.save();

  return {
    reply:
      `Rates updated for ${turf.name}!\n` +
      `Prime Floodlit: BDT ${turf.hourlyRate.toLocaleString()}\n` +
      `Daytime Off-Peak: BDT ${(turf.offPeakHourlyRate || Math.round(turf.hourlyRate * 0.72)).toLocaleString()}\n` +
      `Advance Deposit: ${turf.advancePercentage}%`,
    mutated: true,
    buttons: [{ label: 'Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' }],
  };
};

// =========================================================================
// NATURAL LANGUAGE INTENT ROUTER (Customer & Owner ONLY — Admin excluded)
// =========================================================================

export const tryHandleNaturalLanguageAction = async ({ role, userId, message }) => {
  const lower = message.toLowerCase();

  // CUSTOMER: Natural-language slot booking / availability check
  if (role === 'CUSTOMER') {
    const wantsBook =
      /\b(book(\s+a)?\s*(slot|turf|field|pitch|match)?|reserve(\s+a)?\s*(slot|turf|field|pitch)?|hold(\s+a)?\s*(slot|turf|field|pitch)?|i\s+want\s+to\s+book|check\s+(free|open|available)\s+slots?)\b/i.test(
        lower
      ) && !/\b(how\s+does|what\s+is|where\s+do|my\s+bookings?|qr\s*pass)\b/i.test(lower);

    if (!wantsBook) return null;

    const turfs = await Turf.find({ verificationStatus: 'APPROVED', isActive: true }).lean();
    const matchedTurf = matchTurfFromText(turfs, message);
    const matchedDate = parseDateFromText(message);
    const matchedSlot = parseSlotFromText(message);

    if (matchedTurf && matchedDate && matchedSlot) {
      return customerHoldSlot({
        turfId: matchedTurf._id,
        slotDate: matchedDate,
        startTime: matchedSlot.startTime,
        userId,
      });
    }
    if (matchedTurf && matchedDate) {
      return customerShowSlots(matchedTurf._id, matchedDate, userId);
    }
    if (matchedTurf) {
      return customerShowDates(matchedTurf._id);
    }
    return customerShowTurfs(
      matchedDate
        ? `Pick a Dhaka turf to view open slots for ${matchedDate}:`
        : 'Select a Dhaka turf to start booking:'
    );
  }

  // TURF_OWNER: Natural-language venue management actions
  if (role === 'TURF_OWNER') {
    const ownedTurfs = await getOwnedTurfs(userId);
    if (ownedTurfs.length === 0) return null;

    const matchedTurf = matchTurfFromText(ownedTurfs, message) || (ownedTurfs.length === 1 ? ownedTurfs[0] : null);
    const matchedDate = parseDateFromText(message);
    const matchedSlot = parseSlotFromText(message);

    // 1. Cancel specific booking reference (BK-... or WK-...)
    const refMatch = message.match(/\b((?:BK|WK)-\d{8}-[A-Z0-9]{4})\b/i);
    if (refMatch && /\bcancel\b/i.test(lower)) {
      const booking = await Booking.findOne({
        bookingRef: refMatch[1].toUpperCase(),
        turfId: { $in: ownedTurfs.map((t) => t._id) },
      }).lean();
      if (!booking) {
        return { reply: `No booking with reference ${refMatch[1].toUpperCase()} was found on your venues.`, buttons: [] };
      }
      return {
        reply: `Confirm cancelling booking ${booking.bookingRef} (${booking.slotDate} • ${booking.startTime}-${booking.endTime})? The slot will automatically reopen as AVAILABLE.`,
        columns: 2,
        buttons: [
          { label: `Confirm Cancel ${booking.bookingRef}`, action: 'OWNER_CONFIRM_CANCEL_ONE', payload: { bookingId: String(booking._id) }, variant: 'danger' },
          { label: 'Abort', action: 'CANCEL_ACTION', payload: {}, variant: 'secondary' },
        ],
      };
    }

    // 2. Cancel a day's bookings
    if (/\bcancel\b/i.test(lower) && /\b(booking|bookings|day|today|tomorrow|all|schedule|slot|monday|tuesday|wednesday|thursday|friday|saturday|sunday|20\d{2}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(lower)) {
      if (matchedTurf && matchedDate) {
        return ownerPromptCancelDay(userId, matchedTurf._id, matchedDate);
      }
      if (matchedTurf) {
        return ownerShowDatesFor(userId, matchedTurf._id, 'OWNER_PROMPT_CANCEL_DAY', "Cancel Day's Bookings");
      }
      return ownerPickVenueOrContinue(userId, 'OWNER_CANCEL_DAY_DATES', 'Select which venue you want to cancel bookings on:');
    }

    // 3. Block full day OR block/unblock single slot
    if (/\b(block|unblock|close|maintenance)\b/i.test(lower) && !/\bhow\s+do\s+i\b/i.test(lower)) {
      const wantsFullDay = /\b(full\s*day|whole\s*day|entire\s*day|all\s*slots?)\b/i.test(lower);
      if (wantsFullDay) {
        if (matchedTurf && matchedDate) return ownerPromptBlockFullDay(userId, matchedTurf._id, matchedDate);
        if (matchedTurf) return ownerShowDatesFor(userId, matchedTurf._id, 'OWNER_PROMPT_BLOCK_DAY', 'Block Full Day');
        return ownerPickVenueOrContinue(userId, 'OWNER_BLOCK_DAY_DATES', 'Select which venue to block for a full day:');
      }
      if (matchedTurf && matchedDate && matchedSlot) {
        return ownerToggleSlot(userId, matchedTurf._id, matchedDate, matchedSlot.startTime);
      }
      if (matchedTurf && matchedDate) {
        return ownerShowScheduleSlots(userId, matchedTurf._id, matchedDate);
      }
      if (matchedTurf) {
        return ownerShowDatesFor(userId, matchedTurf._id, 'OWNER_VIEW_SCHEDULE', 'Block / Unblock Slots');
      }
      return ownerPickVenueOrContinue(userId, 'OWNER_SCHEDULE_DATES', 'Select which venue schedule to modify:');
    }

    // 4. Add walk-in booking
    if (/\bwalk[\s-]*in\b/i.test(lower) && !/\bhow\s+do\s+i\b/i.test(lower)) {
      const nameMatch = message.match(/\bfor\s+([A-Za-z][A-Za-z\s.'-]{1,35}?)(?:\s+(?:on|at|today|tomorrow|from|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d)|$)/i);
      const walkInName = nameMatch ? nameMatch[1].trim() : 'Counter Walk-In';
      if (matchedTurf && matchedDate && matchedSlot) {
        return ownerConfirmWalkIn(userId, {
          turfId: matchedTurf._id,
          slotDate: matchedDate,
          startTime: matchedSlot.startTime,
          walkInName,
        });
      }
      if (matchedTurf && matchedDate) return ownerShowWalkInSlots(userId, matchedTurf._id, matchedDate);
      if (matchedTurf) return ownerShowDatesFor(userId, matchedTurf._id, 'OWNER_WALKIN_SLOTS', 'Add Walk-In Booking');
      return ownerPickVenueOrContinue(userId, 'OWNER_WALKIN_DATES', 'Select which venue to add a walk-in booking to:');
    }

    // 5. Update pitch rates
    if (/\b(change|update|set)\b/i.test(lower) && /\b(rate|rates|price|pricing|peak|off[\s-]*peak|advance)\b/i.test(lower)) {
      const peakMatch = lower.match(/(?:peak|hourly|prime)\s*(?:rate|price)?\s*(?:to|=)?\s*(?:bdt|৳)?\s*(\d{3,5})/);
      const offPeakMatch = lower.match(/off[\s-]*peak\s*(?:rate|price)?\s*(?:to|=)?\s*(?:bdt|৳)?\s*(\d{3,5})/);
      const advMatch = lower.match(/advance\s*(?:deposit|percentage|%)?\s*(?:to|=)?\s*(\d{2,3})\s*%?/);
      const fallbackPrice = !peakMatch && !offPeakMatch ? lower.match(/(?:rate|price)\s*(?:to|=)?\s*(?:bdt|৳)?\s*(\d{3,5})/) : null;

      const hourlyRate = peakMatch ? Number(peakMatch[1]) : fallbackPrice ? Number(fallbackPrice[1]) : null;
      const offPeakHourlyRate = offPeakMatch ? Number(offPeakMatch[1]) : null;
      const advancePercentage = advMatch ? Number(advMatch[1]) : null;

      if (matchedTurf && (hourlyRate || offPeakHourlyRate || advancePercentage)) {
        const parts = [];
        if (hourlyRate) parts.push(`Prime Floodlit: BDT ${hourlyRate}`);
        if (offPeakHourlyRate) parts.push(`Daytime Off-Peak: BDT ${offPeakHourlyRate}`);
        if (advancePercentage) parts.push(`Advance Deposit: ${advancePercentage}%`);
        return {
          reply: `Confirm updating rates for ${matchedTurf.name}?\n${parts.join(' | ')}`,
          columns: 2,
          buttons: [
            {
              label: 'Confirm Rate Update',
              action: 'OWNER_CONFIRM_RATES',
              payload: { turfId: String(matchedTurf._id), hourlyRate, offPeakHourlyRate, advancePercentage },
              variant: 'primary',
            },
            { label: 'Cancel', action: 'CANCEL_ACTION', payload: {}, variant: 'secondary' },
          ],
        };
      }

      return {
        reply:
          'To update your pitch rates, type a command like:\n"Change peak rate to 2800"\n"Set off-peak rate to 1700 and advance to 25%"',
        buttons: [{ label: '← Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' }],
      };
    }

    // 6. Generic "manage field / owner actions" menu trigger
    if (/\b(manage\s*(my\s*)?(field|turf|slots?|schedule)|owner\s*actions?|modify\s*(my\s*)?(field|dates?|slots?))\b/i.test(lower)) {
      return ownerActionHub();
    }
  }

  return null;
};

// =========================================================================
// INLINE BUTTON CALLBACK DISPATCHER (POST /api/v1/chatbot/action)
// =========================================================================

export const executeChatbotAction = async ({ role, userId, action, payload = {} }) => {
  if (action === 'CANCEL_ACTION') {
    return { reply: 'Action cancelled. No changes were made.', buttons: [] };
  }

  // Customer-only actions
  if (action.startsWith('CUSTOMER_')) {
    if (role !== 'CUSTOMER') {
      return { reply: 'Access restricted: Only Customers can perform player booking actions.', restricted: true };
    }
    if (action === 'CUSTOMER_START_BOOKING') return customerShowTurfs();
    if (action === 'CUSTOMER_PICK_TURF') return customerShowDates(payload.turfId);
    if (action === 'CUSTOMER_PICK_DATE') return customerShowSlots(payload.turfId, payload.slotDate, userId);
    if (action === 'CUSTOMER_HOLD_SLOT') {
      return customerHoldSlot({
        turfId: payload.turfId,
        slotDate: payload.slotDate,
        startTime: payload.startTime,
        userId,
      });
    }
    if (action === 'CUSTOMER_RELEASE_HOLD') return customerReleaseHold(payload.slotHoldId, userId);
  }

  // Owner-only actions (strictly NOT available to Customer or Admin)
  if (action.startsWith('OWNER_')) {
    if (role !== 'TURF_OWNER') {
      return { reply: 'Access restricted: Only Turf Owners can manage field schedules and bookings.', restricted: true };
    }
    if (action === 'OWNER_MENU') return ownerActionHub();

    if (action === 'OWNER_START_SCHEDULE') {
      const step = await ownerPickVenueOrContinue(userId, 'OWNER_SCHEDULE_DATES', 'Select a venue to block/unblock slots:');
      return step.autoTurf
        ? ownerShowDatesFor(userId, step.autoTurf._id, 'OWNER_VIEW_SCHEDULE', 'Block / Unblock Slots')
        : step;
    }
    if (action === 'OWNER_SCHEDULE_DATES') {
      return ownerShowDatesFor(userId, payload.turfId, 'OWNER_VIEW_SCHEDULE', 'Block / Unblock Slots');
    }
    if (action === 'OWNER_VIEW_SCHEDULE') {
      return ownerShowScheduleSlots(userId, payload.turfId, payload.slotDate);
    }
    if (action === 'OWNER_TOGGLE_SLOT') {
      return ownerToggleSlot(userId, payload.turfId, payload.slotDate, payload.startTime);
    }

    if (action === 'OWNER_START_BLOCK_DAY') {
      const step = await ownerPickVenueOrContinue(userId, 'OWNER_BLOCK_DAY_DATES', 'Select a venue to block for a full day:');
      return step.autoTurf
        ? ownerShowDatesFor(userId, step.autoTurf._id, 'OWNER_PROMPT_BLOCK_DAY', 'Block Full Day')
        : step;
    }
    if (action === 'OWNER_BLOCK_DAY_DATES') {
      return ownerShowDatesFor(userId, payload.turfId, 'OWNER_PROMPT_BLOCK_DAY', 'Block Full Day');
    }
    if (action === 'OWNER_PROMPT_BLOCK_DAY') {
      return ownerPromptBlockFullDay(userId, payload.turfId, payload.slotDate);
    }
    if (action === 'OWNER_CONFIRM_BLOCK_DAY') {
      return ownerConfirmBlockFullDay(userId, payload.turfId, payload.slotDate);
    }

    if (action === 'OWNER_START_CANCEL_DAY') {
      const step = await ownerPickVenueOrContinue(userId, 'OWNER_CANCEL_DAY_DATES', 'Select a venue to cancel bookings on:');
      return step.autoTurf
        ? ownerShowDatesFor(userId, step.autoTurf._id, 'OWNER_PROMPT_CANCEL_DAY', "Cancel Day's Bookings")
        : step;
    }
    if (action === 'OWNER_CANCEL_DAY_DATES') {
      return ownerShowDatesFor(userId, payload.turfId, 'OWNER_PROMPT_CANCEL_DAY', "Cancel Day's Bookings");
    }
    if (action === 'OWNER_PROMPT_CANCEL_DAY') {
      return ownerPromptCancelDay(userId, payload.turfId, payload.slotDate);
    }
    if (action === 'OWNER_CONFIRM_CANCEL_DAY') {
      return ownerConfirmCancelDay(userId, payload.turfId, payload.slotDate);
    }
    if (action === 'OWNER_CONFIRM_CANCEL_ONE') {
      return ownerConfirmCancelOne(userId, payload.bookingId);
    }

    if (action === 'OWNER_START_WALKIN') {
      const step = await ownerPickVenueOrContinue(userId, 'OWNER_WALKIN_DATES', 'Select a venue for a walk-in booking:');
      return step.autoTurf
        ? ownerShowDatesFor(userId, step.autoTurf._id, 'OWNER_WALKIN_SLOTS', 'Add Walk-In Booking')
        : step;
    }
    if (action === 'OWNER_WALKIN_DATES') {
      return ownerShowDatesFor(userId, payload.turfId, 'OWNER_WALKIN_SLOTS', 'Add Walk-In Booking');
    }
    if (action === 'OWNER_WALKIN_SLOTS') {
      return ownerShowWalkInSlots(userId, payload.turfId, payload.slotDate);
    }
    if (action === 'OWNER_CONFIRM_WALKIN') {
      return ownerConfirmWalkIn(userId, payload);
    }

    if (action === 'OWNER_START_RATES') {
      return {
        reply:
          'Type the new rate you want to set, for example:\n• "Change peak rate to 2800"\n• "Set off-peak rate to 1700"\n• "Set advance to 25%"',
        buttons: [{ label: '← Owner Actions', action: 'OWNER_MENU', payload: {}, variant: 'secondary' }],
      };
    }
    if (action === 'OWNER_CONFIRM_RATES') {
      return ownerConfirmUpdateRates(userId, payload);
    }
  }

  return { reply: 'Unknown action requested.', buttons: [] };
};
