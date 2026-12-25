/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        diary: {
          50:  '#faf7f0',
          100: '#eee1ce',
          200: '#dec49c',
          300: '#dbb88c',
          400: '#c49a6c',
          500: '#a5794c',
          600: '#79502f',
          700: '#604026',
          800: '#40372d',
          900: '#2c2721',
          950: '#181614',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['Cormorant Garamond', 'Georgia', 'Cambria', 'serif'],
      },
    },
  },
  plugins: [],
}
