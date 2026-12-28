require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

/**
 * Seed initial administrator account into MongoDB
 * Run: npm run seed:admin
 */
const seedAdmin = async () => {
  try {
    console.log('[SeedAdmin] Connecting to database...');
    await connectDB();

    for (const k of ['ADMIN_EMAIL', 'ADMIN_PASSWORD', 'ADMIN_NAME']) {
      if (!process.env[k] || !process.env[k].trim()) throw new Error(`Missing required environment variable: ${k}. See .env.example.`);
    }
    const adminEmail = (process.env.ADMIN_EMAIL).toLowerCase().trim();
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminName = process.env.ADMIN_NAME;

    const existingAdmin = await User.findOne({ email: adminEmail });

    if (existingAdmin) {
      console.log(`[SeedAdmin] Administrator with email '${adminEmail}' already exists (Role: ${existingAdmin.role}).`);
      // Ensure role is superadmin and status is active
      if (existingAdmin.role !== 'superadmin' && existingAdmin.role !== 'admin') {
        existingAdmin.role = 'superadmin';
        existingAdmin.status = 'active';
        await existingAdmin.save();
        console.log('[SeedAdmin] Existing account promoted to superadmin.');
      }
    } else {
      console.log(`[SeedAdmin] Creating initial superadmin account: ${adminEmail}`);
      const newAdmin = await User.create({
        name: adminName,
        email: adminEmail,
        password: adminPassword,
        phone: '+91 80000 12345',
        role: 'superadmin',
        status: 'active',
        notes: 'Initial primary administrator seeded via seed script',
      });
      console.log(`[SeedAdmin] Initial superadmin created successfully with ID: ${newAdmin._id}`);
    }

    console.log('[SeedAdmin] Admin seeding complete.');
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('[SeedAdmin] Error seeding administrator:', error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
};

seedAdmin();
