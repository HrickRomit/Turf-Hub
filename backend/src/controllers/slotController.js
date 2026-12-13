import mongoose from 'mongoose';
import Turf from '../models/Turf.js';
import SlotHold from '../models/SlotHold.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// Standard 1.5-hour match windows per Proposal Pic 2
const DEFAULT_1_5_HOUR_SLOTS = [
    // Daytime Off-Peak Tiers (06:00 - 18:00)
    { startTime: '06:00', endTime: '07:30', tier: 'DAYTIME_OFF_PEAK', label: 'Morning Kickoff' },
    { startTime: '07:30', endTime: '09:00', tier: 'DAYTIME_OFF_PEAK', label: 'Early Match' },
    { startTime: '09:00', endTime: '10:30', tier: 'DAYTIME_OFF_PEAK', label: 'Morning Session' },
    { startTime: '10:30', endTime: '12:00', tier: 'DAYTIME_OFF_PEAK', label: 'Midday Match' },
    { startTime: '12:00', endTime: '13:30', tier: 'DAYTIME_OFF_PEAK', label: 'Afternoon Kickoff' },
    { startTime: '13:30', endTime: '15:00', tier: 'DAYTIME_OFF_PEAK', label: 'Afternoon Match' },
    { startTime: '15:00', endTime: '16:30', tier: 'DAYTIME_OFF_PEAK', label: 'Pre-Sunset Match' },
    { startTime: '16:30', endTime: '18:00', tier: 'DAYTIME_OFF_PEAK', label: 'Sunset Match' },
    // Prime Evening Floodlit Tiers (18:00 - 00:00)
    { startTime: '18:00', endTime: '19:30', tier: 'PRIME_EVENING_FLOODLIT', label: 'Prime Floodlit' },
    { startTime: '19:30', endTime: '21:00', tier: 'PRIME_EVENING_FLOODLIT', label: 'Peak Hour Match' },
    { startTime: '21:00', endTime: '22:30', tier: 'PRIME_EVENING_FLOODLIT', label: 'Late Floodlit Match' },
    { startTime: '22:30', endTime: '00:00', tier: 'PRIME_EVENING_FLOODLIT', label: 'Night Owl Match' },
];

/**
 * GET /api/v1/slots?turfId=...&date=YYYY-MM-DD&sessionId=...
 */
export const getTurfSlots = async (req, res) => {
    try {
        const { turfId, date, sessionId } = req.query;

        if (!turfId || !mongoose.Types.ObjectId.isValid(turfId)) {
            return sendError(res, 400, 'Valid turfId query parameter is required');
        }

        const slotDate = date || new Date().toISOString().split('T')[0];

        const turf = await Turf.findById(turfId).lean();
        if (!turf || !turf.isActive) {
            return sendError(res, 404, 'Turf arena not found or unavailable');
        }

        const peakRate = turf.hourlyRate || 2500;
        const offPeakRate = turf.offPeakHourlyRate || Math.round(peakRate * 0.72);
        const advancePercent = turf.advancePercentage || 30;

        const existingHolds = await SlotHold.find({ turfId, slotDate }).lean();
        const holdMap = new Map();
        const now = new Date();

        for (const hold of existingHolds) {
            if (hold.status === 'HELD' && hold.lockedUntil && new Date(hold.lockedUntil) <= now) {
                await SlotHold.updateOne(
                    { _id: hold._id },
                    { $set: { status: 'AVAILABLE', lockedUntil: null, heldByUserId: null, holderSessionId: null } }
                );
                hold.status = 'AVAILABLE';
                hold.lockedUntil = null;
            }
            holdMap.set(hold.startTime, hold);
        }

        const populatedSlots = DEFAULT_1_5_HOUR_SLOTS.map((template, idx) => {
            const existing = holdMap.get(template.startTime);
            const isPeak = template.tier === 'PRIME_EVENING_FLOODLIT';
            const slotPrice = isPeak ? peakRate : offPeakRate;
            const advanceAmount = Math.round((slotPrice * advancePercent) / 100);

            const status = existing ? existing.status : 'AVAILABLE';
            const isHeldByMe = Boolean(
                existing &&
                existing.status === 'HELD' &&
                sessionId &&
                existing.holderSessionId === sessionId
            );

            let secondsRemaining = 0;
            if (existing && existing.status === 'HELD' && existing.lockedUntil) {
                const diff = Math.floor((new Date(existing.lockedUntil).getTime() - now.getTime()) / 1000);
                secondsRemaining = Math.max(0, diff);
            }

            return {
                slotIndex: idx,
                slotHoldId: existing ? existing._id : null,
                startTime: template.startTime,
                endTime: template.endTime,
                timeWindow: `${template.startTime} - ${template.endTime}`,
                tier: template.tier,
                label: template.label,
                price: slotPrice,
                advanceAmount,
                dueAtVenue: slotPrice - advanceAmount,
                status,
                isHeldByMe,
                secondsRemaining,
                lockedUntil: existing?.lockedUntil || null,
            };
        });

        return sendSuccess(res, 200, 'Slot schedule retrieved successfully', {
            turfId,
            turfName: turf.name,
            turfAddress: turf.address,
            slotDate,
            daytimeSlots: populatedSlots.filter((s) => s.tier === 'DAYTIME_OFF_PEAK'),
            primeSlots: populatedSlots.filter((s) => s.tier === 'PRIME_EVENING_FLOODLIT'),
            allSlots: populatedSlots,
        });
    } catch (error) {
        console.error('[SlotController.getTurfSlots Error]:', error);
        return sendError(res, 500, 'Failed to fetch turf slots', error.message);
    }
};

