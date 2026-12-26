/**
 * models/IngestRun.js
 * Records metadata for each daily ingestion run.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const providerStatsSchema = new Schema(
  {
    fetched: { type: Number, default: 0 },
    kept: { type: Number, default: 0 },
    droppedOutOfArea: { type: Number, default: 0 },
    error: { type: String, default: null },
  },
  { _id: false }
);

const ingestRunSchema = new Schema(
  {
    // IST date string e.g. "2026-11-29"
    runDate: { type: String, required: true },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
    perProvider: {
      jsearch: { type: providerStatsSchema, default: () => ({}) },
      serpapi: { type: providerStatsSchema, default: () => ({}) },
      theirstack: { type: providerStatsSchema, default: () => ({}) },
    },
    newJobs: { type: Number, default: 0 },
    duplicates: { type: Number, default: 0 },
    expiredRemoved: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['running', 'done', 'failed'],
      default: 'running',
    },
  },
  { timestamps: true }
);

export const IngestRun = mongoose.model('ingestruns', ingestRunSchema);
