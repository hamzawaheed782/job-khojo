import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../auth/api.js';
import Button from '../components/Button.jsx';
import JobRow from '../components/JobRow.jsx';
import MatchRing from '../components/MatchRing.jsx';

const filters = [
  { value: 'all', label: 'All' },
  { value: 'applied', label: 'Applied' },
  { value: 'remaining', label: 'Remaining' },
];

function isSafeApplyUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function JobDetail({ job, loading, error, onRetry, onToggleApplied, busy, onBack }) {
  if (loading) {
    return (
      <section className="job-detail detail-loading" aria-label="Loading job details">
        <Button variant="text" type="button" className="mobile-back" onClick={onBack}>← Back to jobs</Button>
        <div /><div /><div />
      </section>
    );
  }
  if (error) {
    return (
      <section className="job-detail detail-message">
        <Button variant="text" type="button" className="mobile-back" onClick={onBack}>← Back to jobs</Button>
        <p className="inline-error" role="alert">{error}</p>
        <Button variant="secondary" type="button" onClick={onRetry}>Try again</Button>
      </section>
    );
  }
  if (!job) {
    return (
      <section className="job-detail detail-message">
        <div className="detail-placeholder-icon" aria-hidden="true">⌕</div>
        <h2>Select a job to see details</h2>
        <p>Explore your matches and open a role to learn more.</p>
      </section>
    );
  }

  const applyUrl = isSafeApplyUrl(job.applyLink) ? job.applyLink : '';
  return (
    <motion.section
      className="job-detail"
      key={job.jobId}
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.24 }}
    >
      <Button variant="text" type="button" className="mobile-back" onClick={onBack}>← Back to jobs</Button>
      <div className="detail-heading">
        <div>
          <p className="eyebrow">{job.company}</p>
          <h1>{job.title}</h1>
          <p className="muted-copy">{[job.location, job.employmentType].filter(Boolean).join(' · ')}</p>
        </div>
        <MatchRing value={job.matchPercent} size={72} />
      </div>
      <div className="detail-actions">
        {applyUrl
          ? <a className="button button-primary" href={applyUrl} target="_blank" rel="noopener noreferrer">Apply for this job ↗</a>
          : <span className="muted-copy">Apply link unavailable</span>}
        <label className="applied-toggle">
          <input
            type="checkbox"
            checked={job.applied}
            disabled={busy}
            onChange={() => onToggleApplied(job)}
          />
          <span>Mark as applied</span>
        </label>
      </div>
      {job.reason && <p className="match-reason">{job.reason}</p>}
      <div className="skills-columns">
        <section>
          <h2>Matched skills</h2>
          <div className="skill-list">
            {job.matchedSkills?.length
              ? job.matchedSkills.map(skill => <span className="skill-chip skill-match" key={skill}>{skill}</span>)
              : <p className="muted-copy">No matched skills listed.</p>}
          </div>
        </section>
        <section>
          <h2>Skills to grow</h2>
          <div className="skill-list">
            {job.missingSkills?.length
              ? job.missingSkills.map(skill => <span className="skill-chip skill-missing" key={skill}>{skill}</span>)
              : <p className="muted-copy">No missing skills listed.</p>}
          </div>
        </section>
      </div>
      <section className="description-section">
        <h2>About this role</h2>
        <p className="job-description">{job.aiDescription || 'A role description is not available yet.'}</p>
      </section>
      {job.postedAt && Number.isFinite(new Date(job.postedAt).getTime()) && (
        <p className="posted-date">Posted {new Date(job.postedAt).toLocaleDateString()}</p>
      )}
    </motion.section>
  );
}

