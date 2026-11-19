# External APIs

> **Rule for the agent:** the sections below are *starting notes from memory and are unverified*. The "Pasted docs" sections (filled by the human) override them. If a pasted section is empty, stop and ask the human before writing provider code. Never guess response shapes. Never call these APIs in dev or tests; build against `fixtures/`.

## Fixed query (all providers)
- Roles: "software developer" and "IT" (IT and software development jobs)
- Location: Lucknow, Uttar Pradesh, India
- Frequency: **one fetch per provider per day** (the human's plan allows about one query a day). Inside that one fetch, request the maximum results/pages the plan allows, because the goal is to collect as many relevant jobs as possible per call.
- Constants live in `server/src/config/constants.js`: `JOB_QUERY`, `JOB_LOCATION`, per-provider `maxPages` / `limit`, `datePosted` window.
- After normalization, keep only jobs whose location mentions Lucknow; count the rest as `droppedOutOfArea` in `IngestRun`.

## Plan limits (human to fill)
- JSearch: ____ requests/month, ____ results per request
- SerpAPI: ____ searches/month
- TheirStack: ____ credits/month, credits per job
- Open question for the human: is "one query per day" per provider or in total? Default assumption: **one per provider**.

## Provider notes (unverified starting points)
- **JSearch (RapidAPI):** GET `/search` on host `jsearch.p.rapidapi.com`; headers `X-RapidAPI-Key`, `X-RapidAPI-Host`; params like `query`, `page`, `num_pages`, `country`, `date_posted`.
- **SerpAPI:** `engine=google_jobs`, params `q`, `location`, `api_key`; pagination via a next-page token; each page may cost one search.
- **TheirStack:** POST `/v1/jobs/search` with Bearer token and a JSON body of filters (job title, country, posted-at max age, limit); each returned job may consume credits.

## Normalization targets
Every provider must map to: `providerJobId, title, company, location, employmentType, postedAt, applyLink, description, salaryText, raw`. Strip HTML from descriptions. Skip jobs without a title, company or apply link.

## Pinecone (integrated embeddings)
- Index `lucknow-jobs` (host URL in `PINECONE_INDEX_HOST`), namespace `jobs`.
- We send **text**; Pinecone creates the embeddings. Use the current Pinecone Node SDK's text-record upsert and text search methods (names have changed between SDK versions: check the installed version's docs before coding).
- Check the embedding model's **max input tokens** (some models allow only 512). The resume query and job text must be trimmed to fit. Record the model in `docs/DECISIONS.md`.
- Upsert records in batches (integrated-embedding upserts have a small per-request record limit, around 96; verify).
- Delete by ids during cleanup.

## Groq and Gemini
- Groq primary: model from `GROQ_MODEL` (the sample resume was parsed with `openai/gpt-oss-120b`). Gemini fallback: model from `GEMINI_MODEL` (human sets a current model id).
- Use LangChain.js chat model wrappers with JSON output, validated by zod.
- Respect free-tier rate limits: batch jobs per LLM call, low concurrency, exponential backoff on 429.

## Pasted docs
### JSearch
(paste here)
### SerpAPI (Google Jobs)
(paste here)
### TheirStack
(paste here)
### Pinecone SDK snippets used
(paste here)
