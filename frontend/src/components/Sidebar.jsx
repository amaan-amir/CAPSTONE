import {Mark} from './Ui'
import {
  ChevronLeft, ChartNoAxesCombined, FileBarChart2, HardHat, LayoutDashboard, PackageSearch, PanelsTopLeft, RotateCcw, ScrollText,
  Users, X,
} from 'lucide-react'
import { navigation } from '../data/appConfig'
import { useCapstone } from '../context/CapstoneContext'

const icons = { Users, LayoutDashboard, PanelsTopLeft, PackageSearch, HardHat, ChartNoAxesCombined, FileBarChart2, ScrollText }

export default function Sidebar({ activePage, setActivePage, collapsed, setCollapsed, mobileOpen, setMobileOpen, onReset }) {
  const { activeRole } = useCapstone()
  const visibleNavigation = navigation(activeRole)
  const groups = [...new Set(visibleNavigation.map((item) => item.group))]
  return (
    <>
      {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" />}
      <aside data-rail="" className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-navy text-white transition-all duration-150 lg:sticky lg:top-0 lg:h-screen lg:z-auto shrink-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${collapsed ? 'w-[76px]' : 'w-[252px]'}`}>
        <div className={`flex h-[76px] items-center border-b border-white/10 ${collapsed ? 'flex-col justify-center px-3' : 'justify-between px-5'}`}>
          <button className="flex items-center gap-3 text-left" onClick={() => setActivePage('overview')} aria-label="CAPSTONE home">
            <Mark/>
            {!collapsed && <span className="leading-tight"><span className="block text-base font-extrabold tracking-wide">CAP<span className="brand-suffix">STONE</span></span><span className="mt-0.5 block text-xs font-semibold uppercase tracking-[.14em] text-slate-400">Project controls</span></span>}
          </button>
          <button onClick={() => setCollapsed(!collapsed)} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"} className="hidden rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:block"><ChevronLeft data-chevron={collapsed} size={17} /></button>
          {mobileOpen && <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 text-slate-300 lg:hidden"><X size={17} /></button>}
        </div>
        <div data-selection="sidebar" className="thin-scrollbar flex-1 overflow-y-auto px-3 py-6">
          {groups.map((group) => (
            <div key={group} className="mb-6">
              {!collapsed && <p className="mb-2 px-3 text-xs font-bold uppercase tracking-[.16em] text-slate-500">{group}</p>}
              <nav className="space-y-1">
                {visibleNavigation.filter((item) => item.group === group).map((item) => {
                  const Icon = icons[item.icon]
                  const active = activePage === item.id
                  return (
                    <button data-anim={active ? "hop" : "brackets"} aria-current={active ? "page" : undefined} key={item.id} aria-label={item.label} title={collapsed ? item.label : undefined} onClick={() => { setActivePage(item.id); setMobileOpen(false) }}
                      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-150 ${active ? 'nav-current bg-white/10 font-semibold text-white' : 'text-slate-300 hover:bg-white/[.07] hover:text-white'} ${collapsed ? 'justify-center' : ''}`}>
                      <Icon size={18} strokeWidth={active ? 2.1 : 1.8} className={active ? 'text-teal-200' : 'text-slate-400 group-hover:text-slate-200'} />
                      {!collapsed && <span className="flex-1">{item.label}</span>}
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
          {!collapsed && <div className="mt-3 rounded-lg bg-white/[.06] px-3 py-3"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400" /><span className="text-xs font-medium text-slate-300">Database connected</span></div><p className="mt-1.5 text-xs text-slate-400">Changes are saved to SQL Server</p></div>}
        </div>
      </aside>
    </>
  )
}
