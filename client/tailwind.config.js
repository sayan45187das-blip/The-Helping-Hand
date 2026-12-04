/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Stitch Warm Community & Student Platform Palette
        primary: '#0F766E',
        'primary-dark': '#005c55',
        'primary-light': '#14b8a6',
        'primary-fixed': '#9cf2e8',
        secondary: '#FF7A59',
        'secondary-hover': '#e86644',
        'secondary-fixed': '#ffdad2',
        tertiary: '#FFC857',
        'tertiary-fixed': '#ffdea4',
        cream: '#FFF9F2',
        surface: '#f8f9ff',
        'surface-low': '#eff4ff',
        'surface-card': '#ffffff',
        'on-surface': '#121c2a',
        'on-surface-variant': '#3e4947',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        warm: '0 4px 20px -2px rgba(66, 42, 21, 0.05), 0 2px 6px -1px rgba(66, 42, 21, 0.03)',
        'warm-lg': '0 12px 32px -4px rgba(66, 42, 21, 0.08), 0 4px 12px -2px rgba(66, 42, 21, 0.04)',
        coral: '0 6px 20px rgba(255, 122, 89, 0.35)',
      },
    },
  },
  plugins: [],
};
