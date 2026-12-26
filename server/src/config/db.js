import dns from "dns";
dns.setServers(['0.0.0.0','8.8.8.8']);
import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Connect to MongoDB. Called once from index.js at startup.
 * Not called from app.js so that test imports of app.js do not trigger a real DB connection.
 */
export async function connectDB() {
  try {
    await mongoose.connect(env.MONGODB_URI, {
      dbName: 'job-khojo_database'
    });
    console.log(`✅ MongoDB connected to database: ${mongoose.connection.name}`);
  } catch (err) {
    throw new Error(`MongoDB connection failed: ${err.message}`);
  }
}

/** Graceful disconnect — used in tests and shutdown handlers. */
export async function disconnectDB() {
  await mongoose.disconnect();
}
