# Decisions Log

Format: `D-xxx | date | decision | reason`. Add new entries at the bottom. Entries marked *(human)* came from the project owner.

- D-001 | 2026-11-17 | App name is **JobKhojo** (placeholder chosen by the agent author, owner said "fill for me"); stored in one constant. | Easy rename later.
- D-002 | 2026-11-17 | Site is Lucknow (Uttar Pradesh) only, all tech jobs, fixed role query "IT and software developer". *(human)* | No location or preference inputs; matching by resume only.
- D-003 | 2026-11-17 | One job-API query per day; maximize results within that query. *(human)* Interpreted as one per provider. | API cost.
- D-004 | 2026-11-17 | JavaScript on client and server, React + Vite, Express, Tailwind, Framer Motion, npm, monorepo. *(human defaults)* | Simplicity.
- D-005 | 2026-11-17 | Scheduler: node-cron in-process, 07:00 IST, hosted on AWS EC2. *(human)* | Needs an always-on server.
- D-006 | 2026-11-17 | Auth: Google OAuth + email/password, no verification, no password reset, JWT in httpOnly cookie, same email = one account. *(human)* | Scope choice.
- D-007 | 2026-11-17 | Safe merge: Google sign-in onto a password account deletes the password hash. | Prevents pre-registration takeover since emails are unverified. (agent author; confirm)
- D-008 | 2026-11-17 | Resume PDF only, 5 MB, deleted after parsing, parse failure falls back to manual form, user reviews parsed data. *(human)* | Privacy and UX.
- D-009 | 2026-11-17 | Resume schema = structure of `resume.json` sample, plus `leetcode` and `codeforces` link fields. *(human)* | Owner provided it.
- D-010 | 2026-11-17 | Pinecone: index `lucknow-jobs`, namespace `jobs`, integrated embeddings (send text),model - llama-text-embed-v2, host URL in `.env`. *(human)* | Pinecone embeds for us.
- D-011 | 2026-11-17 | LLMs: Groq primary, Gemini fallback. Similarity first, LLM re-ranks and explains. Show only >= 35%. *(human defaults)* | Consistent scores.
- D-012 | 2026-11-17 | Matching runs on resume save and after each daily ingest. *(human default)* | Fresh results.
- D-013 | 2026-11-17 | AI descriptions only for LLM-matched jobs, generated once per job and cached. *(human)* | Saves LLM cost.
- D-014 | 2026-11-17 | Expired jobs are removed from applied lists too (cascade). *(human)* | Owner chose "no".
- D-015 | 2026-11-17 | Re-seen jobs get `expiresAt` refreshed to now + 5 days. (agent author) | A job still returned by the API is still live.
- D-016 | 2026-11-17 | Pinecone cleanup is done by our daily job (Pinecone has no TTL); Mongo TTL index is a backstop with a 1-day grace. *(human: yes)* | Vectors must be removed first.
- D-017 | 2026-11-17 | Account menu: Edit resume, Download my data (JSON), Delete account, Log out. Applied/Remaining filter included. *(human)* | Scope.
- D-018 | 2026-11-17 | Tests use Vitest, supertest, mongodb-memory-server. Never call live job APIs in tests. | Quota protection.
