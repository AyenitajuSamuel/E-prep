module.exports = {
  content: [
    './index.html',
    './App.tsx',
    './router.tsx',
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './contexts/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        display: ['Kodchasan', 'DM Sans', 'sans-serif'],
      },
      fontSize: {
        xs: '0.8125rem',
        sm: '0.9375rem',
        base: '1.0625rem',
      },
      colors: {
        'brand-primary': '#2E69BF',
        'brand-secondary': '#EAF2FC',
        'brand-bg': '#F4F7FC',
        'brand-surface': '#FFFFFF',
        'brand-border': '#E2EAF5',
        'brand-ink': '#172947',
      },
      boxShadow: {
        'glow-primary': '0 8px 24px rgba(46, 105, 191, 0.14)',
        'glow-secondary': '0 8px 24px rgba(234, 242, 252, 0.8)',
      },
    },
  },
  plugins: [],
};
