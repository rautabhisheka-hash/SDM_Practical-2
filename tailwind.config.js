/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.html',
    './public/js/**/*.js',
    './src/utils/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FFF4EE',
          100: '#FFE5D6',
          200: '#FFC6A8',
          300: '#FF9E70',
          400: '#F9733C',
          500: '#E0531F',
          600: '#C84314',
          700: '#A53411',
          800: '#842B14',
          900: '#6B2614'
        },
        herb: {
          50: '#EEFBF5',
          100: '#D6F5E6',
          500: '#1B7F5C',
          600: '#16684B',
          700: '#12533D'
        },
        surface: {
          light: '#FAF8F5',
          card: '#FFFFFF',
          stone: '#F2EEE8',
          dark: '#110F0D',
          darkCard: '#1B1815',
          darkElevated: '#26221E'
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif']
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(28, 25, 23, 0.12)',
        lift: '0 18px 42px -14px rgba(28, 25, 23, 0.18)',
        glow: '0 10px 30px -8px rgba(224, 83, 31, 0.42)'
      }
    }
  },
  plugins: []
};
