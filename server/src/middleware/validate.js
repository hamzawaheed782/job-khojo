import { ZodError } from 'zod';

/**
 * Middleware factory — validates req.body against a Zod schema.
 * On failure, passes the ZodError to the centralized errorHandler.
 * On success, replaces req.body with the parsed (coerced) data.
 *
 * Usage:
 *   router.post('/register', validateBody(registerSchema), registerController);
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(result.error);
    req.body = result.data; // coerced, stripped of unknown fields
    next();
  };
}

/**
 * Middleware factory — validates req.params against a Zod schema.
 */
export function validateParams(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) return next(result.error);
    req.params = result.data;
    next();
  };
}

/**
 * Middleware factory — validates req.query against a Zod schema.
 */
export function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) return next(result.error);
    req.query = result.data;
    next();
  };
}

// Re-export for callers that need to build schemas alongside validators
export { ZodError };
