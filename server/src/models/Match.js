import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    similarityScore: { type: Number, default: 0 },
    matchPercent: { type: Number, required: true, min: 0, max: 100 },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    reason: { type: String, default: '' },
    llmProvider: { type: String, default: '' },
    computedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

matchSchema.index({ userId: 1, jobId: 1 }, { unique: true });

export const Match = mongoose.model('matches', matchSchema);
