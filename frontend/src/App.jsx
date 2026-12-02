import { useState } from 'react'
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
import AuditLogs from './pages/AuditLogs'

const pageMap = {
  overview: { title: 'Executive overview', component: Dashboard },
  projects: { title: 'Projects & milestones', component: ProjectsMilestones },
  procurement: { title: 'Procurement pipeline', component: Procurement },
  contractors: { title: 'Contractors & payments', component: ContractorsPayments },
  budget: { title: 'Budget & site HSE', component: BudgetInspections },
  audit: { title: 'Audit trail', component: AuditLogs },
}

const SESSION_KEY = 'buildsync-demo-session'

function readDemoSession() {
  try {
    return localStorage.getItem(SESSION_KEY) === 'signed-in'
  } catch (error) {
    console.error('Unable to read BuildSync demo session.', error)
    return false
  }
}

export default function App() {
  const { resetDemo } = useBuildSync()
  const [entryScreen, setEntryScreen] = useState(() => readDemoSession() ? 'product' : 'landing')
  const [activePage, setActivePage] = useState('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const page = pageMap[activePage] || pageMap.overview
  const Page = page.component

  const signIn = () => {
    try {
      localStorage.setItem(SESSION_KEY, 'signed-in')
      setEntryScreen('product')
      return true
    } catch (error) {
      console.error('Unable to save BuildSync demo session.', error)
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

  const reset = () => {
    if (window.confirm('Reset all BuildSync data to the original demo dataset? This cannot be undone.')) {
      resetDemo()
      setActivePage('overview')
    }
  }

  if (entryScreen === 'landing') {
    return <LandingPage onSignIn={() => setEntryScreen('login')} />
  }

  if (entryScreen === 'login') {
    return <LoginPage onBack={() => setEntryScreen('landing')} onSignIn={signIn} />
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="flex min-h-screen">
        <Sidebar activePage={activePage} setActivePage={setActivePage} collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onReset={reset} />
        <div className="min-w-0 flex-1">
          <Topbar title={page.title} openMobileNav={() => setMobileOpen(true)} />
          <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-7 2xl:px-9">
            <Page setActivePage={setActivePage} />
            <footer className="mt-9 flex flex-col justify-between gap-3 border-t border-slate-200/70 pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center"><span>BuildSync · Procurement and contractor controls</span><span>Demo data is stored in this browser.</span><button onClick={signOut} className="inline-flex items-center gap-1.5 self-start font-semibold text-navy transition-colors duration-150 hover:text-teal-900 sm:self-auto"><LogOut size={14} /> Sign out</button></footer>
          </main>
        </div>
      </div>
    </div>
  )
}
