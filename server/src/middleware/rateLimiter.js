import rateLimit from 'express-rate-limit';

/** Shared handler that sends rate-limit errors in the API envelope format. */
function rateLimitHandler(code, message) {
  return (_req, res) => {
    res.status(429).json({
      success: false,
      error: { code, message },
    });
  };
}

/**
 * Auth routes — 10 requests per 15 minutes per IP.
 * Applied to /api/auth/* in Phase 2.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler('RATE_LIMITED', 'Too many auth attempts. Please wait 15 minutes.'),
});

/**
 * Resume parse — 5 requests per hour per authenticated user (or IP as fallback).
 * Applied to /api/resume/parse in Phase 3.
 */
export const resumeParseLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => (req.user && req.user.id) || req.ip,
  handler: rateLimitHandler(
    'RATE_LIMITED',
    'Resume parse limit reached (5/hour). Please wait before trying again.'
  ),
});

/**
 * Default — 100 requests per minute per IP.
 * Applied globally in app.js; more specific limiters override per-route.
 */
export const defaultLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler('RATE_LIMITED', 'Too many requests. Please slow down.'),
});
