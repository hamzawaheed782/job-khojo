/**
 * services/ingest/normalizer.js
 *
 * Takes a raw normalized job shape (from a provider module) and:
 *  1. Validates required fields (title, company, applyLink)
 *  2. Checks location contains 'lucknow'
 *  3. Strips HTML from description
 *  4. Builds dedupeKey
 *  5. Sets expiresAt = now + JOB_TTL_DAYS days
 *
 * Returns null for jobs that should be dropped, or a Mongo-ready object.
 */

import { env } from '../../config/env.js';
import { JOB_DESC_MAX_CHARS_FOR_PINECONE } from '../../config/constants.js';
import { buildDedupeKey, isLucknowJob } from '../../models/Job.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Strip HTML tags from a string.
 * @param {string} html
 * @returns {string}
 */
function stripHtml(html) {
  return (html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Normalize a raw provider job shape into a Mongo-ready object.
 *
 * @param {object} raw - Output of a provider's normalize*() function
 * @returns {{ job: object, reason: null } | { job: null, reason: string }}
 */
export function normalizeJob(raw) {
  // Required field check
  if (!raw.title || !raw.company || !raw.applyLink) {
    return { job: null, reason: 'missing required field (title/company/applyLink)' };
  }

  // Location filter — Lucknow only
  if (!isLucknowJob(raw.location)) {
    return { job: null, reason: 'out-of-area' };
  }

  const description = stripHtml(raw.description).slice(0, JOB_DESC_MAX_CHARS_FOR_PINECONE);
  const dedupeKey = buildDedupeKey(raw.company, raw.title, raw.location);
  const expiresAt = new Date(Date.now() + env.JOB_TTL_DAYS * MS_PER_DAY);

  return {
    job: {
      provider: raw.provider,
      providerJobId: raw.providerJobId,
      sources: [raw.provider],
      dedupeKey,
      title: raw.title.trim(),
      company: raw.company.trim(),
      location: raw.location.trim(),
      employmentType: (raw.employmentType ?? '').trim(),
      postedAt: raw.postedAt ?? null,
      applyLink: raw.applyLink.trim(),
      description,
      salaryText: (raw.salaryText ?? '').trim(),
      raw: raw.raw,
      fetchedAt: new Date(),
      expiresAt,
    },
    reason: null,
  };
}
