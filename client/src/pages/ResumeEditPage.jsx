import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../auth/api.js';

export default function ResumeEditPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api('/resume')
      .then(data => {
        if (active) navigate('/onboarding/review', {
          replace: true,
          state: { source: data.resume.source || 'manual', parsedData: data.resume.parsedData },
        });
      })
      .catch(loadError => {
        if (active && loadError.status === 404) navigate('/onboarding', { replace: true });
        else if (active) setError(loadError.message);
      });
    return () => { active = false; };
  }, [navigate]);

  return <main className="narrow-page">{error ? <p className="inline-error" role="alert">{error}</p> : <p role="status">Loading your resume…</p>}</main>;
}
