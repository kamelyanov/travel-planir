/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Geist', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Geist', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: {
          DEFAULT: 'rgb(var(--color-canvas))',
          raised: 'rgb(var(--color-canvas-raised))',
          sunken: 'rgb(var(--color-canvas-sunken))',
        },
        surface: {
          DEFAULT: 'rgb(var(--color-surface))',
          raised: 'rgb(var(--color-surface-raised))',
          hover: 'rgb(var(--color-surface-hover))',
          glass: 'var(--surface-glass)',
        },
        line: {
          DEFAULT: 'rgba(var(--color-line), 0.09)',
          strong: 'rgba(var(--color-line), 0.15)',
          accent: 'rgba(var(--color-accent), 0.45)',
        },
        ink: {
          DEFAULT: 'rgb(var(--color-ink))',
          muted: 'rgb(var(--color-ink-muted))',
          dim: 'rgb(var(--color-ink-dim))',
          inverse: 'rgb(var(--color-canvas))',
        },
        accent: {
          DEFAULT: 'rgb(var(--color-accent))',
          hover: 'rgb(var(--color-accent-hover))',
          soft: 'rgba(var(--color-accent), 0.14)',
          ring: 'rgba(var(--color-accent), 0.4)',
        },
        positive: {
          DEFAULT: '#10B981',
          soft: 'rgba(16, 185, 129, 0.14)',
        },
        warning: {
          DEFAULT: '#F59E0B',
          soft: 'rgba(245, 158, 11, 0.14)',
        },
        danger: {
          DEFAULT: '#F43F5E',
          soft: 'rgba(244, 63, 94, 0.14)',
        },
        // Legacy token bridge kept for shared primitives that still use `ozon-*` names.
        ozon: {
          bg: '#0A0A0B',
          accent: '#3B82F6',
          card: {
            gray: '#1A1A1D',
            white: '#141416',
          },
          badge: {
            gray: '#222227',
          },
          dot: {
            red: '#F43F5E',
          },
          text: {
            primary: '#FAFAFA',
            secondary: '#A1A1AA',
          },
          line: 'rgba(255, 255, 255, 0.08)',
          dotBorder: 'rgba(255, 255, 255, 0.18)',
        },
      },
      borderRadius: {
        card: '22px',
        inner: '14px',
        button: '12px',
        node: '18px',
        sheet: '24px',
      },
      boxShadow: {
        glass: 'var(--shadow-glass)',
        dock: 'var(--shadow-dock)',
        node: 'var(--shadow-node)',
        'node-hover': 'var(--shadow-node-hover)',
        'node-selected': '0 0 0 1px rgba(var(--color-accent),0.55), 0 0 0 6px rgba(var(--color-accent),0.12), var(--shadow-node-hover)',
        'accent-glow': '0 0 24px rgba(var(--color-accent),0.35)',
      },
      keyframes: {
        'edge-flow': {
          to: { strokeDashoffset: '-24' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.55', transform: 'scale(0.88)' },
        },
        'sheet-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'edge-flow': 'edge-flow 0.9s linear infinite',
        'pulse-soft': 'pulse-soft 1.8s ease-in-out infinite',
        'sheet-up': 'sheet-up 0.22s ease-out',
      },
    },
  },
  plugins: [],
}
