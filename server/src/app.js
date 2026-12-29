import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import './config/passport.js'; // register Passport strategies as a side effect
import { errorHandler } from './middleware/errorHandler.js';
import { defaultLimiter } from './middleware/rateLimiter.js';
import authRouter from './routes/auth.js';
import resumeRouter from './routes/resume.js';
import ingestRouter from './routes/ingest.js';
import jobsRouter from './routes/jobs.js';
import applicationsRouter from './routes/applications.js';
import accountRouter from './routes/account.js';

const app = express();

app.set('trust proxy', 1);

// --- Security headers ---
app.use(helmet());

// --- CORS: only CLIENT_URL with credentials ---
// State-changing routes accept only JSON (and multipart for uploads) —
// this, combined with SameSite=Lax cookies, mitigates CSRF.
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// --- Body parsing ---
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// --- Cookie parsing (for JWT httpOnly cookie) ---
app.use(cookieParser());

// --- Global rate limit: 100 req/min per IP ---
// More specific limiters (authLimiter, resumeParseLimiter) are applied per-route.
app.use(defaultLimiter);

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/** Auth router (register, login, logout, me, Google OAuth) */
app.use('/api/auth', authRouter);

/** Resume router (parse, save, get) */
app.use('/api/resume', resumeRouter);

/** Matched jobs and job details */
app.use('/api/jobs', jobsRouter);

/** Applied job tracking */
app.use('/api/applications', applicationsRouter);

/** Account export and deletion */
app.use('/api/account', accountRouter);

/** Ingest trigger (internal key guarded) */
app.use('/api/ingest', ingestRouter);

/** Health check — no auth, no extra rate limit. */
app.get('/api/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

// --- 404 handler ---
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Route not found' },
  });
});

// --- Centralized error handler (must be last middleware) ---
app.use(errorHandler);

export default app;
