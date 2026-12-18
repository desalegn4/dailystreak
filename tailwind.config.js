/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FFFDF7',
        lime: '#A3E635',
        orange: '#F97316',
        gold: '#FACC15',
        purple: '#8B5CF6',
        coral: '#FB7185',
        ink: '#202124',
        border: '#E7E3D7',
      },
      fontFamily: { sans: ['Nunito Sans', 'sans-serif'], display: ['Nunito Sans', 'sans-serif'] },
      boxShadow: { card: '0 12px 35px rgba(62, 49, 21, .055)', float: '0 22px 60px rgba(62, 49, 21, .12)' },
    },
  },
  plugins: [],
}
