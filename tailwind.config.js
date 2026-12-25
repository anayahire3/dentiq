/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        brand: {
          navy: '#102B60',
          teal: '#08B9C5',
          techblue: '#1686D9',
          offwhite: '#F4F8FC',
          border: '#E9F0F7',
          text: '#172B4D',
          slate: '#718096',
          darkslate: '#4A5568',
        },
        status: {
          success: { bg: '#E8F6EE', text: '#15803D' },
          warning: { bg: '#FDF3E3', text: '#B45309' },
          danger: { bg: '#FDECEC', text: '#B91C1C' },
          neutral: { bg: '#F3F4F6', text: '#374151' }
        }
      },
      boxShadow: {
        'card': '0 2px 8px -2px rgba(16, 43, 96, 0.08)',
      }
    },
  },
  plugins: [],
}