# Architecture

## Overview
```
[React client] <--HTTPS/JSON + httpOnly cookie--> [Express API]
                                                     |
        +--------------------+-----------------------+----------------------+
        |                    |                       |                      |
    MongoDB             Pinecone (lucknow-jobs,   Groq / Gemini        Job APIs (JSearch,
 (users, resumes,        namespace "jobs",        (parse, score,        SerpAPI, TheirStack)
  jobs, matches,         integrated embeddings)    describe)             called only by cron
  applications)
```

## Daily pipeline (07:00 IST, node-cron, timezone `Asia/Kolkata`)
1. `cleanupService`: find jobs with `expiresAt <= now`; delete their vectors in Pinecone; then delete the jobs from MongoDB and cascade-delete their Match and Application documents.
2. `jobIngestion`: call each provider once with the fixed query (see `docs/EXTERNAL_APIS.md`), using `Promise.allSettled` so one failure does not stop the others.
3. `jobNormalizer`: map every provider's response to the common Job shape, keep only Lucknow jobs, compute `dedupeKey`.
4. Upsert into MongoDB (full data, `expiresAt = now + 5 days`). Upsert only new jobs into Pinecone in batches.
5. Write an `IngestRun` document (counts per provider, errors, duration).
6. `matchingService`: re-match every user that has a resume (concurrency 2 to 3 to respect Groq limits).

Catch-up: on server start, if no `IngestRun` exists for today (IST) and the time is past 07:00, run the pipeline once. A lock prevents two runs at once.

## Request flows
- **Auth:** Passport (google-oauth20 and local) -> sign JWT -> set httpOnly cookie -> `auth` middleware reads cookie.
- **Resume upload:** multer (memory) -> PDF check -> LangChain PDFLoader (from a Blob) -> text -> LLM structured extraction -> zod validate -> return draft (not saved) -> user reviews -> `PUT /api/resume` saves -> async matching job starts.
- **Matches:** `GET /api/jobs/matches` returns `{status, matches}`; the client polls while status is `pending`.

## Deployment (AWS EC2)
- One Ubuntu EC2 instance: Node LTS, PM2 (single instance), Nginx (reverse proxy for `/api`, serves the built client), HTTPS with Let's Encrypt.
- MongoDB: the URI in `.env` (Atlas recommended). Backups enabled.
- Environment: `.env` on the server only. Security group: 80/443 public, 22 restricted to your IP.
- PM2 restarts on crash; the catch-up logic handles missed 7 AM runs after a reboot.

## Boundaries
- Only the scheduler and the guarded `POST /api/internal/ingest` can call job APIs.
- LLM provider logic is isolated in `services/llm/` behind one function: `generateJson({prompt, schema, task})` that handles Groq primary, Gemini fallback, retries and zod validation.
