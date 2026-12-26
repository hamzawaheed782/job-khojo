/**
 * services/pinecone.js
 * Pinecone document-index service (SDK v9).
 *
 * Uses the Documents API with integrated embeddings:
 *   - documents.upsert({ documents }) — Pinecone creates the embedding
 *   - documents.search({ scoreBy: [{ type: 'embed', ... }] })
 *   - documents.delete({ ids })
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
 * Upsert job documents into Pinecone (integrated embeddings).
 * Splits into batches of PINECONE_UPSERT_BATCH_SIZE.
 *
 * @param {Array<{ _id: string, title?: string, description: string }>} jobs
 */
export async function upsertJobs(jobs) {
  if (!jobs.length) return;
  const idx = getIndex();

  const documents = jobs.map(job => {
    const description = job.description.slice(0, JOB_DESC_MAX_CHARS_FOR_PINECONE);
    return {
      _id: job._id,
      job_description: job.title ? `${job.title}. ${description}` : description,
    };
  });

  // Batch document upserts to stay within Pinecone's integrated-embedding limit.
  for (let i = 0; i < documents.length; i += PINECONE_UPSERT_BATCH_SIZE) {
    const batch = documents.slice(i, i + PINECONE_UPSERT_BATCH_SIZE);
    await idx.documents.upsert({ documents: batch });
  }
}

/**
 * Search Pinecone for jobs similar to a resume query string using the
 * document index's embedded job_description field.
 *
 * @param {string} query - Plain text resume query (from resumeQuery builder)
 * @param {number} topK  - Number of results to return
 * @returns {Promise<Array<{ id: string, score: number }>>}
 */
export async function searchJobs(query, topK = 20) {
  console.log('[pinecone:search] job search started', { topK });
  const idx = getIndex();
  const result = await idx.documents.search({
    topK,
    scoreBy: [{ type: 'embed', fields: ['job_description'], query }],
  });

  console.log('[pinecone:search] job search completed', {
    hits: result.matches?.length ?? 0,
  });
  return (result.matches ?? []).map(hit => ({
    id: hit._id,
    score: hit._score,
  }));
}

/**
 * Delete job documents from Pinecone by their Mongo _id strings.
 *
 * @param {string[]} ids - Mongo _id strings
 */
export async function deleteJobs(ids) {
  if (!ids.length) return;
  const idx = getIndex();
  await idx.documents.delete({ ids });
}
