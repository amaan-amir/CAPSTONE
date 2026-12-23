import { KeyRound, LogOut, Menu, Bell, X } from 'lucide-react'
import { useCapstone } from '../context/CapstoneContext'

export default function Topbar({mobileOpen,title,openMobileNav,signOut,changePassword}) {
  const {user,data,visibleProjects,activeProjectId,setActiveProjectId} = useCapstone()
  const alerts = (data['site-inspections']||[]).filter(item=>item.overall_rating==='Fail' && item.reinspection_required).length
  return <header data-bar="" className="sticky top-0 z-20 border-b border-slate-200 bg-white">
    <div className="flex min-h-[76px] flex-wrap items-center gap-3 px-4 py-3 sm:px-7">
      <button data-morph="" aria-expanded={mobileOpen} aria-label="Open navigation" className="p-2 lg:hidden" onClick={openMobileNav}><Menu size={20}/><X size={20}/></button>
      <div className="mr-auto"><p className="text-xs font-semibold tracking-wider text-slate-500">CAPSTONE</p><h1 className="font-bold">{title}</h1></div>
      <select aria-label="Active project" className="order-last w-full rounded-lg border bg-slate-50 p-2 text-sm sm:order-none sm:w-48"
        value={activeProjectId} onChange={e=>setActiveProjectId(e.target.value)}>
        {<option value="all">All projects</option>}
        {visibleProjects.map(p=><option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}
      </select>
      {data['site-inspections'] && <span className="hidden items-center gap-1 text-xs text-slate-600 xl:flex" title="Open alerts"><Bell size={16}/>{alerts}</span>}
      <div><p className="max-w-40 truncate text-sm font-semibold" title={user.full_name}>{user.full_name}</p><p className="text-xs text-slate-600">{user.role}</p></div>
      <button data-anim="expand" aria-label="Change password" className="rounded-lg border p-2" onClick={changePassword}><KeyRound size={16}/></button>
      <button data-anim="expand" aria-label="Log out" className="rounded-lg border p-2" onClick={signOut}><LogOut size={16}/></button>
    </div>
  </header>
}
