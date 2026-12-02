import {
  AlertTriangle, ArrowRight, BadgeDollarSign, BellRing, Boxes, CalendarClock, CircleDollarSign,
  ClipboardCheck, FolderKanban, HardHat, ShieldAlert,
} from 'lucide-react'
import { useBuildSync, formatMoney } from '../context/BuildSyncContext'
import { Panel, SectionHeading, KpiCard, ProgressBar } from '../components/Ui'
import Badge from '../components/Badge'

const categories = ['Civil', 'MEP', 'Steel', 'Finishes']

export default function Dashboard({ setActivePage }) {
  const { data, activeProjectId, setActiveProjectId } = useBuildSync()
  const projects = activeProjectId === 'all' ? data.Projects : data.Projects.filter((item) => item.project_id === activeProjectId)
  const ids = projects.map((project) => project.project_id)
  const allocations = data.Budget_Allocations.filter((item) => ids.includes(item.project_id))
  const requests = data.Purchase_Requests.filter((item) => ids.includes(item.project_id))
  const inspections = data.Site_Inspections.filter((item) => ids.includes(item.project_id))
  const milestones = data.Milestones.filter((item) => ids.includes(item.project_id))
  const certificates = data.Payment_Certificates.filter((cert) => {
    const contract = data.Contracts.find((item) => item.contract_id === cert.contract_id)
    return contract && ids.includes(contract.project_id)
  })
  const activeCount = projects.filter((item) => item.status === 'Active').length
  const allocated = allocations.reduce((sum, item) => sum + item.allocated_amount, 0)
  const spent = allocations.reduce((sum, item) => sum + item.spent_to_date, 0)
  const committed = allocations.reduce((sum, item) => sum + item.committed_amount, 0)
  const pendingRequests = requests.filter((item) => item.approval_status === 'Pending').length
  const openViolations = inspections.filter((item) => item.overall_rating === 'Fail' && item.reinspection_required).reduce((sum, item) => sum + Number(item.violations_found || 0), 0)
  const retention = certificates.reduce((sum, item) => sum + item.retention_deducted, 0)
  const delayed = milestones.filter((item) => item.status !== 'Certified' && item.planned_end < new Date().toISOString().slice(0, 10))
  const budgetAlerts = allocations.filter((item) => item.allocated_amount > 0 && item.variance / item.allocated_amount < 0.1)
  const alerts = [
    ...budgetAlerts.slice(0, 2).map((item) => ({ icon: BadgeDollarSign, tone: 'amber', title: `${item.cost_category} allocation nearing lock`, detail: `${formatMoney(item.variance, true)} variance remaining`, project: data.Projects.find((p) => p.project_id === item.project_id)?.project_name })),
    ...delayed.slice(0, 2).map((item) => ({ icon: CalendarClock, tone: 'rose', title: `Milestone delayed · ${item.milestone_name}`, detail: `Planned ${new Date(`${item.planned_end}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${item.completion_pct}% complete`, project: data.Projects.find((p) => p.project_id === item.project_id)?.project_name })),
    ...inspections.filter((item) => item.overall_rating === 'Fail' && item.reinspection_required).slice(0, 2).map((item) => ({ icon: ShieldAlert, tone: 'rose', title: `${item.inspection_type} inspection failed`, detail: `${item.violations_found} violation${item.violations_found === 1 ? '' : 's'} · stop-work review required`, project: data.Projects.find((p) => p.project_id === item.project_id)?.project_name })),
  ].slice(0, 5)

  const categoryTotals = categories.map((category) => {
    const rows = allocations.filter((item) => item.cost_category === category)
    return {
      category,
      allocated: rows.reduce((sum, item) => sum + item.allocated_amount, 0),
      spent: rows.reduce((sum, item) => sum + item.spent_to_date, 0),
      committed: rows.reduce((sum, item) => sum + item.committed_amount, 0),
      variance: rows.reduce((sum, item) => sum + item.variance, 0),
    }
  })
  const barMax = Math.max(...categoryTotals.map((item) => item.allocated), 1)

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-slate-500">Project portfolio</p><h2 className="mt-1 text-xl font-bold tracking-tight text-ink">Project delivery overview</h2><p className="mt-1 text-sm leading-6 text-slate-600">Progress, open requests, safety findings, and retention for the selected view.</p></div>
        <button onClick={() => setActivePage('procurement')} className="inline-flex items-center justify-center gap-2 rounded-lg bg-coral px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-coral-dark"><Boxes size={15} /> Create purchase request <ArrowRight size={14} /></button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3 2xl:grid-cols-6">
        <KpiCard label="Active projects" value={activeCount} note={`${projects.length} in current view`} icon={FolderKanban} tone="blue" />
        <KpiCard label="Total allocated" value={formatMoney(allocated, true)} note="Approved budget envelope" icon={CircleDollarSign} tone="slate" />
        <KpiCard label="Committed budget" value={formatMoney(committed, true)} note={`${allocated ? Math.round((spent + committed) / allocated * 100) : 0}% utilized incl. spend`} icon={BadgeDollarSign} tone="amber" />
        <KpiCard label="Pending demand lists" value={pendingRequests} note="Awaiting manager review" icon={ClipboardCheck} tone={pendingRequests ? 'amber' : 'emerald'} />
        <KpiCard label="Open HSE violations" value={openViolations} note="Reinspection required" icon={ShieldAlert} tone={openViolations ? 'rose' : 'emerald'} />
        <KpiCard label="Retention held" value={formatMoney(retention, true)} note="Across payment certificates" icon={HardHat} tone="blue" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="p-5 sm:p-6">
          <SectionHeading eyebrow="Commercial controls" title="Category budget health" action="View budget matrix" onAction={() => setActivePage('budget')} />
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 pb-4 text-xs font-medium text-slate-500">
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-navy" />Spent</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-blue-300" />Committed</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-slate-100 ring-1 ring-slate-200" />Variance remaining</span>
          </div>
          <div className="space-y-5">
            {categoryTotals.map((item) => {
              const utilization = item.allocated ? Math.round((item.spent + item.committed) / item.allocated * 100) : 0
              return <div key={item.category}>
                <div className="mb-2 flex items-center justify-between"><div className="flex items-center gap-2"><span className="text-xs font-bold text-slate-700">{item.category}</span><span className="text-xs text-slate-400">{formatMoney(item.allocated, true)} allocated</span></div><div className="text-right"><span className={`text-xs font-bold ${utilization > 90 ? 'text-rose-600' : 'text-slate-700'}`}>{utilization}%</span><span className="ml-1 text-xs text-slate-400">used</span></div></div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-navy" style={{ width: `${item.allocated ? item.spent / item.allocated * 100 : 0}%` }} />
                  <div className="h-full bg-blue-300" style={{ width: `${item.allocated ? item.committed / item.allocated * 100 : 0}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-slate-400"><span>Spent {formatMoney(item.spent, true)} · Committed {formatMoney(item.committed, true)}</span><span className={item.variance / (item.allocated || 1) < .1 ? 'font-semibold text-rose-600' : ''}>{formatMoney(item.variance, true)} available</span></div>
              </div>
            })}
          </div>
          <div className="mt-5 grid grid-cols-2 border-t border-slate-100 pt-3 sm:grid-cols-4">
            {categoryTotals.map((item, index) => <div key={item.category} className={`px-3 py-2.5 ${index > 0 ? 'sm:border-l sm:border-slate-100' : ''}`}>
              <div className="mb-1.5 flex items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-600">{item.category}</p><p className="text-xs font-bold text-slate-500">{Math.round(item.allocated / barMax * 100)}%<span className="ml-1 font-normal text-slate-500">of largest category</span></p></div>
              <ProgressBar value={item.allocated / barMax * 100} color="bg-blue-400" height="h-1" />
            </div>)}
          </div>
        </Panel>

        <Panel className="p-5 sm:p-6">
          <SectionHeading eyebrow="Needs attention" title="Open project alerts" icon={BellRing} />
          <div className="space-y-2.5">
            {alerts.length === 0 && <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">No open alerts for this view.</div>}
            {alerts.map((alert, index) => {
              const Icon = alert.icon
              const tone = alert.tone === 'rose' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-700'
              return <div key={`${alert.title}-${index}`} className="flex gap-3 rounded-xl border border-slate-100 p-3.5">
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon size={15} /></span>
                <div className="min-w-0 flex-1"><p className="text-xs font-bold leading-4 text-slate-700">{alert.title}</p><p className="mt-1 text-xs text-slate-500">{alert.detail}</p><p className="mt-1.5 truncate text-[11px] font-medium text-slate-400">{alert.project}</p></div>
                <ArrowRight size={14} className="mt-1 shrink-0 text-slate-300" />
              </div>
            })}
          </div>
          <button onClick={() => setActivePage('budget')} className="mt-4 flex w-full items-center justify-between rounded-lg bg-slate-50 px-3.5 py-3 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100">Review budget and site inspections <ArrowRight size={14} /></button>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <Panel className="p-5 sm:p-6">
          <SectionHeading eyebrow="Delivery portfolio" title="Projects in progress" action="All projects" onAction={() => setActivePage('projects')} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400"><th className="pb-3">Project</th><th className="pb-3">Project manager</th><th className="pb-3">Budget utilized</th><th className="pb-3 text-right">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((project) => {
                  const rows = data.Budget_Allocations.filter((item) => item.project_id === project.project_id)
                  const total = rows.reduce((sum, item) => sum + item.allocated_amount, 0)
                  const used = rows.reduce((sum, item) => sum + item.spent_to_date + item.committed_amount, 0)
                  const manager = data.Project_Managers.find((item) => item.manager_id === project.manager_id)
                  return <tr key={project.project_id} className="cursor-pointer hover:bg-slate-50/60" onClick={() => { setActiveProjectId(project.project_id); setActivePage('projects') }}>
                    <td className="py-3.5"><p className="text-xs font-bold text-slate-700">{project.project_name}</p><p className="mt-1 text-xs text-slate-400">{project.client_name} · {project.location}</p></td>
                    <td className="py-3.5 text-[11px] font-medium text-slate-600">{manager?.full_name || '—'}</td>
                    <td className="w-[30%] py-3.5"><div className="flex justify-between text-xs"><span className="font-semibold text-slate-600">{total ? Math.round(used / total * 100) : 0}%</span><span className="text-slate-400">{formatMoney(used, true)}</span></div><ProgressBar value={total ? used / total * 100 : 0} color="bg-blue-600" height="h-1.5" /></td>
                    <td className="py-3.5 text-right"><Badge>{project.status}</Badge></td>
                  </tr>
                })}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel className="p-5 sm:p-6">
          <SectionHeading eyebrow="Procurement pulse" title="Demand lists" action="Open pipeline" onAction={() => setActivePage('procurement')} />
          <div className="space-y-3">
            {requests.slice(0, 3).map((request) => <div key={request.request_id} className="flex items-center gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${request.urgency_level === 'Critical' ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-700'}`}><Boxes size={16} /></span>
              <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-bold text-slate-700">{request.material_description}</p><p className="mt-1 text-xs text-slate-400">{request.request_id} · {formatMoney(request.estimated_cost, true)}</p></div>
              <Badge>{request.approval_status}</Badge>
            </div>)}
            {requests.length === 0 && <p className="py-6 text-center text-xs text-slate-400">No demand lists for this project.</p>}
          </div>
          <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50/70 p-3"><p className="flex items-center gap-2 text-xs font-semibold text-amber-800"><AlertTriangle size={13} /> {pendingRequests} list{pendingRequests === 1 ? '' : 's'} need manager review</p></div>
        </Panel>
      </div>
    </div>
  )
}
