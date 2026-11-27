/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#0A0A0A',
        'bg-surface': '#141414',
        'bg-elevated': '#1C1C1C',
        'border-subtle': '#262626',
        'text-primary': '#F5F5F5',
        'text-secondary': '#A1A1AA',
        'accent-sand': '#D8C7B2',
        'accent-ink': '#0A0A0A',
        status: {
          inmediata: '#3E8E6E',
          'inmediata-text': '#7BC9A6',
          'inmediata-bg': 'rgba(62, 142, 110, 0.14)',
          pedido: '#B89B72',
          'pedido-text': '#D8C7B2',
          'pedido-bg': 'rgba(216, 199, 178, 0.12)',
          agotado: '#8E4B4B',
          'agotado-text': '#D48A8A',
          'agotado-bg': 'rgba(142, 75, 75, 0.14)',
        },
      },
      fontFamily: {
        display: ['Montserrat', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
