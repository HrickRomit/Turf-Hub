import mongoose from 'mongoose';
import {
  DHAKA_BOUNDS,
  DHAKA_ZONE_NAMES,
  ALLOWED_AMENITIES,
  PITCH_FORMATS,
} from '../constants/dhakaZones.js';

/**
 * Turf Schema per PRD Section 8.2 & FR-TURF-01
 * Includes GeoJSON Point coordinates + 2dsphere geospatial indexing for Dhaka discovery.
 */
const turfSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner reference is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Turf name is required'],
      trim: true,
      maxlength: [100, 'Turf name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Turf description is required'],
      trim: true,
      maxlength: [1500, 'Description cannot exceed 1500 characters'],
    },
    address: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true,
    },
    area: {
      type: String,
      required: [true, 'Dhaka area zone is required'],
      enum: {
        values: DHAKA_ZONE_NAMES,
        message: '{VALUE} is not a supported Dhaka zone',
      },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: [true, 'GeoJSON coordinates [lng, lat] are required'],
        validate: {
          validator: function (coords) {
            if (!Array.isArray(coords) || coords.length !== 2) return false;
            const [lng, lat] = coords;
            return (
              lng >= DHAKA_BOUNDS.minLng &&
              lng <= DHAKA_BOUNDS.maxLng &&
              lat >= DHAKA_BOUNDS.minLat &&
              lat <= DHAKA_BOUNDS.maxLat
            );
          },
          message: `Coordinates must fall within Dhaka perimeter (Lat ${DHAKA_BOUNDS.minLat}-${DHAKA_BOUNDS.maxLat}, Lng ${DHAKA_BOUNDS.minLng}-${DHAKA_BOUNDS.maxLng})`,
        },
      },
    },
    dimensions: {
      type: String,
      required: [true, 'Pitch dimensions are required'],
      trim: true,
      default: '7-a-side: 40m x 20m',
    },
    pitchFormats: {
      type: [String],
      enum: PITCH_FORMATS,
      default: ['7-a-side'],
    },
    surface: {
      type: String,
      trim: true,
      default: 'Outdoor Artificial Grass',
    },
    amenities: {
      type: [String],
      enum: ALLOWED_AMENITIES,
      default: ['FLOODLIGHTS', 'PARKING', 'CHANGING_ROOM'],
    },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
        isHero: { type: Boolean, default: false },
      },
    ],
    hourlyRate: {
      type: Number,
      required: [true, 'Peak/standard hourly rate is required'],
      min: [500, 'Hourly rate cannot be below BDT 500'],
      max: [15000, 'Hourly rate cannot exceed BDT 15,000'],
    },
    offPeakHourlyRate: {
      type: Number,
      min: [500, 'Off-peak hourly rate cannot be below BDT 500'],
      max: [15000, 'Off-peak hourly rate cannot exceed BDT 15,000'],
    },
    advancePercentage: {
      type: Number,
      required: true,
      min: [10, 'Advance percentage must be at least 10%'],
      max: [100, 'Advance percentage cannot exceed 100%'],
      default: 30,
    },
    operatingHours: {
      openTime: { type: String, default: '06:00' },
      closeTime: { type: String, default: '00:00' },
      slotDurationMins: { type: Number, default: 90 },
    },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
      default: '',
    },
    tradeLicenseNumber: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    ratingSummary: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      reviewCount: { type: Number, default: 0, min: 0 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Geospatial 2dsphere index & compound query index per PRD Section 8.2
turfSchema.index({ location: '2dsphere' });
turfSchema.index({ area: 1, verificationStatus: 1, isActive: 1 });

const Turf = mongoose.model('Turf', turfSchema);

export default Turf;