export default function JobsPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [filter, setFilter] = useState('all');
  const [matches, setMatches] = useState([]);
  const [matchStatus, setMatchStatus] = useState('pending');
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [job, setJob] = useState(null);
  const [jobLoading, setJobLoading] = useState(Boolean(jobId));
  const [jobError, setJobError] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshMatches = useCallback(async () => {
    console.log('[jobs-page] refreshing matches', { filter });
    const data = await api(`/jobs/matches?filter=${filter}`);
    console.log('[jobs-page] refreshed matches received', {
      status: data.status,
      count: data.matches?.length ?? 0,
      filter,
    });
    setMatches(data.matches);
    setMatchStatus(data.status);
    return data;
  }, [filter]);

  useEffect(() => {
    let active = true;
    let timer;
    setListLoading(true);
    setListError('');

    async function load() {
      try {
        console.log('[jobs-page] requesting matches', { filter });
        const data = await api(`/jobs/matches?filter=${filter}`);
        if (!active) return;
        console.log('[jobs-page] matches response received', {
          status: data.status,
          count: data.matches?.length ?? 0,
          filter,
        });
        setMatches(data.matches);
        setMatchStatus(data.status);
        setListLoading(false);
        if (data.status === 'pending') timer = setTimeout(load, 1500);
      } catch (error) {
        if (!active) return;
        console.log('[jobs-page] matches request failed', { errorName: error?.name, filter });
        setListError(error.message);
        setListLoading(false);
      }
    }

    load();
    return () => { active = false; clearTimeout(timer); };
  }, [filter, reloadKey]);

  useEffect(() => {
    if (listLoading) {
      console.log('[jobs-page] match list loading', { filter });
      return;
    }
    if (listError) {
      console.log('[jobs-page] match list not rendered because request failed', { filter });
      return;
    }
    console.log('[jobs-page] match list rendered', {
      status: matchStatus,
      filter,
      visibleCount: matches.length,
    });
  }, [filter, listError, listLoading, matchStatus, matches.length]);

  const loadJob = useCallback(async () => {
    if (!jobId) {
      setJob(null);
      setJobLoading(false);
      setJobError('');
      return;
    }
    setJobLoading(true);
    setJobError('');
    try {
      const data = await api(`/jobs/${jobId}`);
      setJob(data.job);
    } catch (error) {
      setJobError(error.message);
    } finally {
      setJobLoading(false);
    }
  }, [jobId]);

  useEffect(() => { loadJob(); }, [loadJob]);

  async function toggleApplied(selectedJob) {
    setBusy(true);
    setJobError('');
    try {
      await api(`/applications/${selectedJob.jobId}`, {
        method: selectedJob.applied ? 'DELETE' : 'PUT',
        ...(selectedJob.applied ? {} : { body: JSON.stringify({}) }),
      });
      await Promise.all([refreshMatches(), loadJob()]);
    } catch (error) {
      setJobError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function chooseFilter(value) {
    setFilter(value);
    navigate('/jobs', { replace: true });
  }

  function retryMatches() {
    setListError('');
    setReloadKey(key => key + 1);
  }

  return (
    <main className={`jobs-page ${jobId ? 'has-detail' : ''}`}>
      <div className="jobs-header">
        <div>
          <p className="eyebrow">YOUR DAILY MATCHES</p>
          <h1>Jobs for you</h1>
        </div>
        <Link className="edit-resume-link" to="/resume/edit">Update resume</Link>
      </div>
      <div className="jobs-content">
        <aside className="jobs-list-panel" aria-label="Matched jobs">
          <div className="filter-tabs" role="tablist" aria-label="Filter jobs">
            {filters.map(item => (
              <button
                type="button"
                role="tab"
                aria-selected={filter === item.value}
                className={filter === item.value ? 'is-active' : ''}
                key={item.value}
                onClick={() => chooseFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {listError && (
            <div className="list-state">
              <p className="inline-error" role="alert">{listError}</p>
              <Button variant="secondary" type="button" onClick={retryMatches}>Retry</Button>
            </div>
          )}
          {listLoading && !listError && <div className="job-skeletons" role="status" aria-label="Loading matches"><div /><div /><div /></div>}
          {!listLoading && !listError && matchStatus === 'pending' && matches.length === 0 && (
            <div className="list-state finding-state" role="status">
              <span className="loading-dot" />
              <h2>Finding your matches</h2>
              <p>We’re comparing your skills with today’s roles.</p>
            </div>
          )}
          {!listLoading && !listError && matchStatus === 'failed' && matches.length === 0 && (
            <div className="list-state" role="status">
              <h2>We couldn’t refresh your matches</h2>
              <p>Your resume is safe. Update it to request another match run.</p>
              <Link className="button button-secondary" to="/resume/edit">Edit resume</Link>
            </div>
          )}
          {!listLoading && !listError && matchStatus !== 'pending' && matches.length === 0 && (
            <div className="list-state">
              <div className="detail-placeholder-icon" aria-hidden="true">⌕</div>
              <h2>{filter === 'applied' ? 'No applied jobs yet' : filter === 'remaining' ? 'You’re all caught up' : 'No matches yet'}</h2>
              <p>{filter === 'all' ? 'New Lucknow tech roles will appear here when they match your resume.' : 'Try another filter or check back after new jobs arrive.'}</p>
            </div>
          )}
          {!listLoading && matches.length > 0 && (
            <div className="job-list">
              <AnimatePresence initial={false}>
                {matches.map((match, index) => (
                  <motion.div
                    key={match.jobId}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: reduceMotion ? 0 : index * 0.03 }}
                  >
                    <JobRow
                      job={match}
                      selected={jobId === match.jobId}
                      onClick={() => navigate(`/jobs/${match.jobId}`)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </aside>
        <JobDetail
          job={job}
          loading={jobLoading}
          error={jobError}
          onRetry={loadJob}
          onToggleApplied={toggleApplied}
          busy={busy}
          onBack={() => navigate('/jobs')}
        />
      </div>
    </main>
  );
}
