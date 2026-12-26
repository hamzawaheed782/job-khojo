import { z } from 'zod';
import { User } from '../models/User.js';
import { Resume } from '../models/Resume.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { signAndSetCookie, clearCookie } from '../middleware/auth.js';

// ----- Validation schemas -----

export const registerSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100).trim(),
  email: z.string().email('Invalid email').toLowerCase().trim(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email').toLowerCase().trim(),
  password: z.string().min(1, 'Password is required'),
});

// ----- Controllers -----

/** POST /api/auth/register */
export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    // Reject if a Google account with this email already exists (D-007)
    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.googleId && !existing.passwordHash) {
        return next(
          new AppError(409, 'GOOGLE_ACCOUNT_EXISTS', 'An account with this email exists. Use Google sign-in.')
        );
      }
      return next(new AppError(409, 'CONFLICT', 'Email already registered'));
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({ name, email, passwordHash });

    signAndSetCookie(res, user._id.toString());
    return sendSuccess(
      res,
      { user: { id: user._id, name: user.name, email: user.email, onboardingStatus: user.onboardingStatus } },
      201
    );
  } catch (err) {
    next(err);
  }
}

/** POST /api/auth/login */
export async function login(req, res, next) {
  try {
    console.log('[auth:login] controller started');
    const { email, password } = req.body;

    console.log('[auth:login] database user lookup started');
    const user = await User.findOne({ email });
    console.log('[auth:login] database user lookup completed');
    if (!user) {
      console.log('[auth:login] authentication rejected');
      // Generic message — do not reveal whether email exists
      return next(new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
    }

    // Google-only account: no password hash
    if (!user.passwordHash) {
      console.log('[auth:login] authentication rejected');
      return next(new AppError(401, 'GOOGLE_ACCOUNT_EXISTS', 'This account uses Google sign-in'));
    }

    console.log('[auth:login] password verification started');
    const valid = await user.verifyPassword(password);
    console.log('[auth:login] password verification completed', { valid });
    if (!valid) {
      console.log('[auth:login] authentication rejected');
      return next(new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
    }

    console.log('[auth:login] setting session cookie');
    signAndSetCookie(res, user._id.toString());
    console.log('[auth:login] login succeeded; sending response');
    return sendSuccess(res, {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        onboardingStatus: user.onboardingStatus,
        matchStatus: user.matchStatus,
      },
    });
  } catch (err) {
    console.log('[auth:login] controller failed', {
      errorName: err?.name,
      errorCode: err?.code ?? null,
    });
    next(err);
  }
}

/** POST /api/auth/logout */
export function logout(_req, res) {
  clearCookie(res);
  return sendSuccess(res, { message: 'Logged out' });
}

/** GET /api/auth/me — requires auth middleware */
export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select('-passwordHash -googleId');
    if (!user) return next(new AppError(404, 'NOT_FOUND', 'User not found'));

    const hasResume = Boolean(await Resume.exists({ userId: user._id }));
    return sendSuccess(res, {
      user: { id: user._id, name: user.name, email: user.email },
      hasResume,
      onboardingStatus: user.onboardingStatus,
      matchStatus: user.matchStatus,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/auth/google/callback — called by Passport after Google OAuth.
 * Signs a JWT cookie and redirects to the client.
 */
export function googleCallback(req, res) {
  console.log('[auth:google] setting session cookie');
  signAndSetCookie(res, req.user._id.toString());
  console.log('[auth:google] login succeeded; redirecting to client');
  res.redirect(process.env.CLIENT_URL || 'http://localhost:5173');
}
