/**
 * resumeQuery.js
 * Builds a plain-text query string from a parsed resume for Pinecone semantic search.
 * - Format: "Title: ... | Skills: ... | Summary: ... | Experience: ... | Projects: ... | Education: ..."
 * - Strips emails, phone numbers, and links (no PII in the index).
 * - Capped at RESUME_QUERY_MAX_CHARS characters.
 */

import { RESUME_QUERY_MAX_CHARS } from '../config/constants.js';

/** Remove email addresses, phone numbers, and URLs from a string. */
function stripPii(text) {
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '') // emails
    .replace(/\+?\d[\d\s\-().]{7,}\d/g, '') // phone-like numbers
    .replace(/https?:\/\/\S+/g, '') // URLs
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Build a compact, PII-free query string from a parsed resume.
 * @param {object} parsedData - The parsedData object from the Resume model.
 * @param {string} [title] - Candidate's job title / headline.
 * @returns {string} Query string capped at RESUME_QUERY_MAX_CHARS chars.
 */
export function buildResumeQuery(parsedData, title = '') {
  const parts = [];

  // Title / headline
  const titleText = stripPii(title || parsedData?.personalInfo?.title || '');
  if (titleText) parts.push(`Title: ${titleText}`);

  // Skills — merge all skill categories
  const skills = parsedData?.skills ?? {};
  const allSkills = [
    ...(skills.technical ?? []),
    ...(skills.toolsAndTechnologies ?? []),
  ]
    .map(s => s.trim())
    .filter(Boolean);
  if (allSkills.length) parts.push(`Skills: ${allSkills.join(', ')}`);

  // Professional summary
  const summary = stripPii(parsedData?.professionalSummary ?? '');
  if (summary) parts.push(`Summary: ${summary.slice(0, 300)}`);

  // Experience — company + role + brief description
  const expParts = (parsedData?.experience ?? [])
    .map(e => {
      const role = [e.role, e.company].filter(Boolean).join(' at ');
      const desc = stripPii(e.description ?? '').slice(0, 150);
      return [role, desc].filter(Boolean).join(': ');
    })
    .filter(Boolean);
  if (expParts.length) parts.push(`Experience: ${expParts.join(' | ')}`);

  // Projects — name + technologies
  const projParts = (parsedData?.projects ?? [])
    .map(p => {
      const techs = (p.technologies ?? []).join(', ');
      return [p.name, techs].filter(Boolean).join(' using ');
    })
    .filter(Boolean);
  if (projParts.length) parts.push(`Projects: ${projParts.join(' | ')}`);

  // Education — degree + institution
  const eduParts = (parsedData?.education ?? [])
    .map(e => [e.degree, e.fieldOfStudy, e.institution].filter(Boolean).join(' in '))
    .filter(Boolean);
  if (eduParts.length) parts.push(`Education: ${eduParts.join(' | ')}`);

  const query = parts.join(' | ');
  return query.slice(0, RESUME_QUERY_MAX_CHARS);
}
