/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'sans-serif'],
      },
      colors: {
        canvas: '#FAF9F6',
        cream: '#F3EFEA',
        'cream-dark': '#E8E2D9',
        olive: {
          DEFAULT: '#4A523B',
          hover: '#3A412E',
          light: '#EEF0EA',
        },
        wood: {
          oak: '#C49A6C',
          walnut: '#6E4A30',
          warm: '#8B6542',
        },
        ink: {
          DEFAULT: '#2C2C2C',
          muted: '#6B6862',
        },
      },
      boxShadow: {
        soft: '0 10px 30px -10px rgba(44, 44, 44, 0.08)',
        card: '0 4px 20px -4px rgba(44, 44, 44, 0.06)',
        xs: '0 1px 2px 0 rgba(44, 44, 44, 0.05)',
      },
    },
  },
  plugins: [],
};
