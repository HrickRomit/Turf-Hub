import express from 'express';
import {
  getTurfs,
  getMapPins,
  getTurfById,
  getDhakaZones,
} from '../controllers/turfController.js';

const router = express.Router();

// Public Turf Discovery & Geospatial Endpoints (PRD Section 9.2)
// Specific routes MUST precede parameterized /:id route
router.get('/zones', getDhakaZones);
router.get('/map-pins', getMapPins);
router.get('/', getTurfs);
router.get('/:id', getTurfById);

export default router;
