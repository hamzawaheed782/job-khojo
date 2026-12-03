import MatchRing from './MatchRing.jsx';

export default function JobRow({ job, selected, onClick }) {
  return (
    <button
      type="button"
      className={`job-row ${selected ? 'is-selected' : ''}`}
      onClick={onClick}
      aria-current={selected ? 'true' : undefined}
    >
      <span className="job-row-copy">
        <strong>{job.title}</strong>
        <span>{job.company} · {job.location || 'Lucknow'}</span>
        {job.applied && <span className="applied-badge">Applied</span>}
      </span>
      <MatchRing value={job.matchPercent} />
    </button>
  );
}
