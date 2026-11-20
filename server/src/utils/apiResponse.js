/**
 * Response envelope helpers — keep every API response in the same shape.
 * See docs/API_SPEC.md for the envelope format.
 */

/** 200 / 201 success response */
export function sendSuccess(res, data, statusCode = 200) {
  return res.status(statusCode).json({ success: true, data });
}

/** Error response — callers should prefer throwing AppError and letting
 * the centralized error handler format the response. Use this only when
 * you need to send an error response without passing through next(err). */
export function sendError(res, statusCode, code, message, details) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return res.status(statusCode).json({ success: false, error });
}
