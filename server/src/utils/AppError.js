/**
 * AppError — a structured error that controllers can throw.
 * The centralized errorHandler middleware formats it into the API envelope.
 *
 * Usage:
 *   throw new AppError(409, 'CONFLICT', 'Email already registered');
 *   throw new AppError(404, 'NOT_FOUND', 'User not found');
 */
export class AppError extends Error {
  /**
   * @param {number} statusCode  HTTP status code
   * @param {string} code        Machine-readable error code (e.g. 'NOT_FOUND')
   * @param {string} message     Human-readable message sent to the client
   */
  constructor(statusCode, code, message) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}
