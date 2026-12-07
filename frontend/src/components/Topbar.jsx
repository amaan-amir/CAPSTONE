import { Bell, ChevronDown, FolderKanban, Menu, ShieldCheck } from 'lucide-react'
import { roles } from '../data/appConfig'
import { useBuildSync } from '../context/BuildSyncContext'

const guidance = {
  'Project Director': 'Full portfolio access · budget & audit oversight',
  'Project Manager': 'Approve within project authority · certify work',
  'Procurement Officer': 'Manage supplier quotes, POs & delivery',
  'Site Engineer': 'Raise material demands · record site inspections',
  Subcontractor: 'Assigned contracts, milestones & payment status',
}

export default function Topbar({ title, openMobileNav }) {
  const { data, activeRole, setActiveRole, activeProjectId, setActiveProjectId } = useBuildSync()
  const project = data.Projects.find((item) => item.project_id === activeProjectId)
  const assignedSubcontractorId = data.Subcontractors[0]?.subcontractor_id
  const visibleProjects = activeRole === 'Subcontractor'
    ? data.Projects.filter((item) => data.Contracts.some(
      (contract) => contract.subcontractor_id === assignedSubcontractorId && contract.project_id === item.project_id,
    ))
    : data.Projects
  const visibleProjectIds = new Set(visibleProjects.map((item) => item.project_id))
  const alertCount = data.Site_Inspections.filter((inspection) =>
    inspection.overall_rating === 'Fail'
      && inspection.reinspection_required
      && (activeRole !== 'Subcontractor' || visibleProjectIds.has(inspection.project_id)),
  ).length
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
      <div className="flex h-[76px] items-center justify-between gap-4 px-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={openMobileNav} aria-label="Open navigation" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><Menu size={20} /></button>
          <div className="min-w-0"><p className="truncate text-xs font-bold uppercase tracking-[.14em] text-slate-500">CAPSTONE · Controls</p><h1 className="mt-0.5 truncate text-[17px] font-bold text-ink">{title}</h1></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <label className="relative hidden min-w-[205px] md:block">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400"><PanelsIcon /></span>
            <select aria-label="Active project" value={activeProjectId} onChange={(event) => setActiveProjectId(event.target.value)} className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-8 text-xs font-semibold text-slate-700 outline-none transition-colors duration-150 focus:border-blue-300 focus:bg-white">
              <option value="all">All projects</option>
              {visibleProjects.map((item) => <option key={item.project_id} value={item.project_id}>{item.project_name}</option>)}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </label>
          <label className="relative hidden lg:block">
            <select aria-label="Switch user role" value={activeRole} onChange={(event) => setActiveRole(event.target.value)} className="max-w-[200px] appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-8 text-xs font-semibold text-navy outline-none focus:border-blue-300">
              {roles.map((role) => <option key={role}>{role}</option>)}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </label>
          <button aria-label={`${alertCount} open alerts`} className="relative rounded-lg border border-slate-200 p-2.5 text-slate-500 transition-colors duration-150 hover:bg-slate-50">
            <Bell size={17} />{alertCount > 0 && <span className="absolute -right-1 -top-1 grid h-[17px] min-w-[17px] place-items-center rounded-full border-2 border-white bg-rose-500 px-1 text-[11px] font-bold text-white">{alertCount}</span>}
          </button>
          <div className="hidden h-8 w-px bg-slate-200 sm:block" />
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-navy"><ShieldCheck size={18} /></span>
            <div className="hidden max-w-[190px] xl:block"><p className="truncate text-[11px] font-bold text-slate-700">{activeRole}</p><p className="truncate text-[11px] text-slate-400">{project?.project_name || 'Portfolio view'}</p></div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-5 py-2 md:hidden">
        <label className="relative max-w-[60%] flex-1">
          <select aria-label="Active project" value={activeProjectId} onChange={(event) => setActiveProjectId(event.target.value)} className="w-full appearance-none truncate bg-transparent pr-5 text-[11px] font-semibold text-slate-700 outline-none">
            <option value="all">All projects</option>{visibleProjects.map((item) => <option key={item.project_id} value={item.project_id}>{item.project_name}</option>)}
          </select><ChevronDown size={12} className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-slate-400" />
        </label>
        <label className="relative">
          <select aria-label="Switch user role" value={activeRole} onChange={(event) => setActiveRole(event.target.value)} className="max-w-[180px] appearance-none bg-transparent pr-5 text-[11px] font-semibold text-navy outline-none">{roles.map((role) => <option key={role}>{role}</option>)}</select>
          <ChevronDown size={12} className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-slate-400" />
        </label>
      </div>
      <div className="sr-only" aria-live="polite">{guidance[activeRole]}</div>
    </header>
  )
}

function PanelsIcon() {
  return <FolderKanban size={15} />
}
