# Data Models (Mongoose)

## User
| field | type | notes |
|---|---|---|
| email | String, unique, lowercase | required |
| name | String | |
| passwordHash | String or null | bcrypt (cost 12); null for Google-only |
| googleId | String or null | |
| onboardingStatus | enum `new`, `complete` | `complete` once a valid resume is saved |
| matchStatus | enum `none`, `pending`, `ready`, `failed` | |
| lastMatchedAt | Date | |
| createdAt, updatedAt | Date | |

## Resume (one per user, `userId` unique)
Shape taken from `fixtures/sample-resume.json`.
```
userId, source ("upload" | "manual"),
originalFileName, fileSize, pageCount, aiProvider, aiModel,   // metadata only; the PDF itself is never stored
parsedData: {
  personalInfo: { fullName*, title, email*, phone*, location, linkedin, github, leetcode, codeforces, website },
  professionalSummary,
  skills: { technical[], toolsAndTechnologies[], softSkills[], languages[] },
  experience: [{ company, role, startDate, endDate, description }],
  education: [{ institution, degree, fieldOfStudy, startDate, endDate, gradeOrGpa }],   // at least 1 required
  projects: [{ name, description, technologies[], link }],
  certifications: [{ name, issuer, date, link }]
},
resumeQuery,        // the text string sent to Pinecone (rebuilt on every save)
rawTextSnippet,     // first ~1000 chars of extracted text, for debugging only
createdAt, updatedAt
```
`*` = mandatory. Also mandatory: at least one entry in `skills.technical` or `skills.toolsAndTechnologies`.
Normalization on save: trim strings, dedupe skills (case-insensitive, across lists), phone to `+91XXXXXXXXXX` format where possible, dates as `MM/YYYY`.
Note: the sample file lacks `leetcode` and `codeforces` keys; add them with empty defaults.

## Job
```
provider ("jsearch" | "serpapi" | "theirstack"), providerJobId, sources[] (providers that returned it),
dedupeKey (unique), title, company, location, employmentType, postedAt, applyLink,
description, salaryText (optional), raw (full API payload),
aiDescription (null until generated), fetchedAt, expiresAt
```
- `dedupeKey = sha1(normalize(company) + "|" + normalize(title) + "|" + normalize(location))`. Normalize = lowercase, strip punctuation and gender tags like "(m/f/d)", collapse spaces.
- Indexes: unique `dedupeKey`; TTL index on `expiresAt` with `expireAfterSeconds: 86400` as a **backstop only** (the cleanup job deletes Pinecone vectors first, then Mongo).
- If an already-stored job is seen again, update `sources` and refresh `expiresAt` to now + 5 days (it is still live).

## Pinecone record (index `lucknow-jobs`, namespace `jobs`)
```
{ _id: <Job._id as string>, chunk_text: "<title>. <description, trimmed to ~6000 chars>", title: "<title>" }
```
The text field name must match the index's `field_map`; confirm when the index is created. Only job id, title and description go to Pinecone.

## Match (unique on userId + jobId)
```
userId, jobId, similarityScore (from Pinecone), matchPercent (0-100 int, final),
matchedSkills[], missingSkills[], reason, llmProvider, computedAt
```
Replaced wholesale for a user on each matching run.

## Application (unique on userId + jobId)
```
userId, jobId, appliedAt
```
Deleted when the job expires (cascade) or the user unmarks it.

## IngestRun
```
runDate (IST date string), startedAt, finishedAt, perProvider: {jsearch:{fetched,kept,error}, serpapi:{...}, theirstack:{...}},
newJobs, duplicates, expiredRemoved, status
```
