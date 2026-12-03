import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { Match } from '../models/Match.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function markApplied(req, res, next) {
  try {
    const { jobId } = req.params;
    const match = await Match.exists({ userId: req.user.id, jobId });
    const job = await Job.exists({ _id: jobId, expiresAt: { $gt: new Date() } });
    if (!match || !job) throw new AppError(404, 'JOB_NOT_FOUND', 'Matched job not found');

    let application;
    try {
      application = await Application.findOneAndUpdate(
        { userId: req.user.id, jobId },
        { $setOnInsert: { userId: req.user.id, jobId, appliedAt: new Date() } },
        { upsert: true, new: true, runValidators: true }
      ).lean();
    } catch (error) {
      if (error.code !== 11000) throw error;
      application = await Application.findOne({ userId: req.user.id, jobId }).lean();
      if (!application) throw error;
    }
    return sendSuccess(res, { application });
  } catch (error) {
    return next(error);
  }
}

export async function unmarkApplied(req, res, next) {
  try {
    await Application.deleteOne({ userId: req.user.id, jobId: req.params.jobId });
    return sendSuccess(res, { applied: false });
  } catch (error) {
    return next(error);
  }
}

export async function getApplications(req, res, next) {
  try {
    const applications = await Application.find({ userId: req.user.id })
      .sort({ appliedAt: -1 })
      .populate({ path: 'jobId', select: 'title company location expiresAt' })
      .lean();
    const liveApplications = applications
      .filter(application => application.jobId && application.jobId.expiresAt > new Date())
      .map(application => ({
        jobId: application.jobId._id.toString(),
        title: application.jobId.title,
        company: application.jobId.company,
        location: application.jobId.location,
        appliedAt: application.appliedAt,
      }));
    return sendSuccess(res, { applications: liveApplications });
  } catch (error) {
    return next(error);
  }
}
