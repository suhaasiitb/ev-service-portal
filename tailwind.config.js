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
          slate: '#0F172A',
          teal: '#0D9488',
          tealDark: '#0F766E',
          amber: '#F59E0B',
          canvas: '#F8FAFC',
        },
      },
    },
  },
  plugins: [],
}
