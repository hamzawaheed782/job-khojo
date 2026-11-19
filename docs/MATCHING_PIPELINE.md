# Matching Pipeline

Goal: show each user only jobs relevant to their resume, with a trustworthy percentage between 35 and 100.

## Steps
1. **Build the resume query** (`resumeQuery.js`). One plain-text string, ordered by importance so truncation drops the least useful parts:
   `Title: ... | Skills: (technical, then tools) | Summary: ... | Experience: role at company ... | Projects: name, technologies, one-line summary | Education: degree, field`
   Keep it within the embedding model's input limit (target ~400 tokens, about 1500 characters, until the model is confirmed). No emails, phones or links in the query.
2. **Semantic search.** Pinecone search on namespace `jobs` with the query text, `top_k = 20` (`MATCH_TOP_K`). Keep each hit's `_id`, title, and similarity score.
3. **Load jobs** from MongoDB by id (full description, apply link).
4. **LLM scoring (batch).** One call per user: compact resume + the up-to-20 jobs (id, title, description trimmed to ~1200 chars) using `prompts/match_score.md`. Output strict JSON validated by zod: `matchPercent`, `matchedSkills`, `missingSkills`, `reason` per job. Similarity score is given as a hint; the LLM returns the final percentage using the rubric.
5. **Filter and rank.** Drop `matchPercent < 35` (`MATCH_MIN_PERCENT`). Sort descending. Clamp to integers 0 to 100. If the LLM omits a job, it is dropped. If it returns an unknown jobId, ignore it.
6. **Describe (only matched jobs, cached).** For kept jobs with `aiDescription == null`, call the LLM once (batched, up to 10 jobs per call) with `prompts/job_description.md` and save into `Job.aiDescription`. Other users matching the same job reuse it.
7. **Persist.** Replace the user's Match documents; set `matchStatus = ready`, `lastMatchedAt = now`.

## Failure handling
- Provider order: Groq, then Gemini. Retry invalid JSON up to 2 times before switching providers.
- If both fail: keep the user's previous matches, set `matchStatus = failed`, log the error without PII, and let the next run retry.
- If Pinecone returns no hits: `ready` with an empty list (UI shows an empty state).

## Triggers
- After `PUT /api/resume` (async, in-process queue with a per-user lock).
- After each daily ingest, for all users with a resume (concurrency 2 to 3).

## Quality notes
- Users may be freshers with no experience. The rubric must not zero them out; it should penalize jobs that need far more experience than the candidate has.
- Keep a small evaluation set in `fixtures/` (sample resume + sample jobs + expected rough bands) and a test that checks the output schema and the 35% floor, using a mocked LLM.
