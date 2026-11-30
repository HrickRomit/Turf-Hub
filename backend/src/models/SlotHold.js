import mongoose from 'mongoose';

/**
 * SlotHold Schema per PRD Section 8.3 & FR-SLOT-02
 * Enforces atomic concurrency control using a compound unique index on [turfId, slotDate, startTime]
 * Status state machine: AVAILABLE -> HELD (10-min lock) -> BOOKED -> COMPLETED
 */
const slotHoldSchema = new mongoose.Schema(
  {
    turfId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Turf',
      required: [true, 'Turf reference is required'],
      index: true,
    },
    slotDate: {
      type: String, // Format: YYYY-MM-DD
      required: [true, 'Slot date is required (YYYY-MM-DD)'],
    },
    startTime: {
      type: String, // Format: HH:mm (24-hour)
      required: [true, 'Start time is required (HH:mm)'],
    },
    endTime: {
      type: String, // Format: HH:mm (24-hour)
      required: [true, 'End time is required (HH:mm)'],
    },
    tier: {
      type: String,
      enum: ['DAYTIME_OFF_PEAK', 'PRIME_EVENING_FLOODLIT'],
      default: 'PRIME_EVENING_FLOODLIT',
    },
    price: {
      type: Number,
      required: [true, 'Slot price is required'],
    },
    advanceAmount: {
      type: Number,
      required: [true, 'Advance amount is required'],
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'HELD', 'BOOKED', 'BLOCKED'],
      default: 'AVAILABLE',
      index: true,
    },
    heldByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    holderSessionId: {
      type: String,
      default: null,
    },
    lockedUntil: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: prevents two simultaneous holds on the exact same pitch, date & start time
slotHoldSchema.index({ turfId: 1, slotDate: 1, startTime: 1 }, { unique: true });

// Lookup Index for hold expiration sweeps
slotHoldSchema.index({ status: 1, lockedUntil: 1 });

const SlotHold = mongoose.model('SlotHold', slotHoldSchema);

export default SlotHold;