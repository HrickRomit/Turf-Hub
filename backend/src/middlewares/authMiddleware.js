import User from '../models/User.js';
import { verifyAccessToken } from '../utils/tokenUtils.js';
import { sendError } from '../utils/apiResponse.js';

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return sendError(res, 401, 'Authentication required');
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      return sendError(res, 401, 'User account not found');
    }
    if (user.isSuspended) {
      return sendError(res, 403, 'Account is suspended');
    }

    req.user = user;
    next();
  } catch {
    return sendError(res, 401, 'Invalid or expired access token');
  }
};

export const authorizeRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendError(res, 403, 'You do not have permission to access this resource');
  }
  next();
};
