# Known Issues and Open Items

## Open questions for the human
- [x] **Provider response docs supplied** in `docs/EXTERNAL_APIS.md`.
- [ ] Plan limits per provider; is "one query per day" per provider or total?
- [ ] Confirm the max input tokens for the selected Pinecone model `llama-text-embed-v2` (affects the resume query length).
- [ ] Confirm the safe-merge rule (D-007) and the re-seen-job rule (D-015).
- [ ] Set `GEMINI_MODEL` to a current model id.
- [ ] Approve the two extra status colors (error, success) or choose from the existing palette.
- [ ] Confirm the app name (D-001).

## Known limitations
- The sample resume shows the parser misses hyperlink URLs (the PDF text only contained the labels "Github Linkedin leetcode"). That is why the links step exists. Optional later improvement: read PDF link annotations.
- Parsed project names can be odd (e.g. "Compilee - compile"); the review step lets the user fix them.
- The sample resume is a fresher profile with no experience; matching quality must be checked on fresher-style profiles.
- No password reset: a forgotten password means using Google or a new account (accepted).
- Single EC2 instance means the cron has no redundancy (catch-up on restart mitigates missed runs).

## Bugs
- [ ] Phase 4.7 startup catch-up is still missing: if the server starts after 07:00 IST and today's ingest has not run, it does not trigger a catch-up run.
- [ ] Dependency install reports 9 npm audit advisories (4 moderate, 2 high, 3 critical); not assessed or remediated in this task.
