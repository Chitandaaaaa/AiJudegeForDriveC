import type { Config } from 'tailwindcss'

export default {
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        verdict: {
          safe: '#22C55E',
          caution: '#EAB308',
          danger: '#EF4444',
          unknown: '#8B5CF6',
        }
      }
    }
  }
} satisfies Config
