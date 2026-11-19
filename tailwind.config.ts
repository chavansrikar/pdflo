import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F4ED',
        cream: '#FBFAF5',
        ink: {
          DEFAULT: '#151814',
          soft: '#2B302A',
          muted: '#656C62',
        },
        line: '#E4E0D4',
        mint: {
          50: '#EEF9F3',
          100: '#D7F1E3',
          200: '#B4E5CE',
          300: '#84D4B1',
          400: '#4DBE90',
          500: '#25A876',
          600: '#178A60',
          700: '#0F6E4C',
          800: '#0D573D',
          900: '#0B4632',
        },
        amber: {
          50: '#FFF8EB',
          100: '#FCEBC8',
          500: '#C98A1B',
          600: '#A96F0C',
          700: '#805307',
        },
        rose: {
          50: '#FEF3F2',
          100: '#FDE3E1',
          500: '#D65A4B',
          600: '#B94336',
          700: '#97372C',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'Times New Roman', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(21, 24, 20, 0.04), 0 12px 32px -12px rgba(21, 24, 20, 0.14)',
        lift: '0 2px 4px rgba(21, 24, 20, 0.04), 0 24px 60px -24px rgba(21, 24, 20, 0.24)',
        inset: 'inset 0 1px 0 rgba(255, 255, 255, 0.6)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      maxWidth: {
        content: '76rem',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        float: 'float 7s ease-in-out infinite',
        'fade-up': 'fade-up 500ms ease-out both',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
