import { Printer } from 'lucide-react'
import { formatMoney } from '../context/BuildSyncContext'
import { Button } from './Ui'
import Badge from './Badge'

export default function PrintableVoucher({ certificate, contract, milestone, project, subcontractor }) {
  if (!certificate) return null
  return (
    <div className="print-voucher">
      <div className="flex items-start justify-between border-b-2 border-navy pb-5">
        <div><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-700">BuildSync · Commercial</p><h2 className="mt-2 text-2xl font-extrabold text-ink">Payment Certificate</h2><p className="mt-1 text-xs text-slate-500">Construction works interim payment voucher</p></div>
        <div className="text-right"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Certificate no.</p><p className="mt-1 font-mono text-lg font-bold text-navy">{certificate.certificate_id}</p><div className="mt-2"><Badge>{certificate.payment_status}</Badge></div></div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-6">
        <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Project</p><p className="mt-1 text-sm font-bold text-slate-800">{project?.project_name || '—'}</p><p className="mt-1 text-xs text-slate-500">{project?.client_name} · {project?.location}</p></div>
        <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Payee / subcontractor</p><p className="mt-1 text-sm font-bold text-slate-800">{subcontractor?.company_name || '—'}</p><p className="mt-1 text-xs text-slate-500">Contract {contract?.contract_id} · Retention {contract?.retention_pct}%</p></div>
        <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Certified milestone</p><p className="mt-1 text-sm font-bold text-slate-800">{milestone?.milestone_name || '—'}</p><p className="mt-1 text-xs text-slate-500">Certified {certificate.certificate_date}</p></div>
        <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Certified by</p><p className="mt-1 text-sm font-bold text-slate-800">{certificate.certified_by}</p><p className="mt-1 text-xs text-slate-500">Payment date {certificate.payment_date || 'Pending'}</p></div>
      </div>
      <div className="mt-7 overflow-hidden rounded-xl border border-slate-200">
        <div className="flex justify-between bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500"><span>Payment breakdown</span><span>PKR</span></div>
        <div className="space-y-3 px-4 py-4 text-xs">
          <div className="flex justify-between"><span className="text-slate-600">Gross certified milestone value</span><strong className="text-slate-800">{formatMoney(certificate.gross_amount)}</strong></div>
          <div className="flex justify-between"><span className="text-slate-600">Retention held ({contract?.retention_pct}%)</span><strong className="text-rose-600">− {formatMoney(certificate.retention_deducted)}</strong></div>
          <div className="flex justify-between border-t border-slate-200 pt-3 text-sm"><strong className="text-slate-800">Net payment due</strong><strong className="text-emerald-700">{formatMoney(certificate.net_payment_due)}</strong></div>
        </div>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-12">
        <div className="border-t border-slate-300 pt-2"><p className="text-xs font-semibold text-slate-700">Certifying manager</p><p className="mt-1 text-[11px] text-slate-400">{certificate.certified_by}</p></div>
        <div className="border-t border-slate-300 pt-2"><p className="text-xs font-semibold text-slate-700">Authorized finance approval</p><p className="mt-1 text-[11px] text-slate-400">Signature / date</p></div>
      </div>
      <div className="no-print mt-7 flex justify-end"><Button onClick={() => window.print()}><Printer size={14} /> Print payment voucher</Button></div>
    </div>
  )
}
