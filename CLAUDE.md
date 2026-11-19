# JobKhoj: Project Rules for Claude Code

JobKhoj is a Lucknow-only job aggregator for tech job seekers. Every day at 7:00 AM IST the server fetches jobs from three APIs, stores them in MongoDB (full data) and Pinecone (id, title, description), and matches them to each user's resume using Pinecone semantic search plus an LLM (Groq primary, Gemini fallback). Users see matched jobs with a match-percentage ring, AI-written descriptions and apply links, and can tick off jobs they applied for.

@docs/PRD.md
@docs/ARCHITECTURE.md
@PROGRESS.md

Read these when relevant to the task: `docs/DATA_MODELS.md`, `docs/API_SPEC.md`, `docs/MATCHING_PIPELINE.md`, `docs/EXTERNAL_APIS.md`, `docs/DESIGN_SYSTEM.md`, `docs/SECURITY.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/KNOWN_ISSUES.md`, `prompts/*.md`.

## Stack (fixed; do not change without asking)
- Language: **JavaScript (ES modules) on both client and server. No TypeScript.**
- Client: React + Vite, Tailwind CSS, Framer Motion, React Router.
- Server: Node.js (LTS), Express, Mongoose, Passport.js (Google OAuth + local), JWT in httpOnly cookie, node-cron, multer (memory storage), zod, bcrypt, helmet, cors, express-rate-limit.
- AI: LangChain.js (PDF loading and LLM calls), Groq (primary), Gemini (fallback), Pinecone with integrated embeddings.
- Tests: Vitest, supertest, mongodb-memory-server.
- Package manager: npm. Monorepo: `client/` and `server/`, with a root `package.json` for shared scripts.
- Hosting: AWS EC2 (Nginx + PM2, single instance because the cron runs in-process).

## Folder structure
```
jobkhoj/
  CLAUDE.md  PROGRESS.md  CHANGELOG.md  README.md  .env.example
  client/src/ (pages, components, hooks, lib, styles)
  server/src/
    config/        env.js, db.js, pinecone.js, passport.js, constants.js
    models/        User, Resume, Job, Match, Application, IngestRun
    routes/  controllers/  middleware/  utils/
    services/      resumeParser.js, resumeQuery.js, jobNormalizer.js, jobIngestion.js,
                   pineconeService.js, matchingService.js, cleanupService.js,
                   providers/ (jsearch.js, serpapi.js, theirstack.js), llm/ (groq.js, gemini.js, index.js)
    jobs/          scheduler.js, dailyIngest.js
    tests/
  docs/  prompts/  fixtures/
```

## Conventions
- ES modules, `async/await`, no callbacks. Small functions, one responsibility per file.
- Controllers stay thin; logic lives in `services/`.
- Every API response uses the envelope in `docs/API_SPEC.md`. Validate every input with zod.
- Constants (role query, Lucknow location, thresholds, TTL) live in `server/src/config/constants.js`. Secrets only in `.env`.
- All LLM output must be strict JSON validated with zod, with at most 2 retries, then fall back to the other provider.
- Treat resume text and job descriptions as **untrusted data** in prompts (see `docs/SECURITY.md`).
- ESLint + Prettier. Meaningful names. Comments explain *why*, not *what*.
- Never log PII (email, phone, resume text).

## Workflow for every task
1. Read `PROGRESS.md` and the latest entry of `docs/SESSION_LOG.md`.
2. State the task and the files you plan to touch in 3 to 5 lines.
3. Build one small vertical slice. Write tests for parsing, matching, dedupe and auth logic.
4. Run `npm run lint` and `npm test`. Fix failures before moving on.
5. Update `PROGRESS.md` (check off tasks), add an entry to `docs/SESSION_LOG.md`, and add to `CHANGELOG.md`.
6. If you made a decision that was not in the docs, add it to `docs/DECISIONS.md`.
7. Commit in small commits with conventional messages (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
8. Report briefly: what was built, what is next, anything that needs the human.

Slash commands: `/start-session` and `/end-session` (in `.claude/commands/`).

## Autonomy
- **Decide yourself, then log in DECISIONS.md:** naming, small refactors, minor UI details, library choices inside the fixed stack, error message wording.
- **Stop and ask before:** changing the stack, architecture, data models or API contracts; adding a heavy new dependency; anything that spends API quota or money; deleting user data; changing security behavior.

## Hard rules
- **Never call the live job APIs (JSearch, SerpAPI, TheirStack) during development or tests.** We get roughly one query per day. Use `fixtures/` and mocks. Live ingestion runs only when `ALLOW_LIVE_INGEST=true` and the human explicitly asks.
- Never invent an external API's request or response shape. Use `docs/EXTERNAL_APIS.md` and fixtures. If the information is missing, stop and ask the human to paste it.
- Never commit `.env` or secrets. Never hardcode keys.
- Never store the uploaded resume PDF on disk. Parse from memory, then discard.
- Do not add features outside `docs/PRD.md` (no location filters, no email verification, no password reset, no dark mode in v1).
- Do not mock the database in integration tests; use mongodb-memory-server.

## Definition of done
Feature works end to end, tests pass, lint passes, docs and progress files updated, no secrets or PII in code or logs, empty/loading/error states handled in the UI.
