import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
} from '../utils/tokenUtils.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const ALLOWED_SIGNUP_ROLES = ['CUSTOMER', 'TURF_OWNER'];

const issueAuthResponse = (res, statusCode, message, user) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  setRefreshTokenCookie(res, refreshToken);
  return sendSuccess(res, statusCode, message, { user, accessToken });
};

export const register = async (req, res) => {
  try {
    const { fullName, email, phone, password, role = 'CUSTOMER' } = req.body;

    if (!fullName?.trim() || !email?.trim() || !password) {
      return sendError(res, 400, 'Full name, email/username, and password are required');
    }

    if (!ALLOWED_SIGNUP_ROLES.includes(role)) {
      return sendError(res, 403, 'Invalid registration role. Choose CUSTOMER or TURF_OWNER');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone?.trim() || undefined;

    const orConditions = [{ email: normalizedEmail }];
    if (normalizedPhone) orConditions.push({ phone: normalizedPhone });

    const existing = await User.findOne({ $or: orConditions }).lean();

    if (existing) {
      return sendError(res, 409, 'Email or phone number is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      ...(normalizedPhone && { phone: normalizedPhone }),
      passwordHash,
      role,
    });

    return issueAuthResponse(res, 201, 'Account registered successfully', user);
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, 'Email or phone number is already registered');
    }
    if (err.name === 'ValidationError') {
      return sendError(res, 400, Object.values(err.errors)[0]?.message || 'Validation failed');
    }
    return sendError(res, 500, 'Registration failed', err.message);
  }
};

export const login = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return sendError(
        res,
        503,
        'Database is not connected. Verify MONGO_URI in backend/.env and restart the server.'
      );
    }

    const { email, username, password } = req.body;
    const identifier = (email || username || '').trim().toLowerCase();
    if (!identifier || !password) {
      return sendError(res, 400, 'Username/email and password are required');
    }

    const user = await User.findOne({ email: identifier });
    if (!user || !(await user.comparePassword(password))) {
      return sendError(res, 401, 'Invalid username/email or password');
    }

    if (user.isSuspended) {
      return sendError(res, 403, 'Account is suspended. Contact platform support');
    }

    return issueAuthResponse(res, 200, 'Login successful', user);
  } catch (err) {
    return sendError(res, 500, 'Login failed', err.message);
  }
};

export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      return sendError(res, 401, 'Refresh token missing');
    }

    const decoded = verifyRefreshToken(token);
    const user = await User.findById(decoded.id);
    if (!user || user.isSuspended) {
      clearRefreshTokenCookie(res);
      return sendError(res, 401, 'Session is no longer valid');
    }

    return issueAuthResponse(res, 200, 'Token refreshed', user);
  } catch {
    clearRefreshTokenCookie(res);
    return sendError(res, 401, 'Invalid or expired refresh token');
  }
};

export const logout = (req, res) => {
  clearRefreshTokenCookie(res);
  return sendSuccess(res, 200, 'Logged out successfully', null);
};

export const getMe = (req, res) => {
  return sendSuccess(res, 200, 'User profile retrieved', { user: req.user });
};
