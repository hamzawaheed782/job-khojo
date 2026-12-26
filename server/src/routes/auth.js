import { Router } from 'express';
import passport from '../config/passport.js';
import { validateBody } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { requireAuth } from '../middleware/auth.js';
import {
  register,
  login,
  logout,
  getMe,
  googleCallback,
  registerSchema,
  loginSchema,
} from '../controllers/auth.js';

const router = Router();

// All auth routes share the tight rate limiter (10 req / 15 min / IP)
router.use(authLimiter);

/** POST /api/auth/register */
router.post('/register', validateBody(registerSchema), register);

/** POST /api/auth/login */
router.post(
  '/login',
  (req, res, next) => {
    console.log('[auth:login] route reached');
    next();
  },
  validateBody(loginSchema),
  (req, res, next) => {
    console.log('[auth:login] request validation passed');
    next();
  },
  login
);

/** POST /api/auth/logout */
router.post('/logout', logout);

/** GET /api/auth/me */
router.get('/me', requireAuth, getMe);

/** GET /api/auth/google  — redirects to Google */
router.get(
  '/google',
  (req, res, next) => {
    console.log('[auth:google] OAuth start requested');
    next();
  },
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);

/** GET /api/auth/google/callback — Google redirects back here */
router.get(
  '/google/callback',
  (req, res, next) => {
    console.log('[auth:google] callback received');
    next();
  },
  passport.authenticate('google', { failureRedirect: `${process.env.CLIENT_URL}/login?error=oauth`, session: false }),
  (req, res, next) => {
    console.log('[auth:google] provider authentication passed');
    next();
  },
  googleCallback
);

export default router;
