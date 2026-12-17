/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Fredoka', 'Nunito', 'system-ui', 'sans-serif'],
        game: ['Nunito', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        lms: {
          canvas: '#F5F7FA',
          card: '#FFFFFF',
          border: '#E2E8F0',
          blue: '#0056D2',
          blueDark: '#0041A3',
        },
        adventure: {
          sky: '#EBF5FF',
          parchment: '#FFFDF7',
          emerald: '#10B981',
          gold: '#F59E0B',
          royal: '#2563EB',
          guild: '#7C3AED',
        },
      },
    },
  },
  plugins: [],
};
