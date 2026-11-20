// Application-wide constants. No secrets here — those live in .env.
// Numbers that come from env are accessed via env.js; these are the fixed strings and limits.

/** Fixed job search query sent to all providers (one call per provider per day). */
export const JOB_QUERY = 'software developer OR IT developer';

/** Target city — all jobs are filtered to only include this location. */
export const JOB_LOCATION = 'Lucknow, Uttar Pradesh, India';

/** Lowercase keyword used to filter normalised location strings from provider responses. */
export const JOB_LOCATION_KEYWORD = 'lucknow';

// --- Per-provider fetch limits (maximise results within our daily quota) ---
/** JSearch: number of result pages to fetch (1–10 depending on plan). */
export const JSEARCH_NUM_PAGES = 1;
/** JSearch: recency filter — 'today' | 'week' | 'month' | 'all'. */
export const JSEARCH_DATE_POSTED = 'week';
/** SerpAPI (Google Jobs): number of result pages to fetch. */
export const SERPAPI_NUM_PAGES = 1;
/** TheirStack: max jobs per request (verify with plan limit). */
export const THEIRSTACK_LIMIT = 25;
/** TheirStack: only include jobs posted within this many days. */
export const THEIRSTACK_MAX_AGE_DAYS = 7;

// --- Matching ---
/** Max characters in the resume query string sent to Pinecone (~400 tokens). */
export const RESUME_QUERY_MAX_CHARS = 1500;
/** Max characters of a job description passed to the LLM for scoring. */
export const JOB_DESC_MAX_CHARS_FOR_LLM = 1200;
/** Max characters of a job description stored in Pinecone (~6000 chars). */
export const JOB_DESC_MAX_CHARS_FOR_PINECONE = 6000;
/** Number of jobs per AI-description generation batch. */
export const JOB_DESC_BATCH_SIZE = 10;
/** Number of users matched in parallel (keep low to respect Groq rate limits). */
export const MATCH_CONCURRENCY = 2;
/** LLM retries on bad JSON before switching to the fallback provider. */
export const LLM_MAX_RETRIES = 2;

// --- Pinecone ---
/** Batch size for integrated-embedding upsert calls (verify with current SDK docs). */
export const PINECONE_UPSERT_BATCH_SIZE = 96;
