import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import { apiRequest } from './data/api'
import Users from './pages/Users'
import { CapstoneProvider, useCapstone } from './context/CapstoneContext'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import Dashboard from './pages/Dashboard'
import ProjectsMilestones from './pages/ProjectsMilestones'
import Procurement from './pages/Procurement'
import ContractorsPayments from './pages/ContractorsPayments'
import BudgetInspections from './pages/BudgetInspections'
import Reports from './pages/Reports'
import AuditLogs from './pages/AuditLogs'
import AdminApp from './admin/AdminApp'

import {navigation} from './data/appConfig'
const dashboards={Admin:Dashboard,'Project Manager':ProjectsMilestones,'Procurement Officer':Procurement,
  'Finance Officer':ContractorsPayments,'Site Engineer':BudgetInspections}

export default function App() {
  const [admin, setAdmin] = useState(null)
  if (location.pathname.startsWith('/admin')) return <AdminApp initialUser={admin}/>
  return <PublicApp onAdminLogin={setAdmin}/>
}

function PublicApp({onAdminLogin}) {
  const [user,setUser] = useState(null)
  const [screen,setScreen] = useState('checking')
  const [message,setMessage] = useState('')
  const open = (mode = "login") => { setMessage(''); setScreen(mode) }
  useEffect(()=>{
    let mounted = true
    // Remove legacy demo credentials. Never read identity from browser storage.
    try { localStorage.removeItem('capstone-accounts'); localStorage.removeItem('buildsync-session') } catch {}
    apiRequest('/auth/me').then(async ({data})=>{
      if (!mounted) return
      if (location.pathname === '/' || data.role === 'Admin') {
        await apiRequest('/auth/logout',{method:'POST'})
        if (mounted) setScreen('landing')
        return
      }
      setUser(data)
      setScreen('product')
    }).catch(error=>{
      if (mounted) {
        const home = location.pathname === '/'
        setScreen(home ? 'landing' : 'login')
        if (error.status!==401) setMessage(home ? 'Could not confirm sign-out. Reload this page to retry.' : error.message)
      }
    })
    return ()=>{ mounted=false }
  },[])
  useEffect(()=>{
    if (!user) return
    const expired = () => {
      setUser(null)
      setMessage('Your session expired. Sign in again.')
      setScreen('login')
    }
    window.addEventListener('session-expired',expired)
    return ()=>window.removeEventListener('session-expired',expired)
  },[user])
  const signOut = async () => {
    try {
      await apiRequest('/auth/logout',{method:'POST'})
      setUser(null)
      history.replaceState(null,'','/')
      open('landing')
    } catch (error) { setMessage(error.message) }
  }
  if (screen==='checking') return <main className="grid min-h-screen place-items-center"><p className="load-status" aria-busy="true">Checking session...</p></main>
  if (screen==='landing') return <>
    {message && <p role="alert" className="bg-rose-50 p-3 text-center text-sm text-rose-800">{message}</p>}
    <LandingPage onSignIn={open}/>
  </>
  if (!user || user.must_change_password || screen==='change') {
    return <LoginPage forced={user?.must_change_password} key={user ? 'change' : screen} mode={user?'change':screen} message={message}
      onMode={open} onBack={user ? (user.must_change_password ? signOut : ()=>open('product')) : ()=>open('landing')}
      onSuccess={data=>{
        if (data?.role === 'Admin') {
          history.replaceState(null,'','/admin')
          onAdminLogin(data)
          return
        }
        setUser(data)
        open('product')
      }} />
  }
  return <CapstoneProvider key={user.user_id} user={user}>
    {message && <p role="alert" className="bg-rose-50 p-3 text-rose-800">{message}</p>}
    <Workspace signOut={signOut} changePassword={()=>open('change')} />
  </CapstoneProvider>
}

function Workspace({signOut,changePassword}) {
  const {loading,loaded,loadError,refresh,activeRole}=useCapstone()
  const route=()=>location.pathname.replace(/^\/+|\/+$/g,'')||'overview'
  const [activePage,selectPage]=useState(route)
  const [collapsed,setCollapsed]=useState(false)
  const [mobileOpen,setMobileOpen]=useState(false)
  function setActivePage(id){
    history.pushState(null,'',id==='overview'?'/':'/'+id)
    selectPage(id)
    window.scrollTo(0,0)
  }
  useEffect(()=>{
    const back=()=>selectPage(route())
    window.addEventListener('popstate',back)
    return ()=>window.removeEventListener('popstate',back)
  },[])
  const page=navigation(activeRole).find(item=>item.id===activePage)
  const Page=({users:Users,reports:Reports,audit:AuditLogs})[activePage] || dashboards[activeRole]

  if (!loaded && (loading || loadError)) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas p-6">
        <section className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-7">
          <p className="text-sm font-bold text-ink">{loading ? 'Connecting to CAPSTONE' : 'CAPSTONE could not load project data'}</p>
          <p className="load-status mt-2 text-sm leading-6 text-slate-600" aria-busy={loading}>{loading ? 'Loading records from the project database…' : loadError}</p>
          {!loading && <button onClick={() => refresh().catch(() => {})} className="mt-5 rounded-lg bg-coral px-4 py-2.5 text-sm font-semibold text-white hover:bg-coral-dark">Retry connection</button>}
        </section>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="flex min-h-screen">
        <Sidebar activePage={activePage} setActivePage={setActivePage} collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onReset={() => refresh().catch(() => {})} />
        <div className="min-w-0 flex-1">
          <Topbar mobileOpen={mobileOpen} signOut={signOut} changePassword={changePassword} title={page?.label||'Access denied'} openMobileNav={() => setMobileOpen(true)} />
          <main data-screen={activePage} className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-7 2xl:px-9">
            {loadError && <div role="alert" className="mb-5 flex items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>Database refresh failed: {loadError}</span><button onClick={() => refresh().catch(() => {})} className="shrink-0 font-semibold">Retry</button></div>}
            {page ? <Page key={activePage} page={activePage} title={page.label} go={setActivePage}/>
              : <section className="error-scene mx-auto mt-16 max-w-md rounded-xl border bg-white p-8 text-center">
                <h2 className="text-xl font-bold">Access denied</h2>
                <p className="my-4 text-sm text-slate-600">This page is unavailable for your role.</p>
                <button className="rounded-lg bg-navy px-4 py-2 text-white" onClick={()=>setActivePage('overview')}>Back to overview</button>
              </section>}
            <footer className="mt-9 flex flex-col justify-between gap-3 border-t border-slate-200/70 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center"><span>CAPSTONE · Procurement and contractor controls</span><button onClick={signOut} className="inline-flex items-center gap-1.5 self-start font-semibold text-navy transition-colors duration-150 hover:text-teal-900 sm:self-auto"><LogOut size={14} /> Sign out</button></footer>
          </main>
        </div>
      </div>
    </div>
  )
}
