# Changelog

All notable changes, newest first. Format: `YYYY-MM-DD: type: description`.

- 2026-12-26: chore: add safe backend and UI logs for matched-job loading and rendering.
- 2026-12-25: fix: add guarded Mongo-to-Pinecone reindex script and align upserts with the embedded `job_description` field.
- 2026-12-25: fix: switch Pinecone upsert, search and cleanup to the Documents API for schema-based indexes; add service tests.
- 2026-12-03: feat: Phase 6 applications/account APIs and Phase 7 responsive auth, resume onboarding/review, matched jobs and account UI; added the minimum Phase 5 matching service/API prerequisite. 99 tests pass, lint and client build clean.
- 2026-11-29: feat: Phase 3 — Resume model (sub-schemas, pre-save phone/skill normalization), LangChain PDFLoader (memory), Groq+Gemini LLM extraction (zod-validated, fallback), /resume/parse + /resume routes, resumeQuery builder (PII-stripped, 1500-char cap); 65 tests all passing.
- 2026-11-29: feat: Phase 2 — User model, register/login (local), Google OAuth, Passport.js, JWT httpOnly cookie, /auth/me, logout, safe merge rule (D-007); rate limiters disabled in test env; 44 server + 2 client tests passing.
- 2026-11-20: feat: Phase 1 — AppError, errorHandler, validateBody/Params/Query, three rate limiters, cookie-parser; 29 server tests passing.
- 2026-11-20: feat: Phase 0 — monorepo scaffold
- 2026-11-17: docs: agent instruction files, prompts and env example added.
