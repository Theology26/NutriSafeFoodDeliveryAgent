/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      animation: {
        'blob-slow': 'blob-spin 25s infinite alternate',
        'blob-pulse': 'blob-pulse 10s infinite alternate',
      },
      keyframes: {
        'blob-spin': {
          '0%': { transform: 'translate(0px, 0px) scale(1) rotate(0deg)' },
          '33%': { transform: 'translate(50px, -50px) scale(1.1) rotate(120deg)' },
          '66%': { transform: 'translate(-30px, 40px) scale(0.9) rotate(240deg)' },
          '100%': { transform: 'translate(0px, 0px) scale(1) rotate(360deg)' },
        },
        'blob-pulse': {
          '0%': { transform: 'scale(1)', opacity: 0.3 },
          '50%': { transform: 'scale(1.2)', opacity: 0.5 },
          '100%': { transform: 'scale(1)', opacity: 0.3 },
        }
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
