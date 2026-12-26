import mongoose from 'mongoose';
import { RESUME_QUERY_MAX_CHARS } from '../config/constants.js';

const { Schema } = mongoose;

// ---------------------------------------------------------------------------
// Sub-schemas
// ---------------------------------------------------------------------------

const personalInfoSchema = new Schema(
  {
    fullName: { type: String, default: '' },
    title: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    location: { type: String, default: '' },
    linkedin: { type: String, default: '' },
    github: { type: String, default: '' },
    leetcode: { type: String, default: '' },
    codeforces: { type: String, default: '' },
    website: { type: String, default: '' },
  },
  { _id: false }
);

const skillsSchema = new Schema(
  {
    technical: { type: [String], default: [] },
    toolsAndTechnologies: { type: [String], default: [] },
    softSkills: { type: [String], default: [] },
    languages: { type: [String], default: [] },
  },
  { _id: false }
);

const experienceSchema = new Schema(
  {
    company: { type: String, default: '' },
    role: { type: String, default: '' },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    description: { type: String, default: '' },
  },
  { _id: false }
);

const educationSchema = new Schema(
  {
    institution: { type: String, default: '' },
    degree: { type: String, default: '' },
    fieldOfStudy: { type: String, default: '' },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    gradeOrGpa: { type: String, default: '' },
  },
  { _id: false }
);

const projectSchema = new Schema(
  {
    name: { type: String, default: '' },
    description: { type: String, default: '' },
    technologies: { type: [String], default: [] },
    link: { type: String, default: '' },
  },
  { _id: false }
);

const certificationSchema = new Schema(
  {
    name: { type: String, default: '' },
    issuer: { type: String, default: '' },
    date: { type: String, default: '' },
    link: { type: String, default: '' },
  },
  { _id: false }
);

const parsedDataSchema = new Schema(
  {
    personalInfo: { type: personalInfoSchema, default: () => ({}) },
    professionalSummary: { type: String, default: '' },
    skills: { type: skillsSchema, default: () => ({}) },
    experience: { type: [experienceSchema], default: [] },
    education: { type: [educationSchema], default: [] },
    projects: { type: [projectSchema], default: [] },
    certifications: { type: [certificationSchema], default: [] },
  },
  { _id: false }
);

// ---------------------------------------------------------------------------
// Main schema
// ---------------------------------------------------------------------------

const resumeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    source: { type: String, enum: ['upload', 'manual'], required: true },

    // PDF metadata only — the actual file is never stored
    originalFileName: { type: String, default: '' },
    fileSize: { type: Number, default: 0 },
    pageCount: { type: Number, default: 0 },

    // Which LLM parsed it
    aiProvider: { type: String, default: '' },
    aiModel: { type: String, default: '' },

    parsedData: { type: parsedDataSchema, default: () => ({}) },

    // Plain-text query built from parsedData, capped at RESUME_QUERY_MAX_CHARS, sent to Pinecone
    resumeQuery: { type: String, default: '' },

    // First ~1000 chars of extracted text, for debugging only — never shown to users
    rawTextSnippet: { type: String, default: '' },
  },
  { timestamps: true }
);

// ---------------------------------------------------------------------------
// Pre-save normalization hook
// ---------------------------------------------------------------------------

resumeSchema.pre('save', function (next) {
  const pd = this.parsedData;

  // --- Trim strings in personalInfo ---
  if (pd?.personalInfo) {
    for (const key of Object.keys(pd.personalInfo.toObject ? pd.personalInfo.toObject() : pd.personalInfo)) {
      if (typeof pd.personalInfo[key] === 'string') {
        pd.personalInfo[key] = pd.personalInfo[key].trim();
      }
    }

    // Normalize phone to +91XXXXXXXXXX where possible
    const raw = pd.personalInfo.phone || '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 10) {
      pd.personalInfo.phone = `+91${digits}`;
    } else if (digits.length === 12 && digits.startsWith('91')) {
      pd.personalInfo.phone = `+${digits}`;
    } else if (digits.length > 0) {
      pd.personalInfo.phone = raw.trim(); // keep as-is if unrecognized format
    }
  }

  // --- Deduplicate skills case-insensitively across all skill lists ---
  if (pd?.skills) {
    const seen = new Set();
    for (const list of ['technical', 'toolsAndTechnologies', 'softSkills', 'languages']) {
      if (!Array.isArray(pd.skills[list])) continue;
      pd.skills[list] = pd.skills[list]
        .map(s => (typeof s === 'string' ? s.trim() : s))
        .filter(s => {
          if (!s) return false;
          const key = s.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
    }
  }

  // --- Cap resumeQuery ---
  if (this.resumeQuery && this.resumeQuery.length > RESUME_QUERY_MAX_CHARS) {
    this.resumeQuery = this.resumeQuery.slice(0, RESUME_QUERY_MAX_CHARS);
  }

  // --- Cap rawTextSnippet to 1000 chars ---
  if (this.rawTextSnippet && this.rawTextSnippet.length > 1000) {
    this.rawTextSnippet = this.rawTextSnippet.slice(0, 1000);
  }

  next();
});

export const Resume = mongoose.model('resume_collections', resumeSchema);
