# Session Log

One entry per working session, newest at the bottom. Keep each entry to about 6 lines.

Template:
```
## YYYY-MM-DD | Session N
Goal:
Done:
Decisions (ids):
Problems / blockers:
Next:
```

## 2026-11-17 | Session 0
Goal: Create agent instruction files.
Done: All docs, prompts, env example and rules files created from the bootstrap file.
Decisions: D-001 to D-018.
Problems / blockers: Provider API docs not yet pasted.
Next: Human completes the checklist, then "start Phase 0".

## 2026-11-20 | Session 2
Goal: Phase 1 — error handler, response envelope, zod validation middleware, rate limiting.
Done: AppError class, apiResponse helpers, errorHandler middleware (ZodError, AppError, Mongo 11000, CastError, multer, 500), validateBody/validateParams/validateQuery factories, three rate limiters (auth 10/15m, resume 5/h, default 100/min), app.js wired with cookie-parser + all middleware. 29 server tests all passing, lint clean.
Decisions: none new.
Problems / blockers: none.
Next: Phase 2 — User model, register/login (local), Google OAuth, JWT cookie, /auth/me, logout, safe merge rule, tests.

## 2026-11-29 | Session 4
Goal: Phase 3 — Resume model, PDF parsing, LLM extraction, routes, resumeQuery, tests.
Done: Resume Mongoose model (personalInfo + skills + experience + education + projects + certifications sub-schemas, pre-save phone normalization to +91XXXXXXXXXX, case-insensitive skill deduplication, resumeQuery cap). LangChain PDFLoader from Blob (never touches disk). Groq + Gemini LLM clients with retry + fallback. generateJson facade (zod-validated output). resumeParser.js (PDF→text→LLM). resumeQuery builder (PII-stripped). POST /api/resume/parse (multer memory, 5 MB, PDF magic byte check, 422 on PARSE_FAILED). PUT /api/resume (zod validation, upsert, sets onboardingStatus=complete + matchStatus=pending). GET /api/resume. 65 server tests all passing, lint clean. Fixed: AppError named-vs-default import bug, req.user.id vs ._id, sendSuccess arg order, vi.importActual corrupting Vite SSR module registry.
Decisions: Use plain vi.mock factory (no importActual) for LangChain-dependent modules in tests to avoid Vite SSR module registry corruption.
Problems / blockers: Phase 4 blocked — requires provider API docs pasted into docs/EXTERNAL_APIS.md.
Next: Phase 4 — Job ingestion (after human pastes API docs).

## 2026-12-03 | Session 5
Goal: Implement Phase 6 and Phase 7; include the minimum Phase 5 backend prerequisite approved by the owner.
Done: Matching/search/description persistence and triggers; application and account APIs; auth, onboarding, resume review, responsive jobs/detail and account UI. Added integration and UI tests.
Decisions (ids): Phase 5 prerequisite included with owner approval; no new architecture decisions.
Problems / blockers: Phase 4.7 startup catch-up remains open. npm reports 9 audit advisories (4 moderate, 2 high, 3 critical).
Next: Implement Phase 4.7 catch-up, then continue Phase 8 hardening.

## 2026-12-25 | Session 6
Goal: Fix Pinecone matching failures on document-schema indexes.
Done: Switched Pinecone upsert, semantic search, and cleanup to the Documents API; added batching/result-mapping/delete tests; updated API and progress docs.
Decisions (ids): No new architecture decision; keep the configured document index and integrated embedding.
Problems / blockers: Full server tests: 97 passed, 2 account.test.js failures (MissingSchemaError: Job); targeted Pinecone tests and server lint pass.
Next: Investigate account test failures separately; continue Phase 4.7 catch-up, then Phase 8 hardening.

## 2026-12-25 | Session 7
Goal: Add a safe Mongo-to-Pinecone reindex utility for canonical job IDs.
Done: Added a dry-run-by-default cursor script using Mongo `_id` + description, aligned upserts to the `job_description` search field, and added a test for description-only input. Pinecone tests (5) and server lint pass; script syntax checked.
Decisions (ids): Require `--execute` before Pinecone writes; leave existing Pinecone documents untouched.
Problems / blockers: Script was not run against live MongoDB/Pinecone; existing stale Pinecone IDs may remain until explicitly cleaned.
Next: Review dry-run count, execute the reindex when ready, and decide separately whether stale Pinecone documents should be removed.

## 2026-12-26 | Session 8
Goal: Add diagnostics for matched jobs flowing from the API to the jobs page.
Done: Added count/status/filter logs to match listing, API response, and JobsPage load/render stages; logs omit user IDs, resume text, and job details.
Decisions (ids): Keep behavior unchanged and log aggregate counts only.
Problems / blockers: Root lint passes. Client tests timed out at 120s; targeted server tests could not start MongoMemoryServer within its 10s startup limit.
Next: Use browser and server consoles to trace the next match-list request; rerun tests when the local test environment is responsive.
