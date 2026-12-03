import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, errorForField } from '../auth/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { APP_NAME } from '../config.js';
import Button from '../components/Button.jsx';
import TextField from '../components/TextField.jsx';

export default function LoginPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { refreshAuth } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [validationError, setValidationError] = useState(null);
  const [busy, setBusy] = useState(false);

  function update(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setValidationError(null);
    try {
      await api(`/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      const data = await refreshAuth();
      navigate(data?.hasResume ? '/jobs' : '/onboarding', { replace: true });
    } catch (submitError) {
      setError(submitError.message);
      setValidationError(submitError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="brand auth-brand" to="/">{APP_NAME}</Link>
        <p className="eyebrow">LUCKNOW TECH JOBS</p>
        <h1 id="auth-title">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted-copy">
          {isRegister ? 'Get matched with tech roles that fit your skills.' : 'Sign in to find your next opportunity.'}
        </p>
        <Button
          variant="secondary"
          type="button"
          className="google-button"
          onClick={() => window.location.assign('/api/auth/google')}
        >
          <span className="google-mark" aria-hidden="true">G</span>
          Continue with Google
        </Button>
        <div className="auth-divider"><span>or</span></div>
        <form className="form-stack" onSubmit={submit} noValidate>
          {isRegister && (
            <TextField
              id="name"
              label="Full name"
              autoComplete="name"
              value={form.name}
              error={errorForField(validationError, 'name')}
              onChange={event => update('name', event.target.value)}
              required
            />
          )}
          <TextField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={form.email}
            error={errorForField(validationError, 'email')}
            onChange={event => update('email', event.target.value)}
            required
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            value={form.password}
            error={errorForField(validationError, 'password')}
            onChange={event => update('password', event.target.value)}
            required
          />
          {error && !validationError?.details?.length && <p className="inline-error" role="alert">{error}</p>}
          <Button type="submit" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </Button>
        </form>
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : `New to ${APP_NAME}?`}{' '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </section>
    </main>
  );
}
