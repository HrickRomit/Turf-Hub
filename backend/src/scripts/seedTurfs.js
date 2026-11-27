import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Turf from '../models/Turf.js';

dotenv.config();

const DHAKA_SEED_TURFS = [
  {
    name: 'JAFF Arena – Bashundhara R/A',
    description:
      'Premier FIFA-grade outdoor artificial grass pitch in Bashundhara Residential Area. Features high-lux stadium floodlights, spacious dugouts, dedicated parking, and hygienic changing rooms.',
    address: 'Block I, Road 8, Bashundhara R/A, Dhaka 1229',
    area: 'Bashundhara R/A',
    location: { type: 'Point', coordinates: [90.4316, 23.8191] },
    dimensions: '7-a-side: 44m x 24m',
    pitchFormats: ['6-a-side', '7-a-side'],
    surface: 'Outdoor Artificial Grass',
    amenities: ['PARKING', 'CHANGING_ROOM', 'FLOODLIGHTS', 'CAFETERIA', 'BIBS', 'DRINKING_WATER'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 2500,
    offPeakHourlyRate: 1800,
    advancePercentage: 30,
    operatingHours: { openTime: '06:00', closeTime: '00:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.8, reviewCount: 84 },
    isActive: true,
  },
  {
    name: 'SkyTurf – Dhanmondi Rooftop Arena',
    description:
      'Iconic rooftop 6-a-side artificial turf overlooking Satmasjid Road. Equipped with cool-breeze netting, AC player lounge, scoreboard, and night floodlights.',
    address: 'Satmasjid Road, Level 8, Dhanmondi, Dhaka 1209',
    area: 'Dhanmondi',
    location: { type: 'Point', coordinates: [90.3742, 23.7461] },
    dimensions: '6-a-side: 36m x 20m',
    pitchFormats: ['5-a-side', '6-a-side'],
    surface: 'Rooftop Artificial Grass',
    amenities: ['FLOODLIGHTS', 'CHANGING_ROOM', 'AC_LOUNGE', 'DRINKING_WATER', 'BIBS'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1543351611-58f69d7c1781?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 2800,
    offPeakHourlyRate: 2000,
    advancePercentage: 30,
    operatingHours: { openTime: '07:00', closeTime: '00:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.9, reviewCount: 142 },
    isActive: true,
  },
  {
    name: 'Turf 54 – Sector 11, Uttara',
    description:
      'Spacious 7-a-side synthetic grass facility right off Gareeb-e-Nawaz Avenue. Shock-absorbent turf infill, free bibs & match balls, and shower rooms.',
    address: 'Plot 54, Road 14, Sector 11, Uttara, Dhaka 1230',
    area: 'Uttara',
    location: { type: 'Point', coordinates: [90.3915, 23.8752] },
    dimensions: '7-a-side: 42m x 22m',
    pitchFormats: ['6-a-side', '7-a-side'],
    surface: 'Premium Synthetic Grass',
    amenities: ['PARKING', 'SHOWER', 'FLOODLIGHTS', 'BIBS', 'CHANGING_ROOM'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1551958219-acbc608c6377?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 2200,
    offPeakHourlyRate: 1600,
    advancePercentage: 30,
    operatingHours: { openTime: '06:00', closeTime: '01:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.7, reviewCount: 96 },
    isActive: true,
  },
  {
    name: 'MetroTurf Arena – Mirpur 12',
    description:
      'All-weather covered synthetic football pitch 5 minutes from Mirpur 12 Metro Station. Play rain or shine with zero cancellation worries.',
    address: 'Adjacent to Mirpur DOHS Gate, Mirpur 12, Dhaka 1216',
    area: 'Mirpur',
    location: { type: 'Point', coordinates: [90.3654, 23.8223] },
    dimensions: '6-a-side: 35m x 19m',
    pitchFormats: ['5-a-side', '6-a-side'],
    surface: 'Covered Synthetic Turf',
    amenities: ['PARKING', 'FLOODLIGHTS', 'CAFETERIA', 'FIRST_AID', 'DRINKING_WATER'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 1900,
    offPeakHourlyRate: 1400,
    advancePercentage: 30,
    operatingHours: { openTime: '06:00', closeTime: '00:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.6, reviewCount: 73 },
    isActive: true,
  },
  {
    name: 'Velocity Sports Arena – Gulshan',
    description:
      'International FIFA 2-Star certified 8-a-side turf on Madani Avenue. Features VIP lounge, HD match highlights camera, and boot rentals.',
    address: 'Madani Avenue, 100 Feet Road, Gulshan 2, Dhaka 1212',
    area: 'Gulshan',
    location: { type: 'Point', coordinates: [90.4241, 23.7972] },
    dimensions: '8-a-side: 50m x 28m',
    pitchFormats: ['7-a-side', '8-a-side'],
    surface: 'FIFA 2-Star Quality Turf',
    amenities: ['PARKING', 'CHANGING_ROOM', 'FLOODLIGHTS', 'AC_LOUNGE', 'CAFETERIA', 'BOOT_RENTAL'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1556056504-5c7696c4c28d?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 3200,
    offPeakHourlyRate: 2400,
    advancePercentage: 30,
    operatingHours: { openTime: '06:00', closeTime: '02:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.9, reviewCount: 215 },
    isActive: true,
  },
  {
    name: 'Banani Strike Zone – Road 11',
    description:
      'Central Banani 5-a-side & 6-a-side corporate favorite. Walking distance from Banani Road 11 cafes with fast locker access and high-grip grass.',
    address: 'House 72, Road 11, Banani, Dhaka 1213',
    area: 'Banani',
    location: { type: 'Point', coordinates: [90.4043, 23.7937] },
    dimensions: '6-a-side: 34m x 18m',
    pitchFormats: ['5-a-side', '6-a-side'],
    surface: 'Outdoor Artificial Grass',
    amenities: ['FLOODLIGHTS', 'CHANGING_ROOM', 'CAFETERIA', 'BIBS', 'BOOT_RENTAL'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 2600,
    offPeakHourlyRate: 1900,
    advancePercentage: 30,
    operatingHours: { openTime: '07:00', closeTime: '01:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.7, reviewCount: 68 },
    isActive: true,
  },
  {
    name: 'Badda Pitch Hub – Satarkul',
    description:
      'Dual-pitch neighborhood turf near Uttar Badda & Aftabnagar. Ideal for evening university tournaments and regular 7v7 friendlies.',
    address: 'Satarkul Main Road, Uttar Badda, Dhaka 1212',
    area: 'Badda',
    location: { type: 'Point', coordinates: [90.4311, 23.7824] },
    dimensions: '7-a-side: 40m x 21m',
    pitchFormats: ['6-a-side', '7-a-side'],
    surface: 'Outdoor Artificial Grass',
    amenities: ['PARKING', 'FLOODLIGHTS', 'BIBS', 'DRINKING_WATER', 'CHANGING_ROOM'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 2000,
    offPeakHourlyRate: 1500,
    advancePercentage: 30,
    operatingHours: { openTime: '06:00', closeTime: '02:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.5, reviewCount: 54 },
    isActive: true,
  },
  {
    name: 'GreenField Turf – Mohammadpur',
    description:
      'Well-lit outdoor turf located near Bosila / Ring Road in Mohammadpur with spacious spectator gallery and free parking.',
    address: 'Tajmahal Road, Block C, Mohammadpur, Dhaka 1207',
    area: 'Mohammadpur',
    location: { type: 'Point', coordinates: [90.3587, 23.7654] },
    dimensions: '7-a-side: 39m x 20m',
    pitchFormats: ['5-a-side', '6-a-side', '7-a-side'],
    surface: 'Outdoor Artificial Grass',
    amenities: ['PARKING', 'FLOODLIGHTS', 'CHANGING_ROOM', 'SHOWER', 'FIRST_AID'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1551958219-acbc608c6377?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 1850,
    offPeakHourlyRate: 1400,
    advancePercentage: 30,
    operatingHours: { openTime: '06:00', closeTime: '00:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.6, reviewCount: 61 },
    isActive: true,
  },
  {
    name: 'Aftabnagar Goal Park',
    description:
      'Open-air lakeside breeze pitch inside Aftabnagar Block F. Quiet surroundings, zero traffic inside the block, and crisp FIFA-grade carpet.',
    address: 'Road 4, Block F, Aftabnagar, Dhaka 1212',
    area: 'Aftabnagar',
    location: { type: 'Point', coordinates: [90.4402, 23.7689] },
    dimensions: '7-a-side: 42m x 22m',
    pitchFormats: ['6-a-side', '7-a-side'],
    surface: 'Outdoor Artificial Grass',
    amenities: ['PARKING', 'FLOODLIGHTS', 'DRINKING_WATER', 'BIBS'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1543351611-58f69d7c1781?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 2100,
    offPeakHourlyRate: 1500,
    advancePercentage: 30,
    operatingHours: { openTime: '06:00', closeTime: '00:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.7, reviewCount: 49 },
    isActive: true,
  },
  {
    name: 'Khilgaon Kickoff Club',
    description:
      'Popular evening hangout near Taltola Market, Khilgaon. Covered spectator benches, cafeteria snacks, and budget-friendly daytime rates.',
    address: 'Taltola City Corporation Market Lane, Khilgaon, Dhaka 1219',
    area: 'Khilgaon',
    location: { type: 'Point', coordinates: [90.4241, 23.7563] },
    dimensions: '5-a-side: 30m x 17m',
    pitchFormats: ['5-a-side', '6-a-side'],
    surface: 'Covered Synthetic Turf',
    amenities: ['FLOODLIGHTS', 'CAFETERIA', 'BIBS', 'DRINKING_WATER'],
    images: [
      {
        url: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1000&q=85',
        isHero: true,
      },
    ],
    hourlyRate: 1750,
    offPeakHourlyRate: 1300,
    advancePercentage: 30,
    operatingHours: { openTime: '07:00', closeTime: '00:00', slotDurationMins: 90 },
    verificationStatus: 'APPROVED',
    ratingSummary: { average: 4.5, reviewCount: 77 },
    isActive: true,
  },
];

const seedTurfs = async () => {
  try {
    await connectDB();

    if (mongoose.connection.readyState !== 1) {
      throw new Error('Database is not connected. Verify MONGO_URI in backend/.env');
    }

    // Create or reuse a seeded owner account so Turf documents have a valid ownerId reference
    const seedOwnerEmail = 'owner.demo@turfhub.com.bd';
    let owner = await User.findOne({ email: seedOwnerEmail });

    if (!owner) {
      const passwordHash = await bcrypt.hash('TurfOwner123!', 12);
      owner = await User.create({
        fullName: 'Rafiqul Islam (Demo Partner)',
        email: seedOwnerEmail,
        phone: '01711000001',
        passwordHash,
        role: 'TURF_OWNER',
      });
      console.log(`[Seed] Created demo TURF_OWNER user: ${owner.email}`);
    } else {
      console.log(`[Seed] Using existing demo TURF_OWNER user: ${owner.email}`);
    }

    // Ensure 2dsphere index is built
    await Turf.syncIndexes();

    // Upsert each turf by name so re-running the seed script is safe & idempotent
    let upsertedCount = 0;
    for (const turfData of DHAKA_SEED_TURFS) {
      await Turf.findOneAndUpdate(
        { name: turfData.name },
        { ...turfData, ownerId: owner._id },
        { upsert: true, returnDocument: 'after', runValidators: true }
      );
      upsertedCount += 1;
    }

    console.log(`[Seed] Successfully seeded/updated ${upsertedCount} Dhaka turfs in MongoDB Atlas!`);
    process.exit(0);
  } catch (error) {
    console.error('[Seed Error]:', error.message);
    process.exit(1);
  }
};

seedTurfs();
