import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const COOKIE_NAME = 'token';

/** Sign a JWT for the given user id and set it as an httpOnly cookie. */
export function signAndSetCookie(res, userId) {
  const token = jwt.sign({ sub: userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  });

  return token;
}

/** Clear the auth cookie. */
export function clearCookie(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax' });
}

/**
 * Express middleware — verifies the JWT in the httpOnly cookie.
 * Attaches { id } to req.user on success.
 * Throws 401 if the token is missing or invalid.
 */
export function requireAuth(req, _res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required'));

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = { id: payload.sub };
    next();
  } catch {
    next(new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired session'));
  }
}
