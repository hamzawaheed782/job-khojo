/**
 * services/pinecone.js
 * Pinecone integrated-embedding service (SDK v9).
 *
 * Uses Pinecone's inference-based text records:
 *   - upsertRecords({ id, chunk_text, title }) — Pinecone creates the embedding
 *   - searchRecords(query, { topK }) — text query, returns scored matches
 *   - deleteMany(ids) — delete by _id
 *
 * Index: env.PINECONE_INDEX_NAME  (e.g. "lucknow-jobs")
 * Namespace: env.PINECONE_NAMESPACE  (e.g. "jobs")
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { env } from '../config/env.js';
import { PINECONE_UPSERT_BATCH_SIZE, JOB_DESC_MAX_CHARS_FOR_PINECONE } from '../config/constants.js';

/** Singleton Pinecone client */
let _client = null;
let _index = null;

function getIndex() {
  if (!_index) {
    _client = new Pinecone({ apiKey: env.PINECONE_API_KEY });
    _index = _client
      .index(env.PINECONE_INDEX_NAME, env.PINECONE_INDEX_HOST)
      .namespace(env.PINECONE_NAMESPACE);
  }
  return _index;
}

/**
 * Upsert job records into Pinecone (integrated embeddings).
 * Splits into batches of PINECONE_UPSERT_BATCH_SIZE.
 *
 * @param {Array<{ _id: string, title: string, description: string }>} jobs
 */
export async function upsertJobs(jobs) {
  if (!jobs.length) return;
  const idx = getIndex();

  const records = jobs.map(job => ({
    _id: job._id,
    chunk_text: `${job.title}. ${job.description.slice(0, JOB_DESC_MAX_CHARS_FOR_PINECONE)}`,
    title: job.title,
  }));

  // Batch upserts
  for (let i = 0; i < records.length; i += PINECONE_UPSERT_BATCH_SIZE) {
    const batch = records.slice(i, i + PINECONE_UPSERT_BATCH_SIZE);
    await idx.upsertRecords(batch);
  }
}

/**
 * Search Pinecone for jobs similar to a resume query string.
 *
 * @param {string} query - Plain text resume query (from resumeQuery builder)
 * @param {number} topK  - Number of results to return
 * @returns {Promise<Array<{ id: string, score: number }>>}
 */
export async function searchJobs(query, topK = 20) {
  const idx = getIndex();
  const result = await idx.searchRecords(query, { topK });
  return (result.result?.hits ?? []).map(hit => ({
    id: hit._id,
    score: hit._score,
  }));
}

/**
 * Delete job vectors from Pinecone by their Mongo _id strings.
 *
 * @param {string[]} ids - Mongo _id strings
 */
export async function deleteJobs(ids) {
  if (!ids.length) return;
  const idx = getIndex();
  // v9 SDK: deleteMany accepts an array of ids
  await idx.deleteMany(ids);
}
