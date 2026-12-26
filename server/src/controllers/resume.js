/**
 * controllers/resume.js
 * Handles resume parsing, saving and retrieval.
 *
 * Routes:
 *   POST /api/resume/parse  — PDF → LLM extraction → return draft (NOT saved)
 *   PUT  /api/resume        — validate + save/update resume, trigger matching async
 *   GET  /api/resume        — return current user's resume
 */

import { z } from 'zod';
import multer from 'multer';
import { Resume } from '../models/Resume.js';
import { User } from '../models/User.js';
import { parseResumePdf } from '../services/resumeParser.js';
import { buildResumeQuery } from '../services/resumeQuery.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { queueMatching } from '../services/matching.js';

// ---------------------------------------------------------------------------
// Multer — memory storage, PDF only, 5 MB max
// ---------------------------------------------------------------------------

const FIVE_MB = 5 * 1024 * 1024;

export const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: FIVE_MB },
  fileFilter(_req, file, cb) {
    if (file.mimetype !== 'application/pdf') {
      return cb(new AppError(415, 'INVALID_FILE_TYPE', 'Only PDF files are accepted'));
    }
    cb(null, true);
  },
}).single('resume');

// ---------------------------------------------------------------------------
// Zod schema for PUT /api/resume body validation
// ---------------------------------------------------------------------------

export const resumeSaveSchema = z.object({
  source: z.enum(['upload', 'manual']),
  originalFileName: z.string().optional().default(''),
  fileSize: z.number().optional().default(0),
  pageCount: z.number().optional().default(0),
  aiProvider: z.string().optional().default(''),
  aiModel: z.string().optional().default(''),
  parsedData: z.object({
    personalInfo: z.object({
      fullName: z.string().min(1, 'Full name is required'),
      title: z.string().optional().default(''),
      email: z.string().email('Valid email required'),
      phone: z.string().min(1, 'Phone is required'),
      location: z.string().optional().default(''),
      linkedin: z.string().optional().default(''),
      github: z.string().optional().default(''),
      leetcode: z.string().optional().default(''),
      codeforces: z.string().optional().default(''),
      website: z.string().optional().default(''),
    }),
    professionalSummary: z.string().optional().default(''),
    skills: z.object({
      technical: z.array(z.string()).optional().default([]),
      toolsAndTechnologies: z.array(z.string()).optional().default([]),
      softSkills: z.array(z.string()).optional().default([]),
      languages: z.array(z.string()).optional().default([]),
    }),
    experience: z
      .array(
        z.object({
          company: z.string().optional().default(''),
          role: z.string().optional().default(''),
          startDate: z.string().optional().default(''),
          endDate: z.string().optional().default(''),
          description: z.string().optional().default(''),
        })
      )
      .optional()
      .default([]),
    education: z
      .array(
        z.object({
          institution: z.string().optional().default(''),
          degree: z.string().optional().default(''),
          fieldOfStudy: z.string().optional().default(''),
          startDate: z.string().optional().default(''),
          endDate: z.string().optional().default(''),
          gradeOrGpa: z.string().optional().default(''),
        })
      )
      .min(1, 'At least one education entry is required'),
    projects: z
      .array(
        z.object({
          name: z.string().optional().default(''),
          description: z.string().optional().default(''),
          technologies: z.array(z.string()).optional().default([]),
          link: z.string().optional().default(''),
        })
      )
      .optional()
      .default([]),
    certifications: z
      .array(
        z.object({
          name: z.string().optional().default(''),
          issuer: z.string().optional().default(''),
          date: z.string().optional().default(''),
          link: z.string().optional().default(''),
        })
      )
      .optional()
      .default([]),
  }),
}).superRefine((val, ctx) => {
  // At least one skill (technical or toolsAndTechnologies)
  const skills = val.parsedData?.skills ?? {};
  const hasSkill =
    (skills.technical?.length ?? 0) + (skills.toolsAndTechnologies?.length ?? 0) > 0;
  if (!hasSkill) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'At least one technical skill or tool is required',
      path: ['parsedData', 'skills'],
    });
  }
});

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

/**
 * POST /api/resume/parse
 * Accepts a PDF upload, extracts text, runs LLM extraction, returns a draft.
 * The result is NOT saved — the client reviews and then calls PUT /api/resume.
 */
