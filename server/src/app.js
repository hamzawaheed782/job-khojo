import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';

const app = express();

// --- Security headers ---
app.use(helmet());

// --- CORS: only CLIENT_URL with credentials ---
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// --- Body parsing ---
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// --- Routes (more added in later phases) ---

/** Health check — no auth required. */
app.get('/api/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

// --- 404 handler (must be last) ---
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Route not found' },
  });
});

export default app;
