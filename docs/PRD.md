# Product Requirements: JobKhoj

(JobKhoj is the working app name. It is defined once in `APP_NAME` / `VITE_APP_NAME`; use that constant everywhere so it is easy to rename.)

## Purpose
Job seekers in Lucknow waste time searching many sites. JobKhoj gathers tech jobs in Lucknow (Uttar Pradesh) from three APIs onto one platform and shows only the jobs relevant to the user's resume, ranked by match percentage.

## Users
Job seekers (students, freshers and professionals) looking for IT and software jobs in Lucknow.

## Scope v1
**In:** Google and email/password sign-in; resume upload (PDF) or manual entry; parsed-data review; optional links step; daily job ingestion; resume-to-job matching; match list with percentage ring; job detail with AI description and apply link; applied tick-marks with Applied/Remaining filter; edit resume; download data (JSON); delete account.

**Out (not in v1):** other cities, location/salary/type filters, user job preferences, email verification, forgot-password, notifications, employer features, dark mode, admin dashboard.

## User flows
1. **New user:** Login page (Google or email) -> Onboarding choice (Upload resume or Fill manually) -> Review/edit parsed fields -> Optional links step (GitHub, LinkedIn, LeetCode, Codeforces, website) -> Save -> "Finding your matches" state -> Jobs page.
2. **Returning user:** Login -> Jobs page (straight in, if resume is complete).
3. **Jobs page:** left list of matched jobs (title, company, ring %), right detail (company, location, posted date, employment type, matched/missing skills, AI description, "Apply" link, "Mark as applied" tick). Filter: All / Applied / Remaining.
4. **Account menu (top right):** Edit resume, Download my data (JSON), Delete account, Log out.
5. **Parse failure:** if the PDF cannot be parsed, show a friendly message and open the manual form.

## Functional requirements
- FR-1 Google OAuth and email/password registration and login. No email verification. No password reset.
- FR-2 Same email across Google and password = one account (see `docs/SECURITY.md` for the safe merge rule).
- FR-3 Resume upload: PDF only, max 5 MB, parsed into the schema in `docs/DATA_MODELS.md`, then shown for review before saving.
- FR-4 Mandatory fields: full name, email, phone, at least one technical skill or tool, at least one education entry. Everything else is optional (experience may be empty for freshers).
- FR-5 After review, ask for missing links (GitHub, LinkedIn, LeetCode, Codeforces, website). All optional.
- FR-6 Every day at 07:00 IST: clean up expired jobs, fetch jobs from the 3 APIs with the fixed query, normalize, dedupe, store in MongoDB and Pinecone, then re-match all users.
- FR-7 Jobs expire 5 days after they are stored. Expired jobs are removed from MongoDB, Pinecone, matches and applied lists.
- FR-8 Matching runs when a resume is saved or edited, and after each daily ingest.
- FR-9 Only jobs with match >= 35% are shown. Match ring shows the percentage.
- FR-10 An AI description is written only for matched jobs, once per job, and cached.
- FR-11 User can mark/unmark a job as applied and filter by Applied / Remaining.
- FR-12 User can download all their data as JSON and delete their account and all data.
- FR-13 The UI is responsive. On mobile, the list and the detail are separate screens.

## Acceptance criteria (samples)
- Uploading a valid 1-page PDF returns a pre-filled review form in under 15 seconds.
- Saving a resume missing a mandatory field shows inline errors and does not save.
- After saving a resume, the user sees a loading state, then matches sorted by percentage, none below 35%.
- Clicking a job shows details on the right without a page reload; the Apply link opens in a new tab.
- Deleting the account removes the user's User, Resume, Match and Application documents.
- With one provider failing, the daily job still stores jobs from the others and logs the failure.

## Non-functional
Smooth, subtle animations (200 to 300 ms). First meaningful paint under 2 s on broadband. Accessible (labels, focus states, contrast, reduced-motion support). Minimal API cost: one fetch per provider per day, LLM descriptions cached per job.
