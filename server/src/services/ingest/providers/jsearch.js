/**
 * services/ingest/providers/jsearch.js
 *
 * Fetches jobs from JSearch (via RapidAPI).
 * Sample response shape from docs/EXTERNAL_APIS.md:
 *   id, job_title, url/source_url (applyLink), date_posted, company,
 *   location/long_location, employment_statuses[], description, salary_string
 *
 * NEVER called in tests — use fixtures/jsearch-sample.json instead.
 */

import axios from 'axios';
import { env } from '../../../config/env.js';
import {
  JOB_QUERY,
  JOB_LOCATION,
  JSEARCH_NUM_PAGES,
  JSEARCH_DATE_POSTED,
} from '../../../config/constants.js';

/**
 * Fetch jobs from JSearch RapidAPI.
 * @returns {Promise<object[]>} Array of raw job objects.
 */
export async function fetchJSearch() {
  if (!env.ALLOW_LIVE_INGEST) {
    throw new Error('JSearch: live ingest is disabled (ALLOW_LIVE_INGEST=false)');
  }

  const allJobs = [];

  for (let page = 1; page <= JSEARCH_NUM_PAGES; page++) {
    const response = await axios.get('https://jsearch.p.rapidapi.com/search-v2', {
      params: {
        query: `${JOB_QUERY} in ${JOB_LOCATION}`,
        page: String(page),
        num_pages: '1',
        date_posted: JSEARCH_DATE_POSTED,
        country: 'in',
      },
      headers: {
        'X-RapidAPI-Key': env.JSEARCH_API_KEY,
        'X-RapidAPI-Host': env.JSEARCH_API_HOST,
      },
      timeout: 15_000,
    });

    const jobs = response.data?.data?.jobs ?? [];
    allJobs.push(...jobs);
    if (jobs.length === 0) break;
  }

  return allJobs;
}

/**
 * Normalize a JSearch job record to our standard shape.
 * @param {object} raw
 * @returns {object} Normalized job fields
 */
export function normalizeJSearch(raw) {
  // Use job_employment_types (array) or job_employment_type (string)
  const empType =
    (raw.job_employment_types?.[0] ?? raw.job_employment_type ?? '').replace(/_/g, ' ');

  return {
    provider: 'jsearch',
    providerJobId: String(raw.job_id ?? ''),
    title: raw.job_title ?? '',
    company: raw.employer_name ?? '',
    location: raw.job_location ??
      [raw.job_city, raw.job_state, raw.job_country].filter(Boolean).join(', '),
    employmentType: empType,
    postedAt: raw.job_posted_at_datetime_utc
      ? new Date(raw.job_posted_at_datetime_utc)
      : raw.job_posted_at
      ? new Date(raw.job_posted_at)
      : null,
    applyLink: raw.job_apply_link ??
      raw.apply_options?.[0]?.apply_link ??
      raw.job_google_link ??
      '',
    description: (raw.job_description ?? '').replace(/<[^>]+>/g, '').trim(),
    salaryText: raw.job_salary_string ?? '',
    raw,
  };
}
