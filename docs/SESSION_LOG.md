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
