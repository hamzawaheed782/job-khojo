import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';

describe('App', () => {
  it('renders the app name', () => {
    render(<App />);
    expect(screen.getByText('JobKhoj')).toBeInTheDocument();
  });

  it('renders the tagline', () => {
    render(<App />);
    expect(
      screen.getByText('Lucknow tech jobs, matched to your resume.')
    ).toBeInTheDocument();
  });
});
