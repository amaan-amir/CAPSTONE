const styles = {
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Certified: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Pass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  Draft: 'bg-slate-100 text-slate-600 ring-slate-200',
  InProgress: 'bg-blue-50 text-blue-700 ring-blue-200',
  Conditional: 'bg-amber-50 text-amber-700 ring-amber-200',
  High: 'bg-amber-50 text-amber-700 ring-amber-200',
  Critical: 'bg-rose-50 text-rose-700 ring-rose-200',
  Fail: 'bg-rose-50 text-rose-700 ring-rose-200',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
  Suspended: 'bg-rose-50 text-rose-700 ring-rose-200',
  Completed: 'bg-slate-100 text-slate-600 ring-slate-200',
  Issued: 'bg-blue-50 text-blue-700 ring-blue-200',
  Disabled: 'bg-rose-50 text-rose-700 ring-rose-200',
  INSERT: 'bg-emerald-50 text-emerald-700',
  UPDATE: 'bg-blue-50 text-blue-700',
  DELETE: 'bg-rose-50 text-rose-700',
}

export default function Badge({ children, value, className = '' }) {
  const label = String(children ?? value ?? '—')
  const normalized = label.replace(/\s/g, '')
  return (
    <span data-badge="" className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${styles[label] || styles[normalized] || 'bg-slate-100 text-slate-600 ring-slate-200'} ${className}`}>
      {label === 'Fail' && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
      {label}
    </span>
  )
}
