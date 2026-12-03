import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';

function response(status, data) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

function renderApp(path = '/login') {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <App />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    response(401, { success: false, error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } })
  ));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('renders the login page and the JobKhojo brand', async () => {
    renderApp();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getAllByText('JobKhojo').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('offers email registration', async () => {
    renderApp('/register');
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });

    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
  });

  it('offers resume upload and manual onboarding for an authenticated new user', async () => {
    fetch.mockResolvedValueOnce(response(200, {
      success: true,
      data: {
        user: { id: 'user-id', name: 'New User', email: 'new@example.com' },
        hasResume: false,
        onboardingStatus: 'new',
        matchStatus: 'none',
      },
    }));
    renderApp('/onboarding');

    expect(await screen.findByRole('heading', { name: 'How would you like to add your resume?' })).toBeInTheDocument();
    expect(screen.getByText('Your resume text is processed by an AI service to extract details. The PDF is not stored.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enter details' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Review your resume details' })).toBeInTheDocument());
  });

  it('shows a matched job and marks it applied from its detail view', async () => {
    const jobId = '507f1f77bcf86cd799439011';
    const match = {
      jobId,
      title: 'Frontend Developer',
      company: 'Example Co',
      location: 'Lucknow',
      matchPercent: 87,
      applied: false,
    };
    const job = {
      ...match,
      employmentType: 'Full-time',
      applyLink: 'https://example.com/apply',
      aiDescription: 'Build accessible web interfaces.',
      matchedSkills: ['React'],
      missingSkills: ['GraphQL'],
      reason: 'Strong frontend skills match this role.',
      postedAt: '2026-12-01T00:00:00.000Z',
    };
    fetch.mockImplementation(async (url, options = {}) => {
      if (url === '/api/auth/me') {
        return response(200, {
          success: true,
          data: {
            user: { id: 'user-id', name: 'Existing User', email: 'user@example.com' },
            hasResume: true,
            onboardingStatus: 'complete',
            matchStatus: 'ready',
          },
        });
      }
      if (url.startsWith('/api/jobs/matches')) {
        return response(200, { success: true, data: { status: 'ready', matches: [{ ...match }] } });
      }
      if (url === `/api/jobs/${jobId}`) {
        return response(200, { success: true, data: { job: { ...job } } });
      }
      if (url === `/api/applications/${jobId}` && options.method === 'PUT') {
        match.applied = true;
        job.applied = true;
        return response(200, { success: true, data: { application: { jobId } } });
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderApp('/jobs');
    fireEvent.click(await screen.findByRole('button', { name: /Frontend Developer/ }));

    expect(await screen.findByRole('heading', { name: 'Frontend Developer' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Apply for this job/ })).toHaveAttribute('target', '_blank');
    const appliedCheckbox = screen.getByRole('checkbox', { name: 'Mark as applied' });
    fireEvent.click(appliedCheckbox);

    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      `/api/applications/${jobId}`,
      expect.objectContaining({ method: 'PUT', credentials: 'include' })
    ));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mark as applied' })).toBeChecked());
  });
});
