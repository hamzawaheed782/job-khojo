# External APIs

> **Rule for the agent:** the sections below are *starting notes from memory and are unverified*. The "Pasted docs" sections (filled by the human) override them. If a pasted section is empty, stop and ask the human before writing provider code. Never guess response shapes. Never call these APIs in dev or tests; build against `fixtures/`.

## Fixed query (all providers)
- Roles: "software developer" and "IT" (IT and software development jobs)
- Location: Lucknow, Uttar Pradesh, India
- Frequency: **one fetch per provider per day** (the human's plan allows about one query a day). Inside that one fetch, request the maximum results/pages the plan allows, because the goal is to collect as many relevant jobs as possible per call.
- Constants live in `server/src/config/constants.js`: `JOB_QUERY`, `JOB_LOCATION`, per-provider `maxPages` / `limit`, `datePosted` window.
- After normalization, keep only jobs whose location mentions Lucknow; count the rest as `droppedOutOfArea` in `IngestRun`.

## Plan limits (human to fill)
- JSearch: 200 requests/month, 10 results per request
- SerpAPI: 250 searches/month
- TheirStack: 200 credits/month, credits per job
- Open question for the human: is "one query per day" per provider or in total? Default assumption: **one querry per day for each provider**.

## Provider notes (unverified starting points)
- **JSearch (RapidAPI):** GET `/search` on host `jsearch.p.rapidapi.com`; headers `X-RapidAPI-Key`, `X-RapidAPI-Host`; params like `query`, `page`, `num_pages`, `country`, `date_posted`.
- **SerpAPI:** `engine=google_jobs`, params `q`, `location`, `api_key`; pagination via a next-page token; each page may cost one search.
- **TheirStack:** POST `/v1/jobs/search` with Bearer token and a JSON body of filters (job title, country, posted-at max age, limit); each returned job may consume credits.

## Normalization targets
Every provider must map to: `providerJobId, title, company, location, employmentType, postedAt, applyLink, description, salaryText, raw`. Strip HTML from descriptions. Skip jobs without a title, company or apply link.

## Pinecone (integrated embeddings)
- Index `lucknow-jobs` (host URL in `PINECONE_INDEX_HOST`), namespace `jobs`.
- The index uses a document schema with integrated embeddings. Use the Documents API through `index.documents`; do not call legacy `upsertRecords`, `searchRecords`, or vector delete methods on this index.
- Upsert with `documents.upsert({ documents })`, semantic search with `documents.search({ topK, scoreBy: [{ type: 'embed', fields: ['job_description'], query }] })`, and cleanup with `documents.delete({ ids })`.
- The `job_description` schema field must declare `embed`. Documents use the Mongo job `_id` as Pinecone `_id`; do not use provider IDs for this field. The Node SDK must support the Documents API and API version `2026-07` or later (integrated embedding on document indexes requires Node SDK 9.1.0 or later).
- Check the embedding model's **max input tokens** (some models allow only 512). The resume query and job text must be trimmed to fit. Record the model in `docs/DECISIONS.md`.
- Upsert documents in batches of at most 96 for integrated-embedding indexes. To rebuild IDs from Mongo, run `node server/mongo_to_pinecone.js` for a count-only dry run, then `node server/mongo_to_pinecone.js --execute` to perform billed Pinecone embedding/upserts. This only upserts current Mongo jobs; it does not remove stale Pinecone documents.

## Groq and Gemini
- Groq primary: model from `GROQ_MODEL` (the sample resume was parsed with `openai/gpt-oss-120b`). Gemini fallback: model from `GEMINI_MODEL` (human sets a current model id).
- Use LangChain.js chat model wrappers with JSON output, validated by zod.
- Respect free-tier rate limits: batch jobs per LLM call, low concurrency, exponential backoff on 429.

## Pasted docs
### JSearch
sample json response (JSearch /search via RapidAPI; fields verified against the official docs)->
{
    "job_id": "RDE3MVcwSlVGUGJCYnVoR0FBQUFBQT09OkVzc0JDb3dCUVVSRVlsZGxXV0oyUnpKUU1GOXRWbUpaT0d4dldqTnZVVWt0U1dGVFlURkhjMVJXYnpCMFJGb3pXa05SU3kxdlpXRTJNRFpSVkRWeFpERlpTbEUyWWpjeFYyMVRNRmRzTUV0cmIyUlJiRGhEV1RSbVZuSnpjRlZyTkZWc1RYVTRkRU4yWjJkbkxYYzVTMHhJTFZnMk0ycEZMV3BqUjJJeFpHWkVNa3RHZGtWMFdGQjRiemhQWDFNM2FXTVNGblJCVERCaGNsTlhTVkJYT0RGelVWQnhVQzA1VTFFYUlrRklUakJGTjBoblVHMU1Zbkk1ZEVoV1NGOTVUa2QzVTBKblpteFVNM0ZNY0djOjc3ODNjMmI5",
    "job_title": "Sales and Marketing Director",
    "employer_name": "Lucknow Motherland Developers LLP",
    "employer_logo": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_2v5VAuFCztoY0ZXSTw7TqwOM_DNPWt0u-UJ4&s=0",
    "employer_website": null,
    "job_publisher": "Apna Jobs",
    "job_employment_type": "Full-time",
    "job_employment_types": [
      "FULLTIME"
    ],
    "job_apply_link": "https://apna.co/job/lucknow/sales-and-marketing-director-804240343",
    "job_apply_is_direct": false,
    "apply_options": [
      {
        "apply_link": "https://apna.co/job/lucknow/sales-and-marketing-director-804240343",
        "is_direct": false,
        "publisher": "Apna Jobs"
      }
    ],
    "job_description": "Sales and Marketing Director job opportunity.",
    "job_is_remote": false,
    "job_posted_at": "11 hours ago",
    "job_posted_at_timestamp": 1794333600,
    "job_posted_at_datetime_utc": "2026-11-10T18:00:00.000Z",
    "job_location": "Lucknow, Uttar Pradesh, India",
    "job_city": "Lucknow",
    "job_state": "Uttar Pradesh",
    "job_country": "IN",
    "job_latitude": 26.8466937,
    "job_longitude": 80.94616599999999,
    "job_benefits": null,
    "job_benefits_strings": null,
    "job_google_link": "https://www.google.com/search?q=jobs&gl=india&hl=en&udm=8#vhid=vt%3D20/docid%3DD171W0JUFPbBbuhGAAAAAA%3D%3D&vssid=jobs-detail-viewer",
    "job_salary": null,
    "job_salary_string": null,
    "job_min_salary": null,
    "job_max_salary": null,
    "job_salary_period": null,
    "job_highlights": {},
    "job_onet_soc": null,
    "job_onet_job_zone": null,
    "employer_reviews": null,
    "job_uid": "D171W0JUFPbBbuhGAAAAAA=="
}
### SerpAPI (Google Jobs)
json response->
{
    "title": "Full Stack Engineer",
    "company_name": "Bharti HR",
    "location": "Lucknow, Uttar Pradesh",
    "via": "Bharti HR",
    "share_link": "https://www.google.co.in/search?ibp=htl;jobs&q=IT+Full+Stack+Engineer+jobs+in+Lucknow&htidocid=YujkEE_ycWZNZN43AAAAAA%3D%3D&hl=en-IN&shem=epsd1,esd2e,rimspwouoe,sdpie&shndl=37&shmd=H4sIAAAAAAAA_xXLPQrCQBBAYWw9gtWAnYSsCDbaCf4UFqJYh8k67K5Zd8LOBFN6BMEbehJj84oP3vg9Ghe7Lka4KNoGtsmFRJTh-_rAnWsQwmw9cII9s4s0WXvVVlbGiMTSiaIGW1p-GE5Uc2-GSf6pxGOmNqJStVjO-7JNbjbdDKgBDmcICY6dbRI_C7iqYoZTxhuJ_wFCP59dkwAAAA&shmds=v1_Ac3VAozqje9tO04hDZ4oXSSkP-yF7cusAclHITJ8f1tgR9lW7w&source=sh/x/job/li/m1/1#fpstate=tldetail&htivrt=jobs&htiq=IT+Full+Stack+Engineer+jobs+in+Lucknow&htidocid=YujkEE_ycWZNZN43AAAAAA%3D%3D",
    "thumbnail": "https://serpapi.com/searches/6aff12c17d1a1375d94df936/images/1DBaLyjMhbwJigJq6Hm3mFAQMckMEg7VSA4AKr2eUDc.jpg",
    "extensions": [
      "₹14L–₹20L a year",
      "Full–time"
    ],
    "detected_extensions": {
      "salary": "₹14L–₹20L a year",
      "schedule_type": "Full–time"
    },
    "source_link": "https://bhartihr.com/job-details/fulltime-full-stack-engineer-net-core-reactangular-sql-lucknow-1",
    "job_title": "Full Stack Engineer",
    "description": "Elite Digital Technologies is seeking an experienced Full Stack Engineer for a full-time on-site role in Lucknow. The candidate will be responsible for developing and maintaining both front-end and back-end components of web applications, collaborating closely with the product and design teams to deliver scalable and efficient solutions.\n\nKey ResponsibilitiesDesign, develop, and maintain front-end and back-end web applications.Build and consume REST APIs (GET, PUT, POST), ensuring seamless data integration.Create APIs that can be consumed by other developers and systems.Work on database design, schema creation, stored procedures, query optimization, and SQL script writing.Ensure application scalability, performance, and security.Collaborate with cross-functional teams for technical solutions and deployments.Engage in advanced technology areas such as Generative AI, Conversational AI, Azure, Cosmos DB, and Microsoft Bot Framework.Required Skills & ExperienceStrong experience in .NET, C#, .NET Core Web APIs (or any server-side platform).Proficiency with jQuery, Bootstrap, and modern JavaScript frameworks (React / Angular).Solid understanding of SQL Server or equivalent relational databases.Ability to design normalized databases and write optimized queries.Strong knowledge of consuming and integrating REST APIs.Good problem-solving and analytical skills.Exposure to cloud platforms (Azure preferred) and willingness to work on next-gen AI-driven projects.Good to HaveHands-on experience with Cosmos DB, Microsoft Bot Framework, and AI-related projects.Knowledge of modern DevOps practices and CI/CD pipelines.Ability to work in fast-paced and innovative environments.Why Join Us?Work with a forward-thinking digital team.Opportunity to upskill in AI, Azure, and modern cloud technologies.Competitive salary and growth-driven career path.How to ApplyEmail your updated CV to info@bhartihr.com or call/WhatsApp 9984703333, 8188998866, 8188998899.\n\nOffice: Sahara Shopping Centre, First Floor, Office No. 293 & 294, Near Lekhraj Market Metro Station, Gate No. 3, Lucknow, Uttar Pradesh\n\nBharti HR never charges candidates any fee for a job.Helpful career resources\n\nNational Career Service (NCS) – Government of India job & career portalMinistry of Labour & Employment – labour laws and worker rightsILO – Skills and EmployabilityIndeed Career Advice – job search and interview tipsBrowse more openings at Bharti HR",
    "apply_options": [
      {
        "title": "Bharti HR",
        "link": "https://bhartihr.com/job-details/fulltime-full-stack-engineer-net-core-reactangular-sql-lucknow-1?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      },
      {
        "title": "Jooble",
        "link": "https://in.jooble.org/jdp/6902398239535560706?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      },
      {
        "title": "Cutshort",
        "link": "https://cutshort.io/job/Full-Stack-Engineer-Lucknow-Kanpur-SIPL-gjZfTL4a?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      },
      {
        "title": "Foundit",
        "link": "https://www.foundit.in/job/full-stack-engineer-fresher-national-institute-of-language-lucknow-56786433?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      },
      {
        "title": "MyInternships.in",
        "link": "https://myinternships.in/internships/betterplace-python-full-stack-developer-intern-lucknow-b8c400?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      },
      {
        "title": "Getmereferred.com",
        "link": "https://getmereferred.com/job-listing/full-stack-engineer-uptimeai-inc-lucknow-2-to-5-years-experience-f44ed974-f296-43c9-aabe-ee13c7d96420?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      },
      {
        "title": "GRPL India",
        "link": "https://grplindia.com/job/full-stack-engineer-job-lucknow/?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      },
      {
        "title": "CareerScan",
        "link": "https://careerscan.in/jobs/full-stack-engineer-mue8uoth-19527-d3mm?utm_campaign=google_jobs_apply&utm_source=google_jobs_apply&utm_medium=organic"
      }
    ],
    "job_id": "eyJqb2JfdGl0bGUiOiJGdWxsIFN0YWNrIEVuZ2luZWVyIiwiY29tcGFueV9uYW1lIjoiQmhhcnRpIEhSIiwiaHRpZG9jaWQiOiJZdWprRUVfeWNXWk5aTjQzQUFBQUFBPT0iLCJ1dWxlIjoidytDQUlRSUNJYlRIVmphMjV2ZHl4VmRIUmhjaUJRY21Ga1pYTm9MRWx1WkdsaCIsImdsIjoiaW4iLCJobCI6ImVuIiwiZmMiOiJFc3dCQ293QlFVUkVZbGRsWVhaWVZrNXNVVUpKUkRGMlVVVjBXV1JGTm1KdVdHZGliMWxuTFd3d1dXNWtjM0pMTTFReFdYTlNUa2cwTFhkWlVYSmtURlo0T0ZaclFuaEhjMkpFYUVFNVZtUm1lazFaWWxkMVVuTkxaMk5GUVVsVE5YQkVTM0V0ZFRGbVVtZDVWMFF6UWtoTlYzZ3lNWGxTVEd4NVJqQkhVak5hVVdjMlZHZFNVbVpGTm1aeVRqTnZhbFVTRjNkb1RGOWhkR0pDUlhSbGFqVk9iMUF5TkdGb2MwRlZHaUpCU0U0d1JUZEZTRkJqYzJvM1NteEVUakkwTWpRNGVrRkxUemwyYkZKWFVUSm4iLCJmY3YiOiIzIiwiZmNfaWQiOiJZdWprRUVfeWNXWk5aTjQzQUFBQUFBPT0ifQ=="
}
### TheirStack
json response (TheirStack /v1/jobs/search)->
{
    "id": 944112763,
    "job_title": "Operations And Sales Executive",
    "url": "https://www.naukri.com/job-listings-141126007732",
    "date_posted": "2026-11-14",
    "has_blurred_data": false,
    "company": "Avancer Labs",
    "final_url": null,
    "source_url": "https://www.naukri.com/job-listings-141126007732",
    "location": "Lucknow",
    "short_location": "Lucknow",
    "long_location": "Lucknow",
    "state_code": "UP",
    "latitude": 26.839279174804688,
    "longitude": 80.92312622070312,
    "postal_code": null,
    "remote": false,
    "hybrid": false,
    "salary_string": "1.56-1.68 Lacs",
    "min_annual_salary": 156000,
    "min_annual_salary_usd": 1658.97802734375,
    "max_annual_salary": 168000,
    "max_annual_salary_usd": 1786.5916748046875,
    "avg_annual_salary_usd": 1722.78,
    "salary_currency": "INR",
    "salary_period": "year",
    "min_salary": 156000,
    "max_salary": 168000,
    "countries": [],
    "country": "India",
    "country_codes": [
      "IN"
    ],
    "country_code": "IN",
    "cities": [],
    "continents": [],
    "seniority": "mid_level",
    "discovered_at": "2026-11-14T04:31:11.224000Z",
    "closed_at": null,
    "company_domain": null,
    "hiring_team": [],
    "reposted": false,
    "date_reposted": null,
    "employment_statuses": [
      "full_time"
    ],
    "easy_apply": null,
    "technology_slugs": [
      "whatsapp"
    ],
    "keyword_slugs": [
      "maintenance-repair-and-operations-mro",
      "whatsapp",
      "reporting-and-disclosure",
      "adaptive-project-management-and-reporting",
      "fashion-designers-collections",
      "credit-and-collections",
      "environment-health-and-safety-hsse",
      "health-insurance"
    ],
    "description": "Key Responsibilities:\n\n- Monitor field staff across 6 HQs.\n- Track daily WhatsApp reporting.\n- Maintain stockist-wise sales and collection data.\n- Track outstanding payments.\n- Prepare and update Excel MIS reports.\n\n  \n  \n\n**Perks and benefits**\n\nHealth insurance, Annual bonus",
    "company_object": {
      "id": "ihA1MkkUA9yUogsACtUuSYws18HywSlGkavyKAetTQsOL0i5hDdkuBVImWlnj+K+",
      "name": "Avancer Labs",
      "domain": null,
      "industry": null,
      "country": null,
      "country_code": null,
      "employee_count": null,
      "logo": "https://media.theirstack.com/company/logo/23/125755984.png",
      "num_jobs": 2,
      "num_technologies": 0,
      "num_keywords": 0,
      "num_buying_intent_topics": 0,
      "possible_domains": [],
      "url": null,
      "industry_id": null,
      "linkedin_url": null,
      "num_jobs_last_30_days": 0,
      "num_jobs_found": null,
      "yc_batch": null,
      "apollo_id": null,
      "linkedin_id": null,
      "url_source": null,
      "is_recruiting_agency": false,
      "founded_year": null,
      "annual_revenue_usd": null,
      "annual_revenue_usd_readable": null,
      "total_funding_usd": null,
      "last_funding_round_date": null,
      "last_funding_round_amount_readable": null,
      "employee_count_range": null,
      "long_description": "",
      "seo_description": null,
      "city": null,
      "postal_code": null,
      "company_keywords": [],
      "company_tags": [],
      "alexa_ranking": null,
      "publicly_traded_symbol": null,
      "publicly_traded_exchange": null,
      "investors": [],
      "funding_stage": null,
      "has_blurred_data": false,
      "keyword_slugs": [],
      "technology_slugs": [],
      "technology_names": []
    },
    "locations": [
      {
        "id": 1264733,
        "name": "Lucknow",
        "type": "city",
        "feature_code": "PPLA",
        "country_code": "IN",
        "admin1_name": "Uttar Pradesh",
        "admin1_code": "UP",
        "admin2_name": "Lucknow District",
        "admin2_code": "157",
        "continent": "AS",
        "latitude": 26.83928,
        "longitude": 80.92313,
        "city": "Lucknow",
        "address": null,
        "postal_code": null,
        "state": "Uttar Pradesh",
        "state_code": "UP",
        "display_name": "Lucknow, Uttar Pradesh, India",
        "country_name": "India"
      }
    ],
    "normalized_title": "",
    "manager_roles": [],
    "matching_phrases": [],
    "matching_words": [],
    "matching_phrase_segments": null
}
### Pinecone SDK snippets used
(paste here)
