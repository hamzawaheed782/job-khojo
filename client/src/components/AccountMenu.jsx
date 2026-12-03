import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../auth/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Button from './Button.jsx';

export default function AccountMenu() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const initial = user?.name?.trim()?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || '?';

  async function downloadData() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/account/export', { credentials: 'include' });
      if (!response.ok) throw new Error('Your data could not be downloaded. Please try again.');
      const file = await response.blob();
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'jobkhojo-data.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setOpen(false);
    } catch (downloadError) {
      setError(downloadError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    setBusy(true);
    setError('');
    try {
      await api('/account', { method: 'DELETE', body: JSON.stringify({ confirm: true }) });
      setUser(null);
      navigate('/login', { replace: true });
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await api('/auth/logout', { method: 'POST', body: JSON.stringify({}) });
      setUser(null);
      navigate('/login', { replace: true });
    } catch (logoutError) {
      setError(logoutError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-menu">
      <button
        className="avatar-button"
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => { setOpen(value => !value); setError(''); }}
      >
        {initial}
      </button>
      {open && (
        <div className="account-dropdown">
          <div className="account-identity">
            <strong>{user?.name || 'Your account'}</strong>
            <span>{user?.email}</span>
          </div>
          <Link to="/resume/edit" onClick={() => setOpen(false)}>Edit resume</Link>
          <button type="button" onClick={downloadData} disabled={busy}>Download my data</button>
          <button type="button" className="danger-link" onClick={() => setConfirming(true)}>Delete account</button>
          <button type="button" onClick={logout} disabled={busy}>Log out</button>
          {error && <p className="inline-error" role="alert">{error}</p>}
        </div>
      )}
      {confirming && (
        <div className="modal-backdrop" role="presentation">
          <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <h2 id="delete-title">Delete your account?</h2>
            <p>This permanently removes your resume, matches, and applied-job list.</p>
            {error && <p className="inline-error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <Button variant="secondary" type="button" disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button>
              <Button type="button" className="button-danger" disabled={busy} onClick={deleteAccount}>
                {busy ? 'Deleting…' : 'Delete account'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
