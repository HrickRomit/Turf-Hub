import mongoose from 'mongoose';
import '../models/User.js'; // Ensure User model is registered before populate()
import Turf from '../models/Turf.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { DHAKA_ZONES, DHAKA_BOUNDS } from '../constants/dhakaZones.js';

/**
 * Haversine distance helper (in km) when bounding-box / non-geoNear queries also receive user GPS coords
 */
const calcDistanceKm = (lat1, lng1, lat2, lng2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
};

/**
 * Helper to build common public turf match filters (PRD BR-01: only APPROVED & active)
 */
const buildTurfFilter = (query) => {
  const filter = {
    verificationStatus: 'APPROVED',
    isActive: true,
  };

  if (query.area && query.area !== 'all' && query.area !== 'All Dhaka') {
    filter.area = query.area;
  }

  if (query.search && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { address: regex }, { area: regex }, { surface: regex }];
  }

  if (query.pitchFormat && query.pitchFormat !== 'all') {
    filter.pitchFormats = query.pitchFormat;
  }

  if (query.amenities) {
    const list = String(query.amenities)
      .split(',')
      .map((a) => a.trim().toUpperCase())
      .filter(Boolean);
    if (list.length > 0) {
      filter.amenities = { $all: list };
    }
  }

  if (query.minPrice || query.maxPrice) {
    filter.hourlyRate = {};
    if (query.minPrice) filter.hourlyRate.$gte = Number(query.minPrice);
    if (query.maxPrice) filter.hourlyRate.$lte = Number(query.maxPrice);
  }

  return filter;
};

/**
 * Format turf document for public frontend cards & detail drawer
 */
const formatTurfResponse = (turf, userLat = null, userLng = null) => {
  const [lng, lat] = turf.location?.coordinates || [0, 0];
  let distanceKm = null;

  if (typeof turf.distanceMeters === 'number') {
    distanceKm = Number((turf.distanceMeters / 1000).toFixed(2));
  } else if (userLat !== null && userLng !== null && !Number.isNaN(userLat) && !Number.isNaN(userLng)) {
    distanceKm = calcDistanceKm(userLat, userLng, lat, lng);
  }

  return {
    ...turf,
    coordinates: { lat, lng },
    distanceKm,
    googleMapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
  };
};

/**
 * GET /api/v1/turfs/zones
 * Returns Dhaka zones with coordinates for search & map jump
 */
export const getDhakaZones = async (req, res) => {
  return sendSuccess(res, 200, 'Dhaka zones retrieved successfully', {
    bounds: DHAKA_BOUNDS,
    zones: DHAKA_ZONES,
  });
};

/**
 * GET /api/v1/turfs
 * Public search, filtering & GPS proximity sorting ($geoNear) per PRD FR-TURF-02
 */
export const getTurfs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const filter = buildTurfFilter(req.query);
    const lat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
    const lng = req.query.lng !== undefined ? parseFloat(req.query.lng) : null;
    const hasGps = lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);

    if (hasGps) {
      const maxDistance = parseInt(req.query.maxDistance, 10) || 35000; // 35km covers Greater Dhaka

      const pipeline = [
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [lng, lat] },
            distanceField: 'distanceMeters',
            maxDistance,
            query: filter,
            spherical: true,
          },
        },
        {
          $facet: {
            data: [{ $skip: skip }, { $limit: limit }],
            totalCount: [{ $count: 'count' }],
          },
        },
      ];

      const [result] = await Turf.aggregate(pipeline);
      const total = result?.totalCount?.[0]?.count || 0;
      const turfs = (result?.data || []).map((t) => formatTurfResponse(t, lat, lng));

      return sendSuccess(res, 200, 'Nearby Dhaka turfs retrieved successfully', {
        turfs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
        gpsActive: true,
      });
    }

    const [docs, total] = await Promise.all([
      Turf.find(filter)
        .sort({ 'ratingSummary.average': -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Turf.countDocuments(filter),
    ]);

    const turfs = docs.map((t) => formatTurfResponse(t));

    return sendSuccess(res, 200, 'Dhaka turfs retrieved successfully', {
      turfs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      gpsActive: false,
    });
  } catch (error) {
    console.error('[TurfController.getTurfs Error]:', error);
    return sendError(res, 500, 'Failed to fetch turfs', error.message);
  }
};

