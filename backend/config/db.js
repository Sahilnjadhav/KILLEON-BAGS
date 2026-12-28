const mongoose = require('mongoose');
const { requireEnv } = require('../utils/requireEnv');

/**
 * Connect to MongoDB using Mongoose
 * Handles initial connection, error handling, and runtime connection events.
 */
const connectDB = async (customUri = null) => {
  const uri = customUri || requireEnv('MONGO_URI');

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log(`[Database] MongoDB connected: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`);

    // Set up connection event listeners
    mongoose.connection.on('error', (err) => {
      console.error('[Database] MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[Database] MongoDB disconnected. Attempting to reconnect...');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('[Database] MongoDB reconnected successfully.');
    });

    return conn;
  } catch (error) {
    console.error(`[Database] Initial MongoDB connection failed: ${error.message}`);
    throw error;
  }
};

module.exports = connectDB;
