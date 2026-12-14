import express from 'express';
import { handleChatMessage } from '../controllers/chatbotController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Role-scoped access: guests receive 401 (protect), authenticated CUSTOMER / TURF_OWNER / ADMIN allowed
router.use(protect, authorizeRoles('CUSTOMER', 'TURF_OWNER', 'ADMIN'));

router.post('/message', handleChatMessage);

export default router;
