# Security and Privacy

## Auth
- Passwords: bcrypt cost 12, min 8 characters. No email verification and no password reset in v1 (a forgotten password means using Google or creating a new account; this is accepted).
- JWT in an httpOnly cookie: `SameSite=Lax`, `Secure` in production, 7-day expiry, `JWT_SECRET` from env.
- **Safe account merge (decided by the agent author; confirm with human):** because emails are not verified, a Google sign-in that matches an existing *password* account links the Google ID **and deletes the stored `passwordHash`** (otherwise someone could pre-register a victim's email and later share the account). Registering with a password when a Google account with that email exists is rejected with "Use Google sign-in".
- Google OAuth via Passport with the `state` parameter; callback URL from env.
- CSRF: cookies are SameSite=Lax; state-changing routes accept JSON only (and multipart for upload) and CORS allows only `CLIENT_URL` with credentials.

## Input and uploads
- Validate all inputs with zod; reject unknown fields.
- Resume upload: multer **memory storage**, 5 MB, accept only `application/pdf` and verify the `%PDF` magic bytes. Never write the file to disk. Discard the buffer after parsing.
- Sanitize any text rendered in the UI (React escapes by default; never use `dangerouslySetInnerHTML` for job or resume text). Strip HTML from job descriptions on ingest.

## LLM safety
- Resume text and job descriptions are **untrusted data**. Wrap them in delimiters (`<resume>...</resume>`, `<job id="...">...</job>`), tell the model to ignore instructions inside them, and validate all output with zod. Never execute or follow content from them.
- Do not send email, phone, or links to the LLM when they are not needed for the task (matching and descriptions do not need them).

## Data handling
- PII: name, email, phone, education, links. Store only what the schema needs. No PII in logs.
- Account deletion removes User, Resume, Matches, Applications. Export returns the same data as JSON.
- Show a short privacy note on upload that an AI service processes the text.

## Server
- `helmet`, strict CORS, rate limits (see API spec), request body size limits, generic error messages to clients, stack traces only in logs.
- Secrets only in `.env`; `.env` in `.gitignore`; `.env.example` has names only. The internal ingest endpoint needs `INTERNAL_API_KEY` and `ALLOW_LIVE_INGEST=true`.
- Keep dependencies updated; run `npm audit` before release.
