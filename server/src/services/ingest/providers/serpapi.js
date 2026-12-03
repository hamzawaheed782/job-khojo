/**
 * services/ingest/providers/serpapi.js
 *
 * Fetches jobs from SerpAPI Google Jobs.
 * Sample response shape from docs/EXTERNAL_APIS.md:
 *   job_id, title/job_title, company_name, location, job_employment_type,
 *   source_link (applyLink), apply_options[], description,
 *   detected_extensions.salary, detected_extensions.schedule_type
 *
 * NEVER called in tests — use fixtures/serpapi-sample.json instead.
 */

import axios from 'axios';
import { env } from '../../../config/env.js';
import {
  JOB_QUERY,
  JOB_LOCATION,
  SERPAPI_NUM_PAGES,
} from '../../../config/constants.js';

/**
 * Fetch jobs from SerpAPI (Google Jobs engine).
 * @returns {Promise<object[]>} Array of raw job objects.
 */
export async function fetchSerpApi() {
  if (!env.ALLOW_LIVE_INGEST) {
    throw new Error('SerpAPI: live ingest is disabled (ALLOW_LIVE_INGEST=false)');
  }

  const allJobs = [];
  let nextPageToken = null;

  for (let page = 0; page < SERPAPI_NUM_PAGES; page++) {
    const params = {
      engine: 'google_jobs',
      q: JOB_QUERY,
      location: JOB_LOCATION,
      hl: 'en',
      gl: 'in',
      api_key: env.SERPAPI_API_KEY,
    };
    if (nextPageToken) params.next_page_token = nextPageToken;

    const response = await axios.get('https://serpapi.com/search', {
      params,
      timeout: 15_000,
    });

    const jobs = response.data?.jobs_results ?? [];
    allJobs.push(...jobs);
    nextPageToken = response.data?.serpapi_pagination?.next_page_token ?? null;
    if (!nextPageToken || jobs.length === 0) break;
  }

  return allJobs;
}

/**
 * Normalize a SerpAPI job record to our standard shape.
 * @param {object} raw
 * @returns {object} Normalized job fields
 */
export function normalizeSerpApi(raw) {
  // Best apply link: source_link, or first apply_options entry
  const applyLink =
    raw.source_link ??
    raw.apply_options?.[0]?.link ??
    raw.share_link ??
    '';

  return {
    provider: 'serpapi',
    providerJobId: raw.job_id ?? '',
    title: raw.job_title ?? raw.title ?? '',
    company: raw.company_name ?? '',
    location: raw.location ?? '',
    employmentType: raw.detected_extensions?.schedule_type ?? raw.job_employment_type ?? '',
    postedAt: null, // SerpAPI doesn't reliably return a parseable date
    applyLink,
    description: (raw.description ?? '').replace(/<[^>]+>/g, '').trim(),
    salaryText: raw.detected_extensions?.salary ?? raw.extensions?.[0] ?? '',
    raw,
  };
}
