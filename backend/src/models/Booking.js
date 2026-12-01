import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingRef: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    isWalkIn: {
      type: Boolean,
      default: false,
    },
    walkInName: {
      type: String,
      trim: true,
      default: '',
    },
    walkInPhone: {
      type: String,
      trim: true,
      default: '',
    },
    turfId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Turf',
      required: true,
      index: true,
    },
    slotHoldId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SlotHold',
      required: true,
      unique: true,
    },
    slotDate: {
      type: String,
      required: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    totalPrice: {
      type: Number,
      required: true,
    },
    advanceAmount: {
      type: Number,
      required: true,
    },
    dueAmountAtVenue: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['CONFIRMED', 'CANCELLED', 'COMPLETED'],
      default: 'CONFIRMED',
      index: true,
    },
    qrPayload: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

bookingSchema.index({ customerId: 1, status: 1, createdAt: -1 });

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;
