/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Design system tokens — see docs/DESIGN_SYSTEM.md
        primary: 'var(--color-primary)',
        secondary: 'var(--color-secondary)',
        'bg-alt': 'var(--color-bg-alt)',
        muted: 'var(--color-text-muted)',
        border: 'var(--color-border)',
        error: 'var(--color-error)',
        success: 'var(--color-success)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '8px',
        lg: '12px',
      },
      maxWidth: {
        content: '1200px',
      },
    },
  },
  plugins: [],
};
