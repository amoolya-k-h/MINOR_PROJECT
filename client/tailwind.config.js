/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#0B0F0D',
          secondary: '#141A17',
          elevated: '#1B231F',
        },
        accent: {
          DEFAULT: '#A3E635',
          dark: '#65A30D',
        },
        txt: {
          primary: '#FFFFFF',
          secondary: '#A1A1AA',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
