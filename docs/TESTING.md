# Testing Guide

- Runner: Vitest. API tests: supertest. DB: mongodb-memory-server (real Mongo behavior, not mocks).
- **Never call live job APIs, Pinecone or LLM providers in automated tests.** Mock those at the service boundary (`providers/*`, `pineconeService`, `llm/index.js`).
- Fixtures in `fixtures/`: `sample-resume.json`, provider sample responses (added once the human pastes them), a small job set with expected rough match bands.
- Must-have tests:
  - Auth: register, login, duplicate email, Google merge rule (password hash removed), cookie flags.
  - Resume: mandatory-field validation, normalization (phone, dates, skill dedupe), parse failure fallback, `resumeQuery` length cap.
  - Ingestion: each provider mapper, Lucknow filter, dedupe key, re-seen job refreshes expiry, one provider failing does not stop the run, catch-up logic.
  - Cleanup: Pinecone delete is called before Mongo delete; cascade removes Match and Application.
  - Matching: LLM output validation, retry then fallback, floor at 35%, unknown/missing jobIds, description cache reuse.
  - Account: export contents, delete cascade.
- Frontend: component tests for forms and MatchRing; one end-to-end happy path (login, onboarding, jobs) when Phase 7B is done.
- Before marking a phase done: `npm run lint` and `npm test` pass.
