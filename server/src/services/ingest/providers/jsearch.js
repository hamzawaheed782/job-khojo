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

    const jobs = response.data?.data ?? [];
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
  // employment_statuses is an array like ["full_time"]
  const empType = (raw.employment_statuses?.[0] ?? '').replace(/_/g, ' ');

  return {
    provider: 'jsearch',
    providerJobId: String(raw.id ?? ''),
    title: raw.job_title ?? '',
    company: raw.company ?? '',
    location: raw.long_location ?? raw.location ?? raw.short_location ?? '',
    employmentType: empType,
    postedAt: raw.date_posted ? new Date(raw.date_posted) : null,
    applyLink: raw.final_url ?? raw.source_url ?? raw.url ?? '',
    description: (raw.description ?? '').replace(/<[^>]+>/g, '').trim(),
    salaryText: raw.salary_string ?? '',
    raw,
  };
}