/**
 * POST /api/v1/slots/hold (Atomic 10-Minute Hold)
 */
export const holdSlot = async (req, res) => {
    try {
        const { turfId, slotDate, startTime, endTime, sessionId, tier, price, advanceAmount } = req.body;

        if (!turfId || !slotDate || !startTime || !endTime) {
            return sendError(res, 400, 'Missing required fields');
        }

        const turf = await Turf.findById(turfId).select('isActive verificationStatus').lean();
        if (!turf || !turf.isActive || turf.verificationStatus !== 'APPROVED') {
            return sendError(res, 403, 'This venue is currently suspended or awaiting verification.');
        }

        const now = new Date();
        const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);
        const sessionToken = sessionId || `GUEST-${Date.now()}`;

        const slotHold = await SlotHold.findOneAndUpdate(
            {
                turfId,
                slotDate,
                startTime,
                $or: [
                    { status: 'AVAILABLE' },
                    { status: 'HELD', lockedUntil: { $lte: now } },
                    { status: 'HELD', holderSessionId: sessionToken },
                ],
            },
            {
                $set: {
                    endTime,
                    tier: tier || 'PRIME_EVENING_FLOODLIT',
                    price: Number(price) || 2500,
                    advanceAmount: Number(advanceAmount) || 750,
                    status: 'HELD',
                    holderSessionId: sessionToken,
                    lockedUntil: tenMinutesFromNow,
                },
            },
            {
                upsert: true,
                returnDocument: 'after',
                runValidators: true,
            }
        );

        if (!slotHold) {
            return sendError(res, 409, 'Slot is currently held by another squad or already booked.');
        }

        return sendSuccess(res, 201, 'Slot locked successfully for 10 minutes', {
            slotHoldId: slotHold._id,
            timeWindow: `${slotHold.startTime} - ${slotHold.endTime}`,
            price: slotHold.price,
            advanceAmount: slotHold.advanceAmount,
            dueAtVenue: slotHold.price - slotHold.advanceAmount,
            status: slotHold.status,
            lockedUntil: slotHold.lockedUntil,
            secondsRemaining: 600,
            sessionId: sessionToken,
        });
    } catch (error) {
        if (error.code === 11000) {
            return sendError(res, 409, 'Slot is currently locked by another squad. Choose another slot.');
        }
        return sendError(res, 500, 'Failed to lock slot', error.message);
    }
};