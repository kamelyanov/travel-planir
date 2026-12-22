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
          DEFAULT: '#0A0A0B',
          raised: '#101012',
          sunken: '#060607',
        },
        surface: {
          DEFAULT: '#141416',
          raised: '#1A1A1D',
          hover: '#222227',
          glass: 'rgba(18, 18, 20, 0.78)',
        },
        line: {
          DEFAULT: 'rgba(255, 255, 255, 0.08)',
          strong: 'rgba(255, 255, 255, 0.14)',
          accent: 'rgba(59, 130, 246, 0.45)',
        },
        ink: {
          DEFAULT: '#FAFAFA',
          muted: '#A1A1AA',
          dim: '#6B6B74',
          inverse: '#0A0A0B',
        },
        accent: {
          DEFAULT: '#3B82F6',
          hover: '#2563EB',
          soft: 'rgba(59, 130, 246, 0.14)',
          ring: 'rgba(59, 130, 246, 0.4)',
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
        glass: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 18px 48px -18px rgba(0,0,0,0.75)',
        dock: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 24px 60px -16px rgba(0,0,0,0.85)',
        node: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 12px 32px -12px rgba(0,0,0,0.7)',
        'node-hover': 'inset 0 1px 0 rgba(255,255,255,0.08), 0 20px 44px -14px rgba(0,0,0,0.8)',
        'node-selected': '0 0 0 1px rgba(59,130,246,0.55), 0 0 0 6px rgba(59,130,246,0.12), 0 24px 56px -16px rgba(0,0,0,0.85)',
        'accent-glow': '0 0 24px rgba(59,130,246,0.45)',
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
