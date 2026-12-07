import {
  ChartNoAxesCombined, FileBarChart2, HardHat, LayoutDashboard, Menu, PackageSearch, PanelsTopLeft, RotateCcw, ScrollText,
  X,
} from 'lucide-react'
import { navigation } from '../data/appConfig'
import { useBuildSync } from '../context/BuildSyncContext'

const icons = { LayoutDashboard, PanelsTopLeft, PackageSearch, HardHat, ChartNoAxesCombined, FileBarChart2, ScrollText }

export default function Sidebar({ activePage, setActivePage, collapsed, setCollapsed, mobileOpen, setMobileOpen, onReset }) {
  const { data, activeRole } = useBuildSync()
  const pendingCount = data.Purchase_Requests.filter((item) => item.approval_status === 'Pending').length
  const visibleNavigation = activeRole === 'Subcontractor'
    ? navigation.filter((item) => ['projects', 'contractors'].includes(item.id))
    : navigation
  const groups = [...new Set(visibleNavigation.map((item) => item.group))]
  return (
    <>
      {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[#1A365D] text-white transition-all duration-150 lg:static lg:z-auto ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${collapsed ? 'w-[76px]' : 'w-[258px]'}`}>
        <div className={`flex h-[76px] items-center border-b border-white/10 ${collapsed ? 'justify-center px-3' : 'justify-between px-5'}`}>
          <button className="flex items-center gap-3 text-left" onClick={() => setActivePage('overview')} aria-label="CAPSTONE home">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-coral text-white">
              <span className="text-[17px] font-black tracking-tighter">C</span>
            </span>
            {!collapsed && <span className="leading-tight"><span className="block text-[16px] font-extrabold tracking-wide">CAP<span className="text-teal-200">STONE</span></span><span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[.14em] text-slate-400">Project controls</span></span>}
          </button>
          {!collapsed && <button onClick={() => setCollapsed(true)} aria-label="Collapse sidebar" className="hidden rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:block"><Menu size={17} /></button>}
          {mobileOpen && <button onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 text-slate-300 lg:hidden"><X size={17} /></button>}
        </div>
        <div className="thin-scrollbar flex-1 overflow-y-auto px-3 py-6">
          {groups.map((group) => (
            <div key={group} className="mb-6">
              {!collapsed && <p className="mb-2 px-3 text-xs font-bold uppercase tracking-[.16em] text-slate-500">{group}</p>}
              <nav className="space-y-1">
                {visibleNavigation.filter((item) => item.group === group).map((item) => {
                  const Icon = icons[item.icon]
                  const active = activePage === item.id
                  return (
                    <button key={item.id} title={collapsed ? item.label : undefined} onClick={() => { setActivePage(item.id); setMobileOpen(false) }}
                      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors duration-150 ${active ? 'bg-white/10 font-semibold text-white' : 'text-slate-300 hover:bg-white/[.07] hover:text-white'} ${collapsed ? 'justify-center' : ''}`}>
                      <Icon size={18} strokeWidth={active ? 2.1 : 1.8} className={active ? 'text-teal-200' : 'text-slate-400 group-hover:text-slate-200'} />
                      {!collapsed && <span className="flex-1">{item.label}</span>}
                      {!collapsed && item.id === 'procurement' && pendingCount > 0 && <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-xs font-bold text-amber-200">{pendingCount}</span>}
                    </button>
                  )
                })}
              </nav>
            </div>
          ))}
        </div>
        <div className="border-t border-white/10 p-3">
          <button onClick={onReset} title={collapsed ? 'Refresh database data' : undefined} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-slate-400 transition-colors duration-150 hover:bg-white/10 hover:text-white ${collapsed ? 'justify-center' : ''}`}>
            <RotateCcw size={16} />{!collapsed && <span>Refresh database data</span>}
          </button>
          {collapsed && <button onClick={() => setCollapsed(false)} aria-label="Expand sidebar" className="mt-1 flex w-full justify-center rounded-xl py-2 text-slate-400 hover:bg-white/10"><Menu size={17} /></button>}
          {!collapsed && <div className="mt-3 rounded-lg bg-white/[.06] px-3 py-3"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400" /><span className="text-[11px] font-medium text-slate-300">Database connected</span></div><p className="mt-1.5 text-xs text-slate-400">Changes are saved to SQL Server</p></div>}
        </div>
      </aside>
    </>
  )
}
