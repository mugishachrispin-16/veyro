/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Inter'", 'ui-sans-serif', 'system-ui', '-apple-system', "'Segoe UI'", 'sans-serif'],
        display: ["'Space Grotesk'", "'Inter'", 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        veyro: {
          midnight: '#080B12',
          blue: '#287BFF',
          blueDark: '#1B5FE0',
          graphite: '#171E2B',
          cloud: '#F4F7FC',
          slate: '#8996AA',
        },
        dark: {
          50: '#F4F7FC',
          100: '#E8EEF7',
          200: '#D2DAE6',
          300: '#B0BDCE',
          400: '#8996AA',
          500: '#6B788D',
          600: '#4E5B70',
          700: '#333F52',
          800: '#232D3F',
          900: '#171E2B',
          950: '#080B12',
        },
        periwinkle: {
          50: '#EEF5FF',
          100: '#E6F0FF',
          200: '#C9DEFF',
          300: '#9BC2FF',
          400: '#5A9CFF',
          500: '#287BFF',
          600: '#287BFF',
          700: '#1B5FE0',
          800: '#1749B0',
          900: '#123A8A',
        },
        surface: {
          DEFAULT: 'var(--bg-primary)',
          secondary: 'var(--bg-secondary)',
          card: 'var(--card-bg)',
          hover: 'var(--card-hover)',
        },
        sidebar: {
          bg: 'var(--sidebar-bg)',
          hover: 'var(--sidebar-hover)',
        }
      },
      boxShadow: {
        'soft': '0 1px 3px 0 rgba(8, 11, 18, 0.06), 0 1px 2px 0 rgba(8, 11, 18, 0.04)',
        'medium': '0 4px 6px -1px rgba(8, 11, 18, 0.07), 0 2px 4px -1px rgba(8, 11, 18, 0.04)',
        'card': '0 1px 2px 0 rgba(8, 11, 18, 0.05)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-in-out',
        'slide-up': 'slideUp 0.2s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(8px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.8' },
        },
      },
    },
  },
  plugins: [],
}
