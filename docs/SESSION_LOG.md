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

## 2026-11-29 | Session 3
Goal: Phase 2 — full auth system.
Done: User model (email unique+lowercase, passwordHash, googleId, onboardingStatus, matchStatus, hashPassword static, verifyPassword instance), Passport.js local+Google strategies, JWT httpOnly cookie middleware (signAndSetCookie, clearCookie, requireAuth), auth controller (register, login, logout, getMe, googleCallback), auth router mounted at /api/auth. Rate limiters patched to no-op in NODE_ENV=test. mongodb-memory-server binary pre-downloaded (~600 MB, one-time). 44 server + 2 client tests all passing, lint clean.
Decisions: Rate limiters disabled in test env (node process env check) to prevent false 429s in fast-running test suites.
Problems / blockers: mongodb-memory-server binary download took multiple attempts due to 120s hook timeout; fixed by pre-downloading outside Vitest.
Next: Phase 3 — Resume model, PDF parsing (LangChain PDFLoader), LLM extraction (Groq + Gemini fallback), /resume/parse + /resume routes, resumeQuery builder, tests.
