/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Design system tokens — see docs/DESIGN_SYSTEM.md
        primary: '#086582',
        secondary: '#A8C9D5',
        'bg-alt': '#F4F9FC',
        muted: '#858585',
        border: '#E1E6EA',
        error: '#B42318',
        success: '#067647',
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
