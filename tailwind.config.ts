import type { Config } from 'tailwindcss';
const c = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;
const config: Config = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#14243A', 700: '#1c3350', 800: '#10202f', 900: '#0c1826' },
        emerald: { DEFAULT: '#16A085', 600: '#128a72' },
        bg: c('bg'), surface: c('surface'), ink: c('ink'), muted: c('muted'), line: c('line'),
        accent: c('accent'), danger: c('danger'), warn: c('warn'), sunk: c('sunk'),
      },
      fontFamily: { sans: ['var(--font-sans)'] },
      boxShadow: {
        card: '0 1px 2px rgba(20,36,58,.04), 0 6px 20px -8px rgba(20,36,58,.10)',
        lift: '0 2px 4px rgba(20,36,58,.06), 0 18px 40px -16px rgba(20,36,58,.22)',
      },
      borderRadius: { xl2: '1.25rem' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        sheet: { from: { opacity: '0', transform: 'translateY(24px)' }, to: { opacity: '1', transform: 'none' } },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
        grow: { from: { transform: 'scaleY(0)' }, to: { transform: 'scaleY(1)' } },
      },
      animation: { rise: 'rise .45s cubic-bezier(.2,.7,.2,1) both', sheet: 'sheet .28s cubic-bezier(.2,.8,.2,1) both', fade: 'fade .2s ease both', grow: 'grow .6s cubic-bezier(.2,.8,.2,1) both' },
    },
  },
  plugins: [],
};
export default config;
