import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../auth/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Button from '../components/Button.jsx';
import ChipInput from '../components/ChipInput.jsx';
import TextField from '../components/TextField.jsx';

function blankResume(email = '') {
  return {
    personalInfo: {
      fullName: '', title: '', email, phone: '', location: '',
      linkedin: '', github: '', leetcode: '', codeforces: '', website: '',
    },
    professionalSummary: '',
    skills: { technical: [], toolsAndTechnologies: [], softSkills: [], languages: [] },
    experience: [],
    education: [{ institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', gradeOrGpa: '' }],
    projects: [],
    certifications: [],
  };
}

function normalizeResume(parsedData, email) {
  const empty = blankResume(email);
  if (!parsedData) return empty;
  return {
    ...empty,
    ...parsedData,
    personalInfo: { ...empty.personalInfo, ...parsedData.personalInfo },
    skills: { ...empty.skills, ...parsedData.skills },
    education: parsedData.education?.length ? parsedData.education : empty.education,
    experience: parsedData.experience || [],
    projects: parsedData.projects || [],
    certifications: parsedData.certifications || [],
  };
}

export default function ResumeReviewPage() {
  const { state = {} } = useLocation();
  const navigate = useNavigate();
  const { user, refreshAuth } = useAuth();
  const [parsedData, setParsedData] = useState(() => normalizeResume(state.parsedData, user?.email));
  const [expandedSections, setExpandedSections] = useState(() => ({
    experience: Boolean(state.parsedData?.experience?.length),
    projects: Boolean(state.parsedData?.projects?.length),
    certifications: Boolean(state.parsedData?.certifications?.length),
  }));
  const [source] = useState(state.source || 'manual');
  const [metadata] = useState(state.metadata || {});
  const [step, setStep] = useState('review');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function updatePersonal(key, value) {
    setParsedData(current => ({
      ...current,
      personalInfo: { ...current.personalInfo, [key]: value },
    }));
  }

  function updateList(section, index, key, value) {
    setParsedData(current => ({
      ...current,
      [section]: current[section].map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      ),
    }));
  }

  function addListItem(section, item) {
    setParsedData(current => ({ ...current, [section]: [...current[section], item] }));
    if (section in expandedSections) {
      setExpandedSections(current => ({ ...current, [section]: true }));
    }
  }

  function removeListItem(section, index) {
    setParsedData(current => ({
      ...current,
      [section]: current[section].filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function continueToLinks(event) {
    event.preventDefault();
    const hasSkills = parsedData.skills.technical.length || parsedData.skills.toolsAndTechnologies.length;
    if (!hasSkills) {
      setError('Add at least one technical skill or tool to continue.');
      document.getElementById('technical-skills')?.focus();
      return;
    }
    if (!parsedData.education.length) {
      setError('Add at least one education entry to continue.');
      return;
    }
    setError('');
    setStep('links');
  }

  async function saveResume(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/resume', {
        method: 'PUT',
        body: JSON.stringify({
          source,
          originalFileName: metadata.originalFileName || '',
          fileSize: metadata.fileSize || 0,
          pageCount: metadata.pageCount || 0,
          aiProvider: metadata.aiProvider || '',
          aiModel: metadata.aiModel || '',
          parsedData,
        }),
      });
      await refreshAuth();
      navigate('/jobs', { replace: true });
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  if (step === 'links') {
    return (
      <main className="resume-page page-enter">
        <p className="eyebrow">STEP 2 OF 2</p>
        <h1>Add your profile links</h1>
        <p className="muted-copy">These links are optional. Add any you want employers to see.</p>
        <form className="resume-form" onSubmit={saveResume}>
          <section className="form-section">
            <h2>Links</h2>
            <div className="form-grid">
              {[
                ['github', 'GitHub'], ['linkedin', 'LinkedIn'], ['leetcode', 'LeetCode'],
                ['codeforces', 'Codeforces'], ['website', 'Personal website'],
              ].map(([key, label]) => (
                <TextField
                  key={key}
                  id={`link-${key}`}
                  label={label}
                  type="url"
                  placeholder="https://"
                  value={parsedData.personalInfo[key]}
                  onChange={event => updatePersonal(key, event.target.value)}
                />
              ))}
            </div>
          </section>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <div className="form-actions">
            <Button variant="secondary" type="button" disabled={busy} onClick={() => setStep('review')}>Back</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and find matches'}</Button>
          </div>
        </form>
      </main>
    );
  }

  return (
    <main className="resume-page page-enter">
      <p className="eyebrow">STEP 1 OF 2</p>
      <h1>Review your resume details</h1>
      <p className="muted-copy">Check the extracted information and fill in anything missing. Required fields are marked.</p>
      {state.parseFailed && (
        <div className="notice notice-error" role="status">
          We couldn’t extract details from that PDF. You can complete this form manually.
        </div>
      )}
      <form className="resume-form" onSubmit={continueToLinks}>
        <section className="form-section">
          <h2>Personal information</h2>
          <div className="form-grid">
            <TextField id="full-name" label="Full name *" value={parsedData.personalInfo.fullName} onChange={e => updatePersonal('fullName', e.target.value)} required />
            <TextField id="email" label="Email *" type="email" value={parsedData.personalInfo.email} onChange={e => updatePersonal('email', e.target.value)} required />
            <TextField id="phone" label="Phone *" type="tel" value={parsedData.personalInfo.phone} onChange={e => updatePersonal('phone', e.target.value)} required />
            <TextField id="title" label="Professional title" value={parsedData.personalInfo.title} onChange={e => updatePersonal('title', e.target.value)} />
            <TextField id="location" label="Location" value={parsedData.personalInfo.location} onChange={e => updatePersonal('location', e.target.value)} />
          </div>
        </section>

        <section className="form-section">
          <h2>Professional summary</h2>
          <label className="field" htmlFor="summary">
            <span>Summary</span>
            <textarea id="summary" rows="4" value={parsedData.professionalSummary} onChange={e => setParsedData(current => ({ ...current, professionalSummary: e.target.value }))} />
          </label>
        </section>

        <section className="form-section">
          <h2>Skills</h2>
          <div className="form-grid">
            <ChipInput id="technical-skills" label="Technical skills *" values={parsedData.skills.technical} onChange={values => setParsedData(current => ({ ...current, skills: { ...current.skills, technical: values } }))} />
            <ChipInput id="tools-skills" label="Tools and technologies" values={parsedData.skills.toolsAndTechnologies} onChange={values => setParsedData(current => ({ ...current, skills: { ...current.skills, toolsAndTechnologies: values } }))} />
            <ChipInput id="soft-skills" label="Soft skills" values={parsedData.skills.softSkills} onChange={values => setParsedData(current => ({ ...current, skills: { ...current.skills, softSkills: values } }))} />
            <ChipInput id="language-skills" label="Languages" values={parsedData.skills.languages} onChange={values => setParsedData(current => ({ ...current, skills: { ...current.skills, languages: values } }))} />
          </div>
        </section>

        <section className="form-section">
          <div className="section-heading">
            <h2>Education *</h2>
            <Button variant="text" type="button" onClick={() => addListItem('education', { institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', gradeOrGpa: '' })}>+ Add education</Button>
          </div>
          {parsedData.education.map((entry, index) => (
            <div className="entry-card" key={`education-${index}`}>
              {parsedData.education.length > 1 && <button className="remove-entry" type="button" onClick={() => removeListItem('education', index)}>Remove</button>}
              <div className="form-grid">
                {[
                  ['institution', 'Institution'], ['degree', 'Degree'], ['fieldOfStudy', 'Field of study'],
                  ['startDate', 'Start date'], ['endDate', 'End date'], ['gradeOrGpa', 'Grade or GPA'],
                ].map(([key, label]) => (
                  <TextField key={key} id={`education-${index}-${key}`} label={`${label}${key === 'institution' && index === 0 ? ' *' : ''}`} value={entry[key] || ''} onChange={e => updateList('education', index, key, e.target.value)} required={key === 'institution' && index === 0} />
                ))}
              </div>
            </div>
          ))}
        </section>

        <details
          className="form-section optional-section"
          open={expandedSections.experience}
          onToggle={event => {
            const open = event.currentTarget.open;
            setExpandedSections(current => ({ ...current, experience: open }));
          }}
        >
          <summary><h2>Experience</h2></summary>
          <div className="section-heading optional-controls">
            <Button variant="text" type="button" onClick={() => addListItem('experience', { company: '', role: '', startDate: '', endDate: '', description: '' })}>+ Add experience</Button>
          </div>
          {parsedData.experience.map((entry, index) => (
            <div className="entry-card" key={`experience-${index}`}>
              <button className="remove-entry" type="button" onClick={() => removeListItem('experience', index)}>Remove</button>
              <div className="form-grid">
                {[
                  ['role', 'Role'], ['company', 'Company'], ['startDate', 'Start date'], ['endDate', 'End date'],
                ].map(([key, label]) => <TextField key={key} id={`experience-${index}-${key}`} label={label} value={entry[key] || ''} onChange={e => updateList('experience', index, key, e.target.value)} />)}
                <label className="field field-wide" htmlFor={`experience-${index}-description`}>
                  <span>Description</span>
                  <textarea id={`experience-${index}-description`} rows="3" value={entry.description || ''} onChange={e => updateList('experience', index, 'description', e.target.value)} />
                </label>
              </div>
            </div>
          ))}
        </details>

        <details
          className="form-section optional-section"
          open={expandedSections.projects}
          onToggle={event => {
            const open = event.currentTarget.open;
            setExpandedSections(current => ({ ...current, projects: open }));
          }}
        >
          <summary><h2>Projects</h2></summary>
          <div className="section-heading optional-controls">
            <Button variant="text" type="button" onClick={() => addListItem('projects', { name: '', description: '', technologies: [], link: '' })}>+ Add project</Button>
          </div>
          {parsedData.projects.map((entry, index) => (
            <div className="entry-card" key={`project-${index}`}>
              <button className="remove-entry" type="button" onClick={() => removeListItem('projects', index)}>Remove</button>
              <div className="form-grid">
                <TextField id={`project-${index}-name`} label="Project name" value={entry.name || ''} onChange={e => updateList('projects', index, 'name', e.target.value)} />
                <TextField id={`project-${index}-link`} label="Project link" type="url" value={entry.link || ''} onChange={e => updateList('projects', index, 'link', e.target.value)} />
                <ChipInput id={`project-${index}-tech`} label="Technologies" values={entry.technologies || []} onChange={values => updateList('projects', index, 'technologies', values)} />
                <label className="field field-wide" htmlFor={`project-${index}-description`}>
                  <span>Description</span>
                  <textarea id={`project-${index}-description`} rows="3" value={entry.description || ''} onChange={e => updateList('projects', index, 'description', e.target.value)} />
                </label>
              </div>
            </div>
          ))}
        </details>

        <details
          className="form-section optional-section"
          open={expandedSections.certifications}
          onToggle={event => {
            const open = event.currentTarget.open;
            setExpandedSections(current => ({ ...current, certifications: open }));
          }}
        >
          <summary><h2>Certifications</h2></summary>
          <div className="section-heading optional-controls">
            <Button variant="text" type="button" onClick={() => addListItem('certifications', { name: '', issuer: '', date: '', link: '' })}>+ Add certification</Button>
          </div>
          {parsedData.certifications.map((entry, index) => (
            <div className="entry-card" key={`certification-${index}`}>
              <button className="remove-entry" type="button" onClick={() => removeListItem('certifications', index)}>Remove</button>
              <div className="form-grid">
                {[
                  ['name', 'Name'], ['issuer', 'Issuer'], ['date', 'Date'], ['link', 'Link'],
                ].map(([key, label]) => <TextField key={key} id={`certification-${index}-${key}`} label={label} value={entry[key] || ''} onChange={e => updateList('certifications', index, key, e.target.value)} />)}
              </div>
            </div>
          ))}
        </details>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <div className="form-actions">
          <Button variant="secondary" type="button" onClick={() => navigate('/onboarding')}>Cancel</Button>
          <Button type="submit">Continue to links</Button>
        </div>
      </form>
    </main>
  );
}
