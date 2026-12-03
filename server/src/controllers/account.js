import { z } from 'zod';
import { Application } from '../models/Application.js';
import { Match } from '../models/Match.js';
import { Resume } from '../models/Resume.js';
import { User } from '../models/User.js';
import { clearCookie } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';

export const deleteAccountSchema = z.object({
  confirm: z.literal(true, { errorMap: () => ({ message: 'Confirmation is required' }) }),
});

export async function exportAccount(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select('-passwordHash -googleId -__v').lean();
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');

    const [resume, applications] = await Promise.all([
      Resume.findOne({ userId: req.user.id }).select('-__v').lean(),
      Application.find({ userId: req.user.id })
        .sort({ appliedAt: -1 })
        .populate({ path: 'jobId', select: 'title company' })
        .lean(),
    ]);

    const body = JSON.stringify(
      {
        user,
        resume,
        applications: applications.map(application => ({
          jobId: application.jobId?._id?.toString() ?? application.jobId?.toString(),
          appliedAt: application.appliedAt,
          job: application.jobId
            ? { title: application.jobId.title, company: application.jobId.company }
            : null,
        })),
      },
      null,
      2
    );
    res.set('Content-Type', 'application/json; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="jobkhojo-data.json"');
    return res.status(200).send(body);
  } catch (error) {
    return next(error);
  }
}

export async function deleteAccount(req, res, next) {
  try {
    const user = await User.exists({ _id: req.user.id });
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');

    await Resume.deleteMany({ userId: req.user.id });
    await Match.deleteMany({ userId: req.user.id });
    await Application.deleteMany({ userId: req.user.id });
    await User.deleteOne({ _id: req.user.id });
    clearCookie(res);
    return res.status(200).json({ success: true, data: { deleted: true } });
  } catch (error) {
    return next(error);
  }
}
