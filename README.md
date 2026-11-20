# JobKhoj

Lucknow tech job aggregator with resume-based matching.

## Prerequisites
- **Node.js** 20 LTS or later
- **npm** 10 or later
- **MongoDB** (Atlas URI recommended, or a local instance)

## Setup

1. **Install dependencies** from the monorepo root:
   ```sh
   npm install
   ```

2. **Configure environment:**
   ```sh
   cp .env.example server/.env
   # Edit server/.env and fill in every required value.
   ```
   Required values to get started:
   | Key | Description |
   |---|---|
   | `MONGODB_URI` | MongoDB connection string |
   | `JWT_SECRET` | Random string ≥ 32 characters |
   | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | From Google Cloud Console |
   | `GOOGLE_CALLBACK_URL` | `http://localhost:5000/api/auth/google/callback` |
   | `GROQ_API_KEY` / `GROQ_MODEL` | From console.groq.com |
   | `GEMINI_API_KEY` / `GEMINI_MODEL` | From Google AI Studio |
   | `PINECONE_API_KEY` / `PINECONE_INDEX_HOST` | From Pinecone console |

   Job API keys (`JSEARCH_API_KEY`, `SERPAPI_API_KEY`, `THEIRSTACK_API_KEY`) are only
   needed when `ALLOW_LIVE_INGEST=true`. Leave them empty during development.

## Running

```sh
npm run dev        # starts both server (:5000) and client (:5173) concurrently
```

Or individually:
```sh
npm run dev --workspace=server   # server only  (Node --watch)
npm run dev --workspace=client   # client only  (Vite HMR)
```

## Testing

```sh
npm test                              # run all tests once
npm run test:watch --workspace=server # server tests in watch mode
```

## Linting

```sh
npm run lint          # lint both workspaces
```

## Build (client)

```sh
npm run build --workspace=client
```

---

**Build status:** See [`PROGRESS.md`](PROGRESS.md).  
**Agent workflow:** See [`CLAUDE.md`](CLAUDE.md).  
**Architecture:** See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
