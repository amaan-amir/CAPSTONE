import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import { useBuildSync } from './context/BuildSyncContext'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import Dashboard from './pages/Dashboard'
import ProjectsMilestones from './pages/ProjectsMilestones'
import Procurement from './pages/Procurement'
import ContractorsPayments from './pages/ContractorsPayments'
import BudgetInspections from './pages/BudgetInspections'
import Reports from './pages/Reports'
import AuditLogs from './pages/AuditLogs'

const pageMap = {
  overview: { title: 'Executive overview', component: Dashboard },
  projects: { title: 'Projects & milestones', component: ProjectsMilestones },
  procurement: { title: 'Procurement pipeline', component: Procurement },
  contractors: { title: 'Contractors & payments', component: ContractorsPayments },
  budget: { title: 'Budget & site HSE', component: BudgetInspections },
  reports: { title: 'Change reports', component: Reports },
  audit: { title: 'Audit trail', component: AuditLogs },
}

const SESSION_KEY = 'buildsync-session'

function readSession() {
  try {
    return Boolean(localStorage.getItem(SESSION_KEY))
  } catch (error) {
    console.error('Unable to read BuildSync session.', error)
    return false
  }
}

export default function App() {
  const { resetDemo, loading, loaded, loadError, refresh, actionError, clearActionError, activeRole, setActiveRole } = useBuildSync()
  const [entryScreen, setEntryScreen] = useState(() => readSession() ? 'product' : 'landing')
  const [activePage, setActivePage] = useState('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const page = pageMap[activePage] || pageMap.overview
  const Page = page.component

  useEffect(() => {
    if (activeRole === 'Subcontractor' && !['projects', 'contractors'].includes(activePage)) {
      setActivePage('contractors')
    }
  }, [activeRole, activePage])

  const signIn = (role) => {
    try {
      localStorage.setItem(SESSION_KEY, role || 'Project Director')
      if (role) setActiveRole(role)
      setEntryScreen('product')
      return true
    } catch (error) {
      console.error('Unable to save BuildSync session.', error)
      return false
    }
  }

  const signOut = () => {
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch (error) {
      console.error('Unable to clear BuildSync demo session.', error)
    }
    setEntryScreen('landing')
    setActivePage('overview')
  }

  if (entryScreen === 'landing') {
    return <LandingPage onSignIn={() => setEntryScreen('login')} />
  }

  if (entryScreen === 'login') {
    return <LoginPage onBack={() => setEntryScreen('landing')} onSignIn={signIn} />
  }

  if (!loaded && (loading || loadError)) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas p-6">
        <section className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-7">
          <p className="text-sm font-bold text-ink">{loading ? 'Connecting to CAPSTONE' : 'CAPSTONE could not load project data'}</p>
          <p className="mt-2 text-sm leading-6 text-slate-600">{loading ? 'Loading records from the project database…' : loadError}</p>
          {!loading && <button onClick={() => refresh().catch(() => {})} className="mt-5 rounded-lg bg-coral px-4 py-2.5 text-sm font-semibold text-white hover:bg-coral-dark">Retry connection</button>}
        </section>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="flex min-h-screen">
        <Sidebar activePage={activePage} setActivePage={setActivePage} collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onReset={() => resetDemo().catch(() => {})} />
        <div className="min-w-0 flex-1">
          <Topbar title={page.title} openMobileNav={() => setMobileOpen(true)} />
          <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-7 2xl:px-9">
            {loadError && <div role="alert" className="mb-5 flex items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>Database refresh failed: {loadError}</span><button onClick={() => refresh().catch(() => {})} className="shrink-0 font-semibold">Retry</button></div>}
            {actionError && <div role="alert" className="mb-5 flex items-start justify-between gap-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{actionError}</span><button aria-label="Dismiss error" onClick={clearActionError} className="font-bold">×</button></div>}
            <Page setActivePage={setActivePage} />
            <footer className="mt-9 flex flex-col justify-between gap-3 border-t border-slate-200/70 pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center"><span>CAPSTONE · Procurement and contractor controls</span><span>Project data is read from the database.</span><button onClick={signOut} className="inline-flex items-center gap-1.5 self-start font-semibold text-navy transition-colors duration-150 hover:text-teal-900 sm:self-auto"><LogOut size={14} /> Sign out</button></footer>
          </main>
        </div>
      </div>
    </div>
  )
}
