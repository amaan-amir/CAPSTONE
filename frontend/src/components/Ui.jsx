import { ArrowUpRight, ChevronRight } from 'lucide-react'

export function Panel({ children, className = '' }) {
  return <section className={`min-w-0 rounded-xl border border-slate-200/80 bg-white shadow-sm ${className}`}>{children}</section>
}

export function SectionHeading({ eyebrow, title, action, onAction, icon: Icon }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-navy"><Icon size={17} /></span>}
        <div>{eyebrow && <p className="text-xs font-bold uppercase tracking-[.13em] text-slate-400">{eyebrow}</p>}<h2 className="text-[15px] font-bold text-ink">{title}</h2></div>
      </div>
      {action && <button onClick={onAction} className="flex items-center gap-1 text-[11px] font-semibold text-navy hover:text-blue-700">{action}<ChevronRight size={14} /></button>}
    </div>
  )
}

export function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const variants = {
    primary: 'bg-coral text-white hover:bg-coral-dark disabled:bg-slate-300 disabled:text-slate-500',
    secondary: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:bg-slate-50 disabled:text-slate-400',
    subtle: 'text-navy hover:bg-blue-50 disabled:text-slate-400',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 disabled:bg-slate-300',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-slate-300',
    amber: 'bg-amber-400 text-slate-900 hover:bg-amber-300 disabled:bg-slate-300',
  }
  const sizes = { sm: 'px-3 py-2 text-xs', md: 'px-4 py-2.5 text-sm', lg: 'px-5 py-3 text-base' }
  return <button className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors duration-150 ${variants[variant]} ${sizes[size]} ${className}`} {...props}>{children}</button>
}

export function KpiCard({ label, value, note, icon: Icon, tone = 'blue', footnote }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700 ring-blue-100',
    amber: 'bg-amber-50 text-amber-700 ring-amber-100',
    rose: 'bg-rose-50 text-rose-700 ring-rose-100',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  }
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold leading-5 text-slate-600">{label}</span>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1 ${tones[tone]}`}><Icon size={16} /></span>
      </div>
      <p className="mt-3 text-[22px] font-bold tracking-tight text-ink sm:text-[25px]">{value}</p>
      <div className="mt-2 flex items-center justify-between gap-2"><p className="text-xs leading-5 text-slate-500">{note}</p>{footnote && <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700">{footnote}<ArrowUpRight size={12} /></span>}</div>
    </div>
  )
}

export function ProgressBar({ value, color = 'bg-blue-600', track = 'bg-slate-100', height = 'h-2' }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0))
  return <div className={`w-full overflow-hidden rounded-full ${height} ${track}`}><div className={`${height} rounded-full ${color} transition-all duration-150`} style={{ width: `${percent}%` }} /></div>
}

export const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition-colors duration-150 placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
