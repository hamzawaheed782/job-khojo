# API Spec (REST, JSON)

Base: `/api`. Auth by httpOnly cookie `token`. Response envelope:
```
success: { "success": true, "data": ... }
error:   { "success": false, "error": { "code": "VALIDATION_ERROR", "message": "..." , "details": [...] } }
```
Status codes: 200/201 ok, 400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 413 file too large, 429 rate limited, 500 server error.

## Auth
| Method | Path | Notes |
|---|---|---|
| POST | /auth/register | `{name, email, password}`; password min 8 chars; 409 if email exists |
| POST | /auth/login | `{email, password}`; sets cookie |
| GET | /auth/google | starts OAuth |
| GET | /auth/google/callback | sets cookie, redirects to `CLIENT_URL` |
| POST | /auth/logout | clears cookie |
| GET | /auth/me | `{user, hasResume, onboardingStatus, matchStatus}` |

## Resume
| Method | Path | Notes |
|---|---|---|
| POST | /resume/parse | multipart `file` (PDF, <= 5 MB). Returns draft `parsedData` plus metadata. **Does not save.** Falls back with `{code: "PARSE_FAILED"}` so the client opens the manual form |
| PUT | /resume | full `parsedData` + `source`; validates mandatory fields; saves; sets `matchStatus=pending`; starts matching async |
| GET | /resume | current resume |

## Jobs and matches
| Method | Path | Notes |
|---|---|---|
| GET | /jobs/matches | `?filter=all\|applied\|remaining`; returns `{status, matches:[{jobId, title, company, location, matchPercent, applied}]}` sorted by percent |
| GET | /jobs/:id | only if the user has a Match for it: title, company, location, postedAt, employmentType, applyLink, aiDescription, matchPercent, matchedSkills, missingSkills, reason, applied |

## Applications
| Method | Path | Notes |
|---|---|---|
| PUT | /applications/:jobId | mark applied (idempotent) |
| DELETE | /applications/:jobId | unmark |
| GET | /applications | list of applied jobs |

## Account
| Method | Path | Notes |
|---|---|---|
| GET | /account/export | JSON file download: user, resume, applications (with job title and company) |
| DELETE | /account | requires `{confirm: true}`; deletes User, Resume, Matches, Applications; clears cookie |

## Internal
| Method | Path | Notes |
|---|---|---|
| POST | /internal/ingest | header `x-internal-key` must equal `INTERNAL_API_KEY`; refuses unless `ALLOW_LIVE_INGEST=true` |
| GET | /health | `{status:"ok"}` |

Rate limits: auth routes 10 per 15 min per IP; `/resume/parse` 5 per hour per user; everything else 100 per minute per IP.
