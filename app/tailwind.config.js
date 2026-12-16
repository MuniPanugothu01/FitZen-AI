/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#E2F163',
        'primary-dark': '#C9D84A',
        'primary-foreground': '#0A0A0A',
        brand: '#20A98B',
        'brand-dark': '#167D69',
        accent: '#E2F163',
        background: '#000000',
        surface: '#1A1A1A',
        'surface-dark': '#1A1A1A',
        foreground: '#F5FAF8',
        muted: '#9AA39E',
        border: 'rgba(255,255,255,0.12)',
        'card-border': 'rgba(255,255,255,0.16)',
        'progress-inactive': 'rgba(255,255,255,0.14)',
        mint: '#1A1F12',
        'selected-surface': 'rgba(226,241,99,0.14)',
      },
      fontFamily: {
        sans: ['Inter_400Regular'],
        medium: ['Inter_500Medium'],
        semibold: ['Inter_600SemiBold'],
        bold: ['Inter_700Bold'],
      },
      borderRadius: {
        button: '16px',
        card: '20px',
      },
      spacing: {
        18: '72px',
      },
      maxWidth: {
        content: '480px',
      },
      boxShadow: {
        soft: '0px 4px 16px rgba(32, 43, 39, 0.06)',
      },
    },
  },
  plugins: [],
};
