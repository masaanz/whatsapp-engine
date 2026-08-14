/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#25D366',
          dark: '#128C7E',
        },
        dark: {
          bg: '#0a0a0a',
          surface: '#171717',
          border: '#262626',
        }
      }
    },
  },
  plugins: [],
}