/**
 * GET /api/v1/turfs/map-pins
 * Map-ready coordinates list with optional bounding box ($geoWithin) per PRD FR-MAP-01 & Section 9.2
 */
export const getMapPins = async (req, res) => {
  try {
    const filter = buildTurfFilter(req.query);

    const swLat = parseFloat(req.query.swLat);
    const swLng = parseFloat(req.query.swLng);
    const neLat = parseFloat(req.query.neLat);
    const neLng = parseFloat(req.query.neLng);

    if (
      !Number.isNaN(swLat) &&
      !Number.isNaN(swLng) &&
      !Number.isNaN(neLat) &&
      !Number.isNaN(neLng)
    ) {
      filter.location = {
        $geoWithin: {
          $box: [
            [swLng, swLat],
            [neLng, neLat],
          ],
        },
      };
    }

    const userLat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
    const userLng = req.query.lng !== undefined ? parseFloat(req.query.lng) : null;

    const docs = await Turf.find(filter)
      .select(
        'name area address location dimensions pitchFormats surface amenities hourlyRate offPeakHourlyRate advancePercentage ratingSummary images'
      )
      .lean();

    const pins = docs.map((t) => {
      const formatted = formatTurfResponse(t, userLat, userLng);
      return {
        _id: formatted._id,
        name: formatted.name,
        area: formatted.area,
        address: formatted.address,
        coordinates: formatted.coordinates,
        distanceKm: formatted.distanceKm,
        dimensions: formatted.dimensions,
        pitchFormats: formatted.pitchFormats,
        surface: formatted.surface,
        amenities: formatted.amenities,
        hourlyRate: formatted.hourlyRate,
        offPeakHourlyRate: formatted.offPeakHourlyRate,
        advancePercentage: formatted.advancePercentage,
        ratingSummary: formatted.ratingSummary,
        heroImage:
          formatted.images?.find((img) => img.isHero)?.url || formatted.images?.[0]?.url || null,
        googleMapsUrl: formatted.googleMapsUrl,
      };
    });

    if (userLat !== null && userLng !== null && !Number.isNaN(userLat) && !Number.isNaN(userLng)) {
      pins.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }

    return sendSuccess(res, 200, 'Map pins retrieved successfully', {
      count: pins.length,
      pins,
    });
  } catch (error) {
    console.error('[TurfController.getMapPins Error]:', error);
    return sendError(res, 500, 'Failed to fetch map pins', error.message);
  }
};

/**
 * GET /api/v1/turfs/:id
 * Detailed turf profile fetched in real time when a customer clicks any turf pin/card (PRD Section 9.2)
 */
export const getTurfById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 404, 'Turf not found');
    }

    const turf = await Turf.findOne({
      _id: id,
      verificationStatus: 'APPROVED',
      isActive: true,
    })
      .populate('ownerId', 'fullName phone')
      .lean();

    if (!turf) {
      return sendError(res, 404, 'Turf not found or unavailable');
    }

    const userLat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
    const userLng = req.query.lng !== undefined ? parseFloat(req.query.lng) : null;
    const formatted = formatTurfResponse(turf, userLat, userLng);

    // Compute live advance deposit & sample schedule preview matching Proposal Pic 2
    const advanceAmount = Math.round((formatted.hourlyRate * (formatted.advancePercentage || 30)) / 100);
    const offPeakRate = formatted.offPeakHourlyRate || Math.round(formatted.hourlyRate * 0.72);

    return sendSuccess(res, 200, 'Turf details retrieved successfully', {
      turf: {
        ...formatted,
        offPeakHourlyRate: offPeakRate,
        advanceAmount,
        dueAtVenue: formatted.hourlyRate - advanceAmount,
      },
    });
  } catch (error) {
    console.error('[TurfController.getTurfById Error]:', error);
    return sendError(res, 500, 'Failed to fetch turf details', error.message);
  }
};
