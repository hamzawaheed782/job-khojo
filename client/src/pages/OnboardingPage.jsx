import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export default function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  function beginManual() {
    navigate('/onboarding/review', {
      state: {
        source: 'manual',
        parsedData: { personalInfo: { email: user?.email || '' } },
      },
    });
  }

  async function parseFile(file) {
    setError('');
    if (!file) return;
    if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Choose a PDF file to continue.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('Your PDF must be 5 MB or smaller.');
      return;
    }

    setBusy(true);
    try {
      const body = new FormData();
      body.append('resume', file);
      const response = await fetch('/api/resume/parse', {
        method: 'POST',
        credentials: 'include',
        body,
      });
      const payload = await response.json();
      if (!response.ok) {
        if (payload?.error?.code === 'PARSE_FAILED') {
          navigate('/onboarding/review', {
            state: { source: 'manual', parseFailed: true, parsedData: { personalInfo: { email: user?.email || '' } } },
          });
          return;
        }
        throw new Error(payload?.error?.message || 'We could not read this PDF. Please try again.');
      }
      navigate('/onboarding/review', {
        state: { source: 'upload', parsedData: payload.data.parsedData, metadata: payload.data },
      });
    } catch (parseError) {
      setError(parseError.message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <main className="onboarding-page page-enter">
      <p className="eyebrow">LET’S GET STARTED</p>
      <h1>How would you like to add your resume?</h1>
      <p className="muted-copy">Your profile helps us find the most relevant software roles in Lucknow.</p>
      <div className="onboarding-options">
        <section className="option-card">
          <div className="option-icon" aria-hidden="true">↑</div>
          <h2>Upload a resume</h2>
          <p>We’ll extract your details for you to review before anything is saved.</p>
          <button
            className={`upload-dropzone ${dragging ? 'is-dragging' : ''}`}
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={event => {
              event.preventDefault();
              setDragging(false);
              parseFile(event.dataTransfer.files[0]);
            }}
            disabled={busy}
          >
            <span>{busy ? 'Reading your resume…' : 'Drop your PDF here or browse'}</span>
            <small>PDF only · Up to 5 MB</small>
          </button>
          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            accept="application/pdf,.pdf"
            aria-label="Upload resume PDF"
            onChange={event => parseFile(event.target.files[0])}
          />
          <p className="privacy-note">Your resume text is processed by an AI service to extract details. The PDF is not stored.</p>
        </section>
        <section className="option-card manual-option">
          <div className="option-icon" aria-hidden="true">✎</div>
          <h2>Fill it in manually</h2>
          <p>Enter your skills and experience yourself. You can update everything later.</p>
          <Button variant="secondary" type="button" onClick={beginManual}>Enter details</Button>
        </section>
      </div>
      {error && <p className="inline-error onboarding-error" role="alert">{error}</p>}
    </main>
  );
}
