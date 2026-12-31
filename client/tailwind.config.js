/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        slate: { 50: '#FBF8F2', 100: '#F5EEE2', 200: '#E8DCC4', 300: '#DBCCB3', 400: '#8D7D69', 500: '#6F6355', 600: '#5B5146', 700: '#494135' },
        maisonan: {
          navy: '#14213D',
          'navy-light': '#1E2F54',
          gold: '#B8860B',
          'gold-soft': '#F5EDD6',
          canvas: '#FAF6F0',
          line: '#E8DCC4',
          champagne: '#E6C27A',
          charcoal: '#1E293B',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
