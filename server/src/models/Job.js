/**
 * models/Job.js
 * Mongoose schema for a normalized job listing.
 *
 * Key design decisions:
 * - dedupeKey (unique): sha1(normalize(company)|normalize(title)|normalize(location))
 * - TTL backstop index on expiresAt — the cleanup service deletes Pinecone vectors
 *   FIRST, then Mongo docs. The TTL index is a safety net only.
 * - If a job is seen again during ingest, we refresh expiresAt and merge sources[].
 */

import mongoose from 'mongoose';
import crypto from 'crypto';
import { JOB_LOCATION_KEYWORD } from '../config/constants.js';

const { Schema } = mongoose;

const jobSchema = new Schema(
  {
    provider: {
      type: String,
      enum: ['jsearch', 'serpapi', 'theirstack'],
      required: true,
    },
    providerJobId: { type: String, required: true },
    // All providers that have returned this job (for deduped jobs from multiple sources)
    sources: { type: [String], default: [] },

    dedupeKey: { type: String, required: true, unique: true },

    title: { type: String, required: true },
    company: { type: String, required: true },
    location: { type: String, default: '' },
    employmentType: { type: String, default: '' },
    postedAt: { type: Date },
    applyLink: { type: String, required: true },
    description: { type: String, default: '' },
    salaryText: { type: String, default: '' },

    // Full raw API payload (for debugging; never shown to users)
    raw: { type: Schema.Types.Mixed },

    // AI-generated plain-language description (null until Phase 5 generates it)
    aiDescription: { type: String, default: null },

    fetchedAt: { type: Date, default: Date.now },
    // TTL backstop — cleanup job sets this; Mongo TTL index deletes after 1 more day
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// TTL index — backstop only; cleanup service handles Pinecone deletion first
jobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

// Compound index for fast provider lookups
jobSchema.index({ provider: 1, providerJobId: 1 });

// ---------------------------------------------------------------------------
// Static helpers
// ---------------------------------------------------------------------------

/**
 * Normalize a string for deduplication:
 * lowercase, strip punctuation & gender tags like (m/f/d), collapse spaces.
 */
export function normalizeForDedupe(str) {
  return (str || '')
    .toLowerCase()
    .replace(/\(m\/f\/d\)|\(f\/m\/d\)|\(all genders\)/gi, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Build a dedupeKey from company, title, and location.
 * Returns a 40-char hex SHA-1 string.
 */
export function buildDedupeKey(company, title, location) {
  const str = [
    normalizeForDedupe(company),
    normalizeForDedupe(title),
    normalizeForDedupe(location),
  ].join('|');
  return crypto.createHash('sha1').update(str).digest('hex');
}

/**
 * Returns true if the normalized location string contains 'lucknow'.
 */
export function isLucknowJob(location) {
  return (location || '').toLowerCase().includes(JOB_LOCATION_KEYWORD);
}

export const Job = mongoose.model('Job', jobSchema,'jobs_collections');
