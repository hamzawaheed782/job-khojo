import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

/**
 * Centralized Express error handler (must be registered last in app.js).
 * Maps known error types to the API response envelope.
 * Never leaks stack traces or PII to the client.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // --- Zod validation failure ---
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: err.errors.map(e => ({
          path: e.path.join('.'),
          message: e.message,
        })),
      },
    });
  }

  // --- Our own structured error ---
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
  }

  // --- Mongoose duplicate key ---
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: `${field} already exists` },
    });
  }

  // --- Mongoose cast error (bad ObjectId in URL param) ---
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_ID', message: 'Invalid resource ID' },
    });
  }

  // --- Multer file-size error ---
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      error: { code: 'FILE_TOO_LARGE', message: 'File exceeds the 5 MB limit' },
    });
  }

  // --- Unexpected error ---
  // Log without PII — do not log req.body, headers or user data.
  console.error(`[Unhandled Error] ${err.name}: ${err.message}`);
  if (env.NODE_ENV !== 'production') {
    console.error(err.stack);
  }

  const statusCode = err.statusCode || err.status || 500;
  return res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      // Generic message in production so internal details are never leaked
      message: env.NODE_ENV === 'production' ? 'Something went wrong' : err.message,
    },
  });
}
