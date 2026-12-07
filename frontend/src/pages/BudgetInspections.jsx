import { useMemo, useState } from 'react'
import { AlertOctagon, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, ClipboardCheck, FileWarning, HardHat, Plus, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { useBuildSync, formatMoney } from '../context/BuildSyncContext'
import { Panel, SectionHeading, Button, ProgressBar, inputClass } from '../components/Ui'
import Badge from '../components/Badge'
import Modal from '../components/Modal'

const inspectionTypes = ['Safety', 'Structural', 'Quality']
const ratings = ['Pass', 'Conditional', 'Fail']

export default function BudgetInspections() {
  const { data, activeRole, activeProjectId, addInspection, updateRecord } = useBuildSync()
  const [form, setForm] = useState({ contract_id: '', inspection_type: 'Safety', violations_found: 0, overall_rating: 'Pass', reinspection_required: false })
  const [notice, setNotice] = useState('')
  const [allocationToEdit, setAllocationToEdit] = useState(null)
  const [newAllocation, setNewAllocation] = useState('')
  const projectIds = activeProjectId === 'all' ? data.Projects.map((item) => item.project_id) : [activeProjectId]
  const allocations = useMemo(() => data.Budget_Allocations.filter((item) => projectIds.includes(item.project_id)), [data.Budget_Allocations, activeProjectId])
  const inspections = data.Site_Inspections.filter((item) => projectIds.includes(item.project_id))
  const projects = data.Projects.filter((item) => projectIds.includes(item.project_id))
  const inspectionProjectId = activeProjectId === 'all' ? projects[0]?.project_id : activeProjectId
  const projectContracts = data.Contracts.filter((item) => item.project_id === inspectionProjectId)
  const allocated = allocations.reduce((sum, item) => sum + item.allocated_amount, 0)
  const spent = allocations.reduce((sum, item) => sum + item.spent_to_date, 0)
  const committed = allocations.reduce((sum, item) => sum + item.committed_amount, 0)
  const variance = allocations.reduce((sum, item) => sum + item.variance, 0)
  const stopWork = inspections.filter((item) => item.overall_rating === 'Fail' && item.reinspection_required)
  const canEditBudget = activeRole === 'Project Director'
  const canInspect = ['Site Engineer', 'Project Manager', 'Project Director'].includes(activeRole)

  const submitInspection = async (event) => {
    event.preventDefault()
    if (!canInspect) return
    const projectId = activeProjectId === 'all' ? projects[0]?.project_id : activeProjectId
    if (!projects.length || !projectId) {
      setNotice('Create or select a project before recording an inspection.')
      return
    }
    const fail = form.overall_rating === 'Fail'
    try {
      await addInspection({
        project_id: projectId,
        contract_id: form.contract_id || null,
        inspector_name: activeRole === 'Site Engineer' ? 'Site Engineer' : activeRole,
        inspection_date: new Date().toISOString().slice(0, 10),
        inspection_type: form.inspection_type,
        violations_found: Number(form.violations_found),
        overall_rating: form.overall_rating,
        reinspection_required: fail || Boolean(form.reinspection_required),
      })
      setNotice(fail ? 'STOP-WORK ALERT logged. Reinspection is required before work resumes.' : 'Inspection recorded and audit logged.')
      setForm({ contract_id: '', inspection_type: 'Safety', violations_found: 0, overall_rating: 'Pass', reinspection_required: false })
    } catch (error) {
      setNotice(error.message)
    }
  }
  const saveAllocation = async (event) => {
    event.preventDefault()
    if (!allocationToEdit || !canEditBudget) return
    const amount = Number(newAllocation)
    if (amount < allocationToEdit.spent_to_date + allocationToEdit.committed_amount) {
      setNotice('Allocation cannot be set below spent plus committed value.')
      return
    }
    try {
      await updateRecord('Budget_Allocations', 'allocation_id', allocationToEdit.allocation_id, { allocated_amount: amount })
      setAllocationToEdit(null)
      setNotice('Allocation adjusted. Budget variance has been recalculated and audited.')
    } catch (error) {
      setNotice(error.message)
    }
  }
  const openAllocationEditor = (item) => {
    setAllocationToEdit(item)
    setNewAllocation(String(item.allocated_amount))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-slate-500">Project controls</p><h2 className="mt-1 text-xl font-bold tracking-tight text-ink">Budget & site HSE</h2><p className="mt-1 text-sm leading-6 text-slate-600">Review category spend and commitments, then record site inspections.</p></div>
        <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500"><ShieldAlert size={14} className="text-rose-500" /> Stop-work escalation active</span>
      </div>
      {notice && <div role="status" className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${notice.startsWith('STOP-WORK') ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-blue-100 bg-blue-50 text-blue-800'}`}><AlertTriangle size={14} />{notice}<button onClick={() => setNotice('')} className="ml-auto">×</button></div>}

      {stopWork.length > 0 && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-600 text-white"><AlertOctagon size={20} /></span><div><p className="text-xs font-extrabold uppercase tracking-wide text-rose-800">Stop-work alert · {stopWork.length} failed inspection{stopWork.length === 1 ? '' : 's'}</p><p className="mt-1 text-xs leading-4 text-rose-700">{stopWork.map((item) => `${item.inspection_type}: ${item.violations_found} violation(s) · ${data.Projects.find((p) => p.project_id === item.project_id)?.project_name}`).join('  |  ')}</p><p className="mt-1 text-[11px] text-rose-600">Reinspection required before affected works can resume.</p></div></div>
        <span className="shrink-0 rounded-lg bg-white/70 px-3 py-2 text-xs font-bold text-rose-700">Escalated to Project Director</span>
      </div>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <BudgetStat label="Total allocation" value={formatMoney(allocated, true)} icon={SlidersHorizontal} />
        <BudgetStat label="Spent to date" value={formatMoney(spent, true)} icon={ArrowDownRight} tone="blue" />
        <BudgetStat label="Committed" value={formatMoney(committed, true)} icon={ArrowUpRight} tone="amber" />
        <BudgetStat label="Remaining variance" value={formatMoney(variance, true)} icon={CheckCircle2} tone={variance < allocated * .1 ? 'red' : 'green'} />
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6"><SectionHeading eyebrow="Cost control" title="Budget allocations matrix" /><div className="text-xs text-slate-400">Variance = allocated − spent − committed</div></div>
        <div className="overflow-x-auto px-5 pb-5 sm:px-6">
          <table className="w-full min-w-[790px] text-left"><thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400"><th className="py-3">Project / Cost category</th><th className="py-3">Allocated</th><th className="py-3">Spent to date</th><th className="py-3">Committed</th><th className="py-3">Variance</th><th className="py-3">Consumption</th><th className="py-3 text-right">Control</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{projects.map((project) => <ProjectAllocationRows key={project.project_id} project={project} allocations={allocations.filter((item) => item.project_id === project.project_id)} canEdit={canEditBudget} onEdit={openAllocationEditor} />)}</tbody>
            <tfoot><tr className="border-t-2 border-slate-200 text-xs font-bold text-slate-700"><td className="py-3">Portfolio total</td><td>{formatMoney(allocated, true)}</td><td>{formatMoney(spent, true)}</td><td>{formatMoney(committed, true)}</td><td className={variance / (allocated || 1) < .1 ? 'text-rose-600' : 'text-emerald-700'}>{formatMoney(variance, true)}</td><td>{allocated ? Math.round((spent + committed) / allocated * 100) : 0}% utilized</td><td /></tr></tfoot>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
        <Panel className="overflow-hidden">
          <div className="px-5 pt-5 sm:px-6"><SectionHeading eyebrow="Field assurance" title="Site inspection log" icon={HardHat} /></div>
          <div className="overflow-x-auto px-5 pb-5 sm:px-6">
            <table className="w-full min-w-[650px] text-left"><thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400"><th className="py-3">Inspection</th><th className="py-3">Project</th><th className="py-3">Type</th><th className="py-3">Violations</th><th className="py-3">Result</th><th className="py-3">Reinspection</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{inspections.map((item) => <tr key={item.inspection_id} className="hover:bg-slate-50/60">
                <td className="py-3.5"><p className="text-[11px] font-bold text-slate-700">{item.inspection_id}</p><p className="mt-1 text-[11px] text-slate-400">{item.inspection_date} · {item.inspector_name}</p></td>
                <td className="py-3.5 max-w-[130px] truncate text-xs text-slate-600">{data.Projects.find((project) => project.project_id === item.project_id)?.project_name}</td>
                <td className="py-3.5 text-xs text-slate-600">{item.inspection_type}</td>
                <td className="py-3.5 text-[11px] font-bold text-slate-700">{item.violations_found}</td>
                <td className="py-3.5"><Badge>{item.overall_rating}</Badge></td>
                <td className="py-3.5">{item.reinspection_required ? <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600"><FileWarning size={12} /> Required</span> : <span className="text-xs text-slate-400">No</span>}</td>
              </tr>)}</tbody>
            </table>
            {!inspections.length && <p className="py-8 text-center text-xs text-slate-400">No inspection records in this view.</p>}
          </div>
        </Panel>
        <Panel className="p-5 sm:p-6">
          <SectionHeading eyebrow="Daily site control" title="Log an inspection" icon={ClipboardCheck} />
          {canInspect ? <form onSubmit={submitInspection} className="space-y-3">
            <FormRow label="Related contract (optional)"><select className={inputClass} value={form.contract_id} onChange={(event) => setForm({ ...form, contract_id: event.target.value })}><option value="">Unassigned / whole project</option>{projectContracts.map((item) => <option key={item.contract_id} value={item.contract_id}>{item.contract_id} · {item.subcontractor_name}</option>)}</select></FormRow>
            <FormRow label="Inspection type"><select className={inputClass} value={form.inspection_type} onChange={(event) => setForm({ ...form, inspection_type: event.target.value })}>{inspectionTypes.map((item) => <option key={item}>{item}</option>)}</select></FormRow>
            <div className="grid grid-cols-2 gap-3">
              <FormRow label="Violations found"><input type="number" min="0" required value={form.violations_found} onChange={(event) => setForm({ ...form, violations_found: event.target.value })} className={inputClass} /></FormRow>
              <FormRow label="Overall rating"><select className={inputClass} value={form.overall_rating} onChange={(event) => setForm({ ...form, overall_rating: event.target.value })}>{ratings.map((item) => <option key={item}>{item}</option>)}</select></FormRow>
            </div>
            <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-4 text-slate-600"><input type="checkbox" checked={form.reinspection_required} onChange={(event) => setForm({ ...form, reinspection_required: event.target.checked })} className="mt-0.5 accent-blue-700" /><span><strong>Reinspection required</strong><br />A failed result automatically activates stop-work escalation.</span></label>
            <Button className="w-full" type="submit"><Plus size={14} /> Record inspection</Button>
            <p className="text-center text-[11px] text-slate-400">Site Engineer, Manager and Director roles can record inspections.</p>
          </form> : <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4"><p className="text-xs font-bold text-slate-700">Inspection entry is role restricted</p><p className="mt-1.5 text-xs leading-4 text-slate-500">Switch to Site Engineer, Project Manager or Project Director to log a site inspection. Your current role is {activeRole}.</p></div>}
        </Panel>
      </div>

      <Modal open={Boolean(allocationToEdit)} onClose={() => setAllocationToEdit(null)} title="Adjust budget allocation" description={allocationToEdit ? `${data.Projects.find((item) => item.project_id === allocationToEdit.project_id)?.project_name} · ${allocationToEdit.cost_category}` : ''}>
        {allocationToEdit && <form onSubmit={saveAllocation} className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3"><Stat label="Spent to date" value={formatMoney(allocationToEdit.spent_to_date)} /><Stat label="Committed" value={formatMoney(allocationToEdit.committed_amount)} /></div>
          <label className="block text-xs font-semibold text-slate-600">Revised allocation (PKR)<input required type="number" min={allocationToEdit.spent_to_date + allocationToEdit.committed_amount} value={newAllocation} onChange={(event) => setNewAllocation(event.target.value)} className={`${inputClass} mt-1.5`} /></label>
          <p className="text-xs text-slate-500">Only the Project Director can adjust the approved budget. Variance is recalculated from actual spend and commitments.</p>
          <div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setAllocationToEdit(null)}>Cancel</Button><Button type="submit"><SlidersHorizontal size={13} /> Save allocation</Button></div>
        </form>}
      </Modal>
    </div>
  )
}

function ProjectAllocationRows({ project, allocations, canEdit, onEdit }) {
  return allocations.map((item) => {
    const used = item.spent_to_date + item.committed_amount
    const rate = item.allocated_amount ? used / item.allocated_amount * 100 : 0
    return <tr key={item.allocation_id} className="hover:bg-slate-50/60">
      <td className="py-3.5"><p className="text-xs font-semibold text-slate-700">{project.project_name}</p><p className="mt-1 text-[11px] text-slate-400">{item.cost_category}</p></td>
      <td className="py-3.5 text-xs font-medium text-slate-600">{formatMoney(item.allocated_amount, true)}</td>
      <td className="py-3.5 text-xs text-slate-600">{formatMoney(item.spent_to_date, true)}</td>
      <td className="py-3.5 text-xs text-slate-600">{formatMoney(item.committed_amount, true)}</td>
      <td className={`py-3.5 text-xs font-bold ${item.variance / (item.allocated_amount || 1) < .1 ? 'text-rose-600' : 'text-emerald-700'}`}>{formatMoney(item.variance, true)}</td>
      <td className="w-[18%] py-3.5"><div className="flex justify-between text-[11px] text-slate-500"><span>{Math.round(rate)}%</span><span>{rate > 90 ? 'At risk' : 'On track'}</span></div><ProgressBar value={rate} color={rate > 90 ? 'bg-rose-500' : rate > 75 ? 'bg-amber-500' : 'bg-blue-600'} height="h-1.5" /></td>
      <td className="py-3.5 text-right">{canEdit ? <button onClick={() => onEdit(item)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">Adjust</button> : <span className="text-[11px] text-slate-300">Director only</span>}</td>
    </tr>
  })
}

function BudgetStat({ label, value, icon: Icon, tone = 'slate' }) {
  const toneClass = tone === 'blue' ? 'bg-blue-50 text-blue-700' : tone === 'amber' ? 'bg-amber-50 text-amber-700' : tone === 'red' ? 'bg-rose-50 text-rose-700' : tone === 'green' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
  return <div className="rounded-xl border border-slate-200/90 bg-white p-4"><div className="flex items-start justify-between"><p className="text-xs font-semibold text-slate-500">{label}</p><span className={`grid h-7 w-7 place-items-center rounded-lg ${toneClass}`}><Icon size={14} /></span></div><p className="mt-2 text-lg font-extrabold text-ink">{value}</p></div>
}

function FormRow({ label, children }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}<span className="mt-1.5 block">{children}</span></label>
}

function Stat({ label, value }) {
  return <div><p className="text-[11px] text-slate-400">{label}</p><p className="mt-1 text-xs font-bold text-slate-700">{value}</p></div>
}
