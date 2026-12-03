import { Router } from 'express';
import { z } from 'zod';
import { getApplications, markApplied, unmarkApplied } from '../controllers/applications.js';
import { requireAuth } from '../middleware/auth.js';
import { validateParams } from '../middleware/validate.js';

const router = Router();
const applicationParamsSchema = z.object({
  jobId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid job ID'),
});

router.use(requireAuth);
router.get('/', getApplications);
router.put('/:jobId', validateParams(applicationParamsSchema), markApplied);
router.delete('/:jobId', validateParams(applicationParamsSchema), unmarkApplied);

export default router;