export async function parsePdf(req, res, next) {
  try {
    console.log('[resume:parse] controller started');
    if (!req.file) {
      throw new AppError(400, 'NO_FILE', 'No PDF file uploaded');
    }

    // Validate PDF magic bytes (%PDF)
    const magic = req.file.buffer.slice(0, 4).toString('ascii');
    if (magic !== '%PDF') {
      throw new AppError(415, 'INVALID_FILE_TYPE', 'File does not appear to be a valid PDF');
    }

    console.log('[resume:parse] PDF upload validated', { byteCount: req.file.size });
    let result;
    try {
      console.log('[resume:parse] text extraction and parsing started');
      result = await parseResumePdf(req.file.buffer);
      console.log('[resume:parse] text extraction and parsing completed', {
        provider: result.provider,
        pageCount: result.pageCount,
      });
    } catch (err) {
      console.log('[resume:parse] parsing failed', {
        errorName: err?.name,
        errorCode: err?.code ?? null,
      });
      if (err.code === 'PARSE_FAILED') {
        return sendError(res, 422, 'PARSE_FAILED', 'Could not extract data from the PDF. Please try again or enter manually.');
      }
      throw err;
    }

    console.log('[resume:parse] parsed draft response ready');
    return sendSuccess(res, {
      parsedData: result.parsedData,
      rawTextSnippet: result.rawTextSnippet,
      aiProvider: result.provider,
      pageCount: result.pageCount,
      fileSize: req.file.size,
      originalFileName: req.file.originalname,
    });
  } catch (err) {
    console.log('[resume:parse] controller failed', {
      errorName: err?.name,
      errorCode: err?.code ?? null,
    });
    next(err);
  }
}

/**
 * PUT /api/resume
 * Validates mandatory fields and saves (upserts) the resume.
 * Sets user.onboardingStatus = 'complete' and user.matchStatus = 'pending'.
 */
export async function saveResume(req, res, next) {
  try {
    console.log('[resume:save] controller started');
    // Validate body with Zod
    console.log('[resume:save] payload validation started');
    const result = resumeSaveSchema.safeParse(req.body);
    if (!result.success) {
      console.log('[resume:save] payload validation failed', {
        issueCount: result.error.errors.length,
      });
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: result.error.errors.map(e => ({
            path: e.path.join('.'),
            message: e.message,
          })),
        },
      });
    }

    const data = result.data;
    const userId = req.user.id;
    console.log('[resume:save] payload validation passed', { source: data.source });

    // Build resumeQuery from parsedData
    console.log('[resume:save] resume search query build started');
    const resumeQuery = buildResumeQuery(data.parsedData, data.parsedData.personalInfo?.title);
    console.log('[resume:save] resume search query built', { characterCount: resumeQuery.length });

    console.log('[resume:save] MongoDB resume upsert started');
    const resumeDoc = await Resume.findOneAndUpdate(
      { userId },
      {
        userId,
        source: data.source,
        originalFileName: data.originalFileName,
        fileSize: data.fileSize,
        pageCount: data.pageCount,
        aiProvider: data.aiProvider,
        aiModel: data.aiModel,
        parsedData: data.parsedData,
        resumeQuery,
      },
      { upsert: true, new: true, runValidators: true }
    );
    console.log('[resume:save] MongoDB resume upsert completed', { saved: Boolean(resumeDoc) });

    // Update user status
    console.log('[resume:save] user onboarding status update started');
    await User.findByIdAndUpdate(userId, {
      onboardingStatus: 'complete',
      matchStatus: 'pending',
    });
    console.log('[resume:save] user onboarding status update completed');

    console.log('[resume:save] matching requested');
    void queueMatching(userId);

    console.log('[resume:save] saved response ready');
    return sendSuccess(res, { resume: resumeDoc });
  } catch (err) {
    console.log('[resume:save] controller failed', {
      errorName: err?.name,
      errorCode: err?.code ?? null,
    });
    next(err);
  }
}

/**
 * GET /api/resume
 * Returns the authenticated user's current resume, or 404 if none exists.
 */
export async function getResume(req, res, next) {
  try {
    const resume = await Resume.findOne({ userId: req.user.id }).lean();
    if (!resume) {
      throw new AppError(404, 'RESUME_NOT_FOUND', 'No resume found');
    }
    return sendSuccess(res, { resume });
  } catch (err) {
    next(err);
  }
}


