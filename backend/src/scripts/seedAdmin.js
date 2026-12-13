import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import {
  ensureDefaultAdmin,
  DEFAULT_ADMIN_USERNAME,
  DEFAULT_ADMIN_PASSWORD,
} from '../utils/ensureDefaultAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const seedAdmin = async () => {
  try {
    await connectDB();

    if (mongoose.connection.readyState !== 1) {
      throw new Error('Database is not connected. Verify MONGO_URI in backend/.env');
    }

    const admin = await ensureDefaultAdmin();
    console.log(
      `[Seed Admin] Ready -> username: "${DEFAULT_ADMIN_USERNAME}", password: "${DEFAULT_ADMIN_PASSWORD}", id: ${admin._id}`
    );
    process.exit(0);
  } catch (error) {
    console.error('[Seed Admin Error]:', error.message);
    process.exit(1);
  }
};

seedAdmin();
