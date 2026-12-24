const palette = require('./src/theme/palette.json')
const sourceFiles = './src/{app,components/native,screens,ui}/**/*.{ts,tsx}'

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: process.env.NATIVEWIND_OS === 'web'
    ? [sourceFiles, '!./src/**/*.android.{ts,tsx}']
    : [sourceFiles],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(palette.light).map((name) => [name, `var(--${name})`])),
      borderRadius: {
        'card-web': '18px',
        'card-android': '20px',
        hero: '24px',
        dock: '28px',
      },
    },
  },
}
