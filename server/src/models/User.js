import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    /** bcrypt hash; null for Google-only accounts */
    passwordHash: {
      type: String,
      default: null,
    },
    /** Google OAuth subject ID; null for password-only accounts */
    googleId: {
      type: String,
      default: null,
      sparse: true, // allows multiple null values in unique index (if ever added)
    },
    /** 'new' until a valid resume is saved */
    onboardingStatus: {
      type: String,
      enum: ['new', 'complete'],
      default: 'new',
    },
    /** Matching pipeline status */
    matchStatus: {
      type: String,
      enum: ['none', 'pending', 'ready', 'failed'],
      default: 'none',
    },
    lastMatchedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// ----- Indexes -----
// Note: the unique:true on the email field already creates an index.
// No need for an extra schema.index() call.

// ----- Instance helpers -----

/**
 * Returns true when the provided plain-text password matches the stored hash.
 * Always returns false for Google-only accounts.
 */
userSchema.methods.verifyPassword = async function (plaintext) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(plaintext, this.passwordHash);
};

// ----- Static helpers -----

/** Hash a plain-text password with bcrypt (cost 12). */
userSchema.statics.hashPassword = function (plaintext) {
  return bcrypt.hash(plaintext, BCRYPT_ROUNDS);
};

export const User = mongoose.model('users', userSchema);
