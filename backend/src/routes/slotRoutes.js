import express from 'express';
import { getTurfSlots, holdSlot } from '../controllers/slotController.js';

const router = express.Router();

router.get('/', getTurfSlots);
router.post('/hold', holdSlot);

export default router;