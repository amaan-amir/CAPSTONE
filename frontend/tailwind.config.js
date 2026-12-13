const color = name => 'rgb(var(--' + name + ') / <alpha-value>)'
const scale = name => Object.fromEntries(
  [50,100,200,300,400,500,600,700,800,900,950].map(n => [n, color(name + '-' + n)])
)

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        white: color('surface'), navy: color('navy'), ink: color('ink'), steel: color('slate-600'), canvas: color('canvas'),
        coral: { DEFAULT: color('accent'), dark: color('pressed'), soft: color('warm') },
        slate: scale('slate'), blue: scale('blue'), teal: scale('blue'), indigo: scale('blue'),
        amber: scale('amber'), emerald: scale('emerald'), rose: scale('rose'),
      },
      borderRadius: { DEFAULT: 'var(--radius)', sm: 'var(--radius)', md: 'var(--radius)', lg: 'var(--radius)', xl: 'var(--panel)' },
      boxShadow: { sm: 'var(--lift)', xl: 'var(--float)' },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      fontSize: { lg: ['1.25rem','1.75rem'], '3xl': ['2rem','2.5rem'] },
    },
  },
  plugins: [],
}
