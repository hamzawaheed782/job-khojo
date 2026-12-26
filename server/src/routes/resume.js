import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { resumeParseLimiter } from '../middleware/rateLimiter.js';
import { resumeUpload, parsePdf, saveResume, getResume } from '../controllers/resume.js';

const router = Router();

router.use((req, res, next) => {
  if (req.method === 'PUT') console.log('[resume:save] request reached route');
  next();
});

// All resume routes require authentication
router.use(requireAuth);

router.use((req, res, next) => {
  if (req.method === 'PUT') console.log('[resume:save] authentication passed');
  next();
});

/**
 * POST /api/resume/parse
 * Rate-limited (5/hr). Accepts a PDF, returns a parsed draft (not saved).
 * multer handles the file upload before parsePdf runs.
 */
router.post(
  '/parse',
  resumeParseLimiter,
  (req, res, next) => {
    resumeUpload(req, res, err => {
      if (err) return next(err);
      next();
    });
  },
  parsePdf
);

/** PUT /api/resume — save / update resume */
router.put(
  '/',
  (req, res, next) => {
    console.log('[resume:save] PUT handler reached');
    next();
  },
  saveResume
);

/** GET /api/resume — get current resume */
router.get('/', getResume);

export default router;
