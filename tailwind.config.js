/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        ozon: {
          bg: '#F6F7F9',
          background: '#F6F7F9',
          accent: '#2563EB',
          card: {
            gray: '#F8FAFC',
            grayDark: '#E2E8F0',
            white: '#FFFFFF',
            whiteDark: '#F8FAFC',
            green: '#F0FDF4',
            greenDark: '#BBF7D0',
            blue: '#EFF6FF',
            blueDark: '#BFDBFE',
            orange: '#FFF7ED',
            orangeDark: '#FED7AA',
            pink: '#FDF2F8',
            pinkDark: '#FBCFE8',
            red: '#FEF2F2',
            redDark: '#FECACA',
          },
          badge: {
            gray: '#E2E8F0',
            white: '#F1F5F9',
            green: '#BBF7D0',
            blue: '#BFDBFE',
            orange: '#FED7AA',
            pink: '#FBCFE8',
            red: '#FECACA',
          },
          dot: {
            gray: '#64748B',
            white: '#2563EB',
            green: '#16A34A',
            blue: '#2563EB',
            orange: '#EA580C',
            pink: '#DB2777',
            red: '#DC2626',
          },
          text: {
            primary: '#0F172A',
            secondary: '#64748B',
          },
          line: '#E2E8F0',
          dotBorder: '#CBD5E1',
        }
      },
      borderRadius: {
        'card': '20px',
        'inner': '12px',
        'button': '10px',
      },
      boxShadow: {
        'card': '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -12px rgba(15,23,42,0.08)',
        'card-hover': '0 2px 4px rgba(15,23,42,0.04), 0 16px 32px -12px rgba(15,23,42,0.14)',
        'hero': '0 20px 40px -16px rgba(15,23,42,0.35)',
      }
    },
  },
  plugins: [],
}
