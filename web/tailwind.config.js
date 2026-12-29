/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        serif: ['"Source Serif 4"', 'Georgia', 'Cambria', 'serif'],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        civic: {
          navy: '#1E3A5F',
          'navy-dark': '#152A45',
          'navy-light': '#2B4E7D',
          slate: '#0F172A',
          bg: '#F8FAFC',
          border: '#E2E8F0',
        },
      },
    },
  },
  plugins: [],
};
