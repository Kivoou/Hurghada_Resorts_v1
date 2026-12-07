/** @type {import('tailwindcss').Config} */
const tone = (name) => `oklch(var(--${name}) / <alpha-value>)`;
const SEMANTIC = ['mint', 'aqua', 'sky', 'butter', 'coral', 'lavender', 'sand', 'peach'];

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: tone('bg-0'),
        surface: tone('bg-1'),
        raised: tone('bg-2'),
        track: tone('bg-3'),
        ink: { DEFAULT: tone('fg-1'), 2: tone('fg-2'), 3: tone('fg-3') },
        accent: { DEFAULT: tone('accent'), ink: tone('accent-ink') },
        fillink: tone('fill-ink'),
        ...Object.fromEntries(SEMANTIC.map((c) => [c, { DEFAULT: tone(c), ink: tone(`${c}-ink`) }])),
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', '"Segoe UI"', 'Roboto', 'sans-serif'],
        rounded: ['ui-rounded', '"SF Pro Rounded"', 'system-ui', '-apple-system', 'Nunito', 'sans-serif'],
      },
      // Type ramp in rem against a 17 px root (= iOS Body at the default Dynamic Type size).
      fontSize: {
        '3xs': ['0.588rem', { lineHeight: '0.82rem' }], // 10 — badges only
        '2xs': ['0.647rem', { lineHeight: '0.9rem' }], // 11
        xs: ['0.706rem', { lineHeight: '1rem' }], // 12 footnote (minimum for reading text)
        sm: ['0.765rem', { lineHeight: '1.06rem' }], // 13 data cells
        base: ['0.882rem', { lineHeight: '1.2rem' }], // 15 body / headline
        lg: ['1rem', { lineHeight: '1.3rem' }], // 17
        xl: ['1.176rem', { lineHeight: '1.45rem' }], // 20 title
        '2xl': ['1.647rem', { lineHeight: '1.95rem' }], // 28 large title
      },
      borderRadius: { badge: '6px', pill: '10px', row: '14px', widget: '20px', sheet: '28px' },
      transitionTimingFunction: { out: 'cubic-bezier(.2,.8,.2,1)' },
    },
  },
  plugins: [],
};
