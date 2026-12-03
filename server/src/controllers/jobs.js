import { z } from 'zod';
import { listUserMatches, getUserJob } from '../services/matching.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';

export const matchQuerySchema = z.object({
  filter: z.enum(['all', 'applied', 'remaining']).default('all'),
});

export const jobParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid job ID'),
});

export async function getMatches(req, res, next) {
  try {
    const result = await listUserMatches(req.user.id, req.query.filter);
    if (!result) throw new AppError(404, 'NOT_FOUND', 'User not found');
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function getJob(req, res, next) {
  try {
    const job = await getUserJob(req.user.id, req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Job not found' },
      });
    }
    return sendSuccess(res, { job });
  } catch (error) {
    return next(error);
  }
}
