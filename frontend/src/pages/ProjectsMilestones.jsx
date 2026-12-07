import { useMemo, useState } from 'react'
import { Activity, CalendarDays, CheckCircle2, ClipboardList, MapPin, Pencil, ShieldCheck } from 'lucide-react'
import { useBuildSync, formatMoney } from '../context/BuildSyncContext'
import { Panel, SectionHeading, ProgressBar, Button } from '../components/Ui'
import Badge from '../components/Badge'

const dateLabel = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export default function ProjectsMilestones() {
  const { data, activeProjectId, setActiveProjectId, activeRole, updateMilestone, certifyMilestone } = useBuildSync()
  const [completionDraft, setCompletionDraft] = useState({})
  const [savedMessage, setSavedMessage] = useState('')
  const assignedSubcontractorId = data.Subcontractors[0]?.subcontractor_id
  const assignedProjectIds = new Set(data.Contracts
    .filter((contract) => contract.subcontractor_id === assignedSubcontractorId)
    .map((contract) => contract.project_id))
  const roleProjects = activeRole === 'Subcontractor'
    ? data.Projects.filter((project) => assignedProjectIds.has(project.project_id))
    : data.Projects
  const projects = activeProjectId === 'all'
    ? roleProjects
    : roleProjects.filter((item) => item.project_id === activeProjectId)
  const selectedProjectId = projects[0]?.project_id
  const canEditProgress = ['Site Engineer', 'Project Manager', 'Project Director'].includes(activeRole)
  const canCertify = ['Project Manager', 'Project Director'].includes(activeRole)
  const milestones = useMemo(() => data.Milestones.filter((item) => item.project_id === selectedProjectId), [data.Milestones, selectedProjectId])

  const saveProgress = async (milestone) => {
    const completion = Number(completionDraft[milestone.milestone_id] ?? milestone.completion_pct)
    try {
      await updateMilestone(milestone.milestone_id, { completion_pct: completion, status: completion === 0 ? 'Pending' : 'InProgress' })
      setSavedMessage(`Progress updated for ${milestone.milestone_name}.`)
      setTimeout(() => setSavedMessage(''), 2600)
    } catch (error) {
      setSavedMessage(error.message)
    }
  }
  const handleCertify = async (milestone) => {
    const result = await certifyMilestone(milestone.milestone_id)
    setSavedMessage(result ? `${milestone.milestone_name} certified.` : 'Milestone certification failed. Check project authority and milestone progress.')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-slate-500">Portfolio delivery</p><h2 className="mt-1 text-xl font-bold tracking-tight text-ink">Projects & milestones</h2><p className="mt-1 text-sm leading-6 text-slate-600">Review planned dates, site progress, and certified milestone values.</p></div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><Activity size={14} className="text-emerald-700" /> Progress changes appear in the audit trail</div>
      </div>
      {savedMessage && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">{savedMessage}</div>}

      <div className="grid gap-4 lg:grid-cols-3">
        {projects.map((project) => {
          const budget = data.Budget_Allocations.filter((item) => item.project_id === project.project_id)
          const total = budget.reduce((sum, item) => sum + item.allocated_amount, 0)
          const use = budget.reduce((sum, item) => sum + item.spent_to_date + item.committed_amount, 0)
          const manager = data.Project_Managers.find((item) => item.manager_id === project.manager_id)
          const active = selectedProjectId === project.project_id
          return <button key={project.project_id} onClick={() => setActiveProjectId(project.project_id)} className={`overflow-hidden rounded-xl border bg-white text-left shadow-sm transition-all duration-150 ${active ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200/80 hover:border-slate-300'}`}>
            <div className="project-cover flex items-end justify-between gap-2 px-5 py-4 text-white">
              <div className="min-w-0"><p className="truncate text-[11px] font-semibold uppercase tracking-[.12em] text-amber-200">{project.client_name}</p><h3 className="mt-0.5 truncate text-sm font-bold leading-5">{project.project_name}</h3></div>
              <Badge>{project.status}</Badge>
            </div>
            <div className="p-5">
              <p className="flex items-center gap-1 text-xs text-slate-500"><MapPin size={12} />{project.location}</p>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-xs text-slate-400">Project manager</span><span className="text-xs font-semibold text-slate-700">{manager?.full_name || 'Unassigned'}</span></div>
              <div className="mt-2.5 flex items-center justify-between text-xs"><span className="font-medium text-slate-500">Budget utilization</span><span className="font-bold text-slate-700">{formatMoney(use, true)} / {formatMoney(total, true)}</span></div>
              <div className="mt-2"><ProgressBar value={total ? use / total * 100 : 0} color={use / (total || 1) > .9 ? 'bg-amber-500' : 'bg-navy'} /></div>
              <div className="mt-3 flex justify-between text-[11px] text-slate-400"><span>Start {dateLabel(project.start_date)}</span><span>Target {dateLabel(project.end_date)}</span></div>
            </div>
          </button>
        })}
      </div>

      {selectedProjectId && <Panel className="overflow-hidden">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div><p className="text-xs font-bold uppercase tracking-[.13em] text-slate-400">Delivery schedule</p><h2 className="mt-1 text-[15px] font-bold text-ink">{data.Projects.find((item) => item.project_id === selectedProjectId)?.project_name}</h2></div>
          <div className="flex flex-wrap gap-3 text-xs text-slate-400"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-blue-500" />In progress</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-emerald-500" />Certified</span></div>
        </div>
        <div className="divide-y divide-slate-100">
          {milestones.map((milestone, index) => {
            const draft = Number(completionDraft[milestone.milestone_id] ?? milestone.completion_pct)
            const isDirty = draft !== milestone.completion_pct
            const delayed = milestone.status !== 'Certified' && milestone.planned_end < new Date().toISOString().slice(0, 10)
            return <div key={milestone.milestone_id} className="grid gap-4 px-5 py-5 sm:grid-cols-[40px_1fr_180px] sm:px-6">
              <div className="relative hidden sm:flex"><span className={`z-10 grid h-8 w-8 place-items-center rounded-full ${milestone.status === 'Certified' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-50 text-blue-700'}`}>{milestone.status === 'Certified' ? <CheckCircle2 size={16} /> : <span className="text-xs font-bold">{String(index + 1).padStart(2, '0')}</span>}</span><span className="absolute left-[15px] top-8 h-full w-px bg-slate-100" /></div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><h3 className="text-xs font-bold text-slate-800">{milestone.milestone_name}</h3><Badge>{milestone.status}</Badge>{delayed && <span className="rounded-full bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600">Delayed</span>}</div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400"><span className="inline-flex items-center gap-1"><CalendarDays size={11} /> {dateLabel(milestone.planned_start)} – {dateLabel(milestone.planned_end)}</span><span>{milestone.actual_end ? `Actual ${dateLabel(milestone.actual_end)}` : 'Actual end not recorded'}</span><span className="font-semibold text-slate-600">Value {formatMoney(milestone.milestone_value, true)}</span></div>
                <div className="mt-3 flex items-center gap-3"><ProgressBar value={milestone.completion_pct} color={milestone.status === 'Certified' ? 'bg-emerald-500' : 'bg-blue-600'} /><span className="w-9 text-right text-xs font-bold text-slate-600">{milestone.completion_pct}%</span></div>
                {canEditProgress && milestone.status !== 'Certified' && <div className="mt-3 flex items-center gap-3">
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-slate-500"><Pencil size={12} /><span className="whitespace-nowrap">Update progress</span><input aria-label={`Completion percentage for ${milestone.milestone_name}`} type="range" min="0" max="100" step="1" value={draft} onChange={(event) => setCompletionDraft((current) => ({ ...current, [milestone.milestone_id]: Number(event.target.value) }))} className="h-1.5 min-w-0 flex-1 accent-blue-700" /></label>
                  <span className="w-8 text-right text-xs font-bold text-slate-600">{draft}%</span>
                  {isDirty && <Button size="sm" onClick={() => saveProgress(milestone)}>Save</Button>}
                </div>}
              </div>
              <div className="flex flex-row items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-center">
                <div className="text-right"><p className="text-[11px] uppercase tracking-wide text-slate-400">Milestone value</p><p className="mt-1 text-xs font-bold text-slate-700">{formatMoney(milestone.milestone_value, true)}</p></div>
                {milestone.status !== 'Certified' && <Button size="sm" variant="success" disabled={!canCertify || milestone.completion_pct < 100} title={!canCertify ? 'Certification requires a Manager or Director' : milestone.completion_pct < 100 ? 'Set completion to 100% before certifying' : 'Certify milestone'} onClick={() => handleCertify(milestone)}><ShieldCheck size={13} /> Certify</Button>}
              </div>
            </div>
          })}
          {milestones.length === 0 && <div className="px-6 py-12 text-center"><ClipboardList className="mx-auto text-slate-300" size={26} /><p className="mt-2 text-xs text-slate-500">No milestones have been created for this project.</p></div>}
        </div>
        <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500 sm:px-6"><ShieldCheck size={13} className="text-blue-600" /> Only a Project Manager or Director can certify milestones. Progress updates are logged in the audit trail.</div>
      </Panel>}
    </div>
  )
}
