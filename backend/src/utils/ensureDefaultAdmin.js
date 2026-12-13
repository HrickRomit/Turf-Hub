import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';

export const DEFAULT_ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
export const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '123';

/**
 * Ensures the default Platform Administrator account exists in MongoDB.
 * Safe to invoke on server startup and from standalone seedAdmin.js.
 */
export const ensureDefaultAdmin = async () => {
  if (mongoose.connection.readyState !== 1) {
    return null;
  }

  const normalizedUsername = DEFAULT_ADMIN_USERNAME.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedUsername });

  if (existing) {
    let changed = false;
    if (existing.role !== 'ADMIN') {
      existing.role = 'ADMIN';
      changed = true;
    }
    if (existing.isSuspended) {
      existing.isSuspended = false;
      changed = true;
    }
    if (changed) {
      await existing.save();
    }
    return existing;
  }

  const passwordHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 12);
  const adminUser = await User.create({
    fullName: 'Platform Administrator',
    email: normalizedUsername,
    passwordHash,
    role: 'ADMIN',
    isSuspended: false,
  });

  console.log(`[Admin Bootstrap] Provisioned default ADMIN account (username: "${normalizedUsername}")`);
  return adminUser;
};

export default ensureDefaultAdmin;
