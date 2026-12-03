import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateParams, validateQuery } from '../middleware/validate.js';
import { getJob, getMatches, jobParamsSchema, matchQuerySchema } from '../controllers/jobs.js';

const router = Router();

router.use(requireAuth);
router.get('/matches', validateQuery(matchQuerySchema), getMatches);
router.get('/:id', validateParams(jobParamsSchema), getJob);

export default router;
