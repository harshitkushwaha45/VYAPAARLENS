/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          navy: '#0B132B',
          slate: '#0F172A',
          blue: '#1D4ED8',
          emerald: '#059669',
          amber: '#D97706',
        },
      },
    },
  },
  plugins: [],
};
