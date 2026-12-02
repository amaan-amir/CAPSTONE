/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#1A365D',
        ink: '#172B3A',
        steel: '#647789',
        canvas: '#F2F4F3',
        coral: {
          DEFAULT: '#B45309',
          dark: '#92400E',
          soft: '#FFF2DE',
        },
        blue: {
          50: '#EEF3F8',
          100: '#D9E3EE',
          200: '#B7C7DA',
          300: '#8AA3BF',
          400: '#5E7F9F',
          500: '#3D6288',
          600: '#2F4F75',
          700: '#1A365D',
          800: '#172F50',
          900: '#122640',
        },
        teal: {
          50: '#EEF3F6',
          100: '#D9E3E9',
          200: '#B7C8D4',
          300: '#91AABD',
          400: '#6E8BA2',
          500: '#4D7089',
          600: '#385B74',
          700: '#294A63',
          800: '#1D394F',
          900: '#14283A',
        },
      },
    },
  },
  plugins: [],
}
