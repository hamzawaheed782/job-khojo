/**
 * services/ingest/providers/theirstack.js
 *
 * Fetches jobs from TheirStack API (JSearch-compatible response shape based on
 * the pasted sample in docs/EXTERNAL_APIS.md).
 *
 * From the sample response, TheirStack returns objects with:
 *   job_uid, job_title, employer_name, job_employment_type, job_apply_link,
 *   job_description, job_location, job_city, job_posted_at_datetime_utc,
 *   job_salary_string
 *
 * NEVER called in tests — use fixtures/theirstack-sample.json instead.
 */

import axios from 'axios';
import { env } from '../../../config/env.js';
import {
  JOB_QUERY,
  JOB_LOCATION,
  THEIRSTACK_LIMIT,
  THEIRSTACK_MAX_AGE_DAYS,
} from '../../../config/constants.js';

/**
 * Fetch jobs from TheirStack.
 * @returns {Promise<object[]>} Array of raw job objects from the API.
 */
export async function fetchTheirStack() {
  if (!env.ALLOW_LIVE_INGEST) {
    throw new Error('TheirStack: live ingest is disabled (ALLOW_LIVE_INGEST=false)');
  }

  const postedAfter = new Date();
  postedAfter.setDate(postedAfter.getDate() - THEIRSTACK_MAX_AGE_DAYS);

  const response = await axios.post(
    'https://api.theirstack.com/v1/jobs/search',
    {
      job_title_or: [JOB_QUERY],
      job_location_pattern_or: [JOB_LOCATION],
      posted_at_max_age_days: THEIRSTACK_MAX_AGE_DAYS,
      limit: THEIRSTACK_LIMIT,
      order_by: [{ desc: true, field: 'date_posted' }],
    },
    {
      headers: {
        Authorization: `Bearer ${env.THEIRSTACK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 15_000,
    }
  );

  return response.data?.data ?? response.data ?? [];
}

/**
 * Normalize a TheirStack job record to our standard shape.
 * @param {object} raw
 * @returns {object} Normalized job fields
 */
export function normalizeTheirStack(raw) {
  return {
    provider: 'theirstack',
    providerJobId: String(raw.job_uid ?? raw.job_id ?? ''),
    title: raw.job_title ?? '',
    company: raw.employer_name ?? '',
    location: raw.job_location ?? [raw.job_city, raw.job_state, raw.job_country].filter(Boolean).join(', '),
    employmentType: raw.job_employment_type ?? (raw.job_employment_types?.[0] ?? ''),
    postedAt: raw.job_posted_at_datetime_utc ? new Date(raw.job_posted_at_datetime_utc) : null,
    applyLink: raw.job_apply_link ?? raw.apply_options?.[0]?.apply_link ?? '',
    description: (raw.job_description ?? '').replace(/<[^>]+>/g, '').trim(),
    salaryText: raw.job_salary_string ?? '',
    raw,
  };
}
