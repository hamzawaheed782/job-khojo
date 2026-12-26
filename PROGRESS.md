# Progress Tracker

Update after every task. Status: `[ ]` todo, `[~]` in progress, `[x]` done, `[!]` blocked.

**Current phase:** Phase 7 complete → Phase 8 next (Phase 4.7 startup catch-up remains open)
**Last updated:** 2026-12-26

## Phase 0: Setup
- [x] 0.1 Monorepo scaffold (client Vite React JS, server Express)
- [x] 0.2 ESLint, Prettier, Vitest configured
- [x] 0.3 Root scripts: dev, test, lint
- [x] 0.4 Env loader with zod validation
- [x] 0.5 README with run instructions

## Phase 1: Backend foundation
- [x] 1.1 Express app, Mongo connection, health route
- [x] 1.2 Error handler and response envelope
- [x] 1.3 zod validation middleware
- [x] 1.4 helmet, CORS, rate limiting

## Phase 2: Auth
- [x] 2.1 User model (Mongoose schema, hashPassword, verifyPassword)
- [x] 2.2 Register and login (local — bcrypt, zod validation)
- [x] 2.3 Google OAuth (Passport.js GoogleStrategy)
- [x] 2.4 JWT httpOnly cookie, `/auth/me`, logout
- [x] 2.5 Safe account merge rule (D-007) and 15 tests

## Phase 3: Resume
- [x] 3.1 Resume model and zod schema (Mongoose sub-schemas, pre-save normalization)
- [x] 3.2 PDF to text (LangChain PDFLoader from memory buffer, never touches disk)
- [x] 3.3 LLM structured extraction (Groq primary, Gemini fallback, zod-validated)
- [x] 3.4 `/resume/parse`, `/resume` save and get (multer memory, upsert, 415/422 handling)
- [x] 3.5 `resumeQuery` builder (PII-stripped, capped at 1500 chars)
- [x] 3.6 Tests with mocked LLM/PDFLoader (21 tests — model normalization, routes, builder)

## Phase 4: Job ingestion [~] provider docs supplied; startup catch-up remains
- [x] 4.1 Provider modules (fixtures first)
- [x] 4.2 Normalizer and dedupe
- [x] 4.3 Job model and indexes
- [x] 4.4 Pinecone Documents API service (integrated-embedding upsert/search/delete)
- [x] 4.5 Cleanup service and cascade
- [x] 4.6 Ingestion orchestration and IngestRun
- [~] 4.7 Scheduler (07:00 IST), catch-up, lock (startup catch-up remains)
- [x] 4.8 Guarded manual trigger
- [x] 4.9 Mongo-to-Pinecone reindex script (dry-run by default)

## Phase 5: Matching
- [x] 5.1 Pinecone Documents API semantic search
- [x] 5.2 LLM scoring and validation
- [x] 5.3 Description generation and cache
- [x] 5.4 Match persistence and status
- [x] 5.5 Triggers (resume save, after ingest)

## Phase 6: Applications and account
- [x] 6.1 Applied mark/unmark and filters
- [x] 6.2 Export JSON
- [x] 6.3 Delete account with cascade

## Phase 7A: Frontend foundation and onboarding
- [x] 7A.1 Tailwind tokens and base components
- [x] 7A.2 Login and register pages
- [x] 7A.3 Onboarding choice, upload, manual form
- [x] 7A.4 Review step and links step

## Phase 7B: Frontend jobs experience
- [x] 7B.1 Jobs page two-pane
- [x] 7B.2 MatchRing and job detail
- [x] 7B.3 Applied checkbox and filter
- [x] 7B.4 Account menu (edit resume, export, delete, logout)
- [x] 7B.5 Loading, empty, error states
- [x] 7B.6 Responsive layout and animations

## Phase 8: Hardening and deploy
- [ ] 8.1 Security review
- [ ] 8.2 Accessibility pass
- [ ] 8.3 EC2, Nginx, PM2, HTTPS
- [ ] 8.4 Production dry run

## Phase 9: Polish
- [ ] 9.1 Copy and micro-interactions
- [ ] 9.2 Final docs
