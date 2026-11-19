# Roadmap (build in this order; one phase at a time)

**Phase 0: Setup.** Monorepo scaffold (Vite React JS client, Express server), ESLint/Prettier, Vitest, root scripts (`dev`, `test`, `lint`), env loading with validation, README, first commit.
**Phase 1: Backend foundation.** Express app, Mongo connection, error handler, response envelope, health route, zod validation middleware, rate limiting, helmet/CORS.
**Phase 2: Auth.** User model, register/login, Google OAuth, JWT cookie, `/auth/me`, logout, safe merge rule, tests.
**Phase 3: Resume.** Resume model, PDF parse (LangChain PDFLoader + Groq structured extraction with Gemini fallback), `/resume/parse`, `/resume` save/get with mandatory-field validation, `resumeQuery` builder, tests with `fixtures/sample-resume.json`.
**Phase 4: Job ingestion** (blocked until provider docs are pasted). Provider modules built against fixtures, normalizer, dedupe, Job model, Pinecone service (upsert, delete), cleanup service, ingest orchestration, IngestRun, scheduler (07:00 IST) with catch-up and lock, guarded manual trigger.
**Phase 5: Matching.** Pinecone search, LLM scoring (batch, JSON, retries, fallback), description generation with cache, Match persistence, triggers (on save and after ingest), status polling.
**Phase 6: Applications and account.** Mark/unmark applied, filters, export JSON, delete account with cascade.
**Phase 7A: Frontend foundation and onboarding** (can start after Phase 3). Tailwind tokens, base components, router, auth pages, onboarding choice, upload and manual forms, review step, links step.
**Phase 7B: Frontend jobs experience** (after Phase 5 and 6). Jobs page two-pane, MatchRing, detail, applied checkbox and filter, account menu, loading/empty/error states, responsive layout, animations.
**Phase 8: Hardening and deploy.** Security review against `docs/SECURITY.md`, accessibility pass, tests green, EC2 + Nginx + PM2 + HTTPS, production env, monitoring logs, a dry run of the 07:00 job with `ALLOW_LIVE_INGEST=true` once.
**Phase 9: Polish.** Copy, micro-interactions, performance, README and docs final.
