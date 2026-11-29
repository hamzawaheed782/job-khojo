import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { User } from '../models/User.js';
import { env } from './env.js';

// ----- Local (email + password) strategy -----

passport.use(
  new LocalStrategy({ usernameField: 'email' }, async (email, password, done) => {
    try {
      const user = await User.findOne({ email: email.toLowerCase().trim() });
      if (!user) return done(null, false, { message: 'Invalid email or password' });

      const valid = await user.verifyPassword(password);
      if (!valid) return done(null, false, { message: 'Invalid email or password' });

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);

// ----- Google OAuth strategy -----

passport.use(
  new GoogleStrategy(
    {
      clientID: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      callbackURL: env.GOOGLE_CALLBACK_URL,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase();
        if (!email) return done(new Error('No email returned from Google'));

        // Look up by googleId first (returning Google user)
        let user = await User.findOne({ googleId: profile.id });
        if (user) return done(null, user);

        // Look up by email (may be an existing password account)
        user = await User.findOne({ email });

        if (user) {
          // Safe merge rule (D-007): link Google ID and remove the password hash
          // so a pre-registered account cannot be shared with the real owner.
          user.googleId = profile.id;
          user.passwordHash = null;
          if (!user.name && profile.displayName) user.name = profile.displayName;
          await user.save();
          return done(null, user);
        }

        // New user via Google
        user = await User.create({
          email,
          name: profile.displayName || '',
          googleId: profile.id,
          passwordHash: null,
        });
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }
  )
);

// Passport serialisation is not used (we use JWT, not sessions),
// but passport still requires these stubs when the middleware is initialised.
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

export default passport;
