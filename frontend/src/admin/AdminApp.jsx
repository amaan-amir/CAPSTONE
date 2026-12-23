import {Mark} from '../components/Ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Database, History, KeyRound, LayoutDashboard, LogOut, Menu, ShieldCheck, Users as UsersIcon, X } from 'lucide-react'
import { apiRequest } from '../data/api'
import { ADMIN_NAV, TABLE_META } from './adminConfig'
import AdminLogin from './AdminLogin'
import AdminDashboard from './AdminDashboard'
import DataManager from './DataManager'
import ChangeHistory from './ChangeHistory'
import AdminUsers from './AdminUsers'
import LoginPage from '../pages/LoginPage'

const IDLE_MS = 30 * 60 * 1000

export default function AdminApp({ initialUser = null }) {
  const [user, setUser] = useState(initialUser)
  const [screen, setScreen] = useState(initialUser ? (initialUser.must_change_password ? 'change' : 'portal') : 'checking') // 'checking' | 'login' | 'change' | 'portal' | 'denied'
  const [message, setMessage] = useState('')
  const [path, setPath] = useState(() => location.pathname + location.search)
  const [mobileNav, setMobileNav] = useState(false)
  const [toasts, setToasts] = useState([])
  const idleTimer = useRef(null)

  const toast = useCallback((text, type = 'info') => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t, { id, text, type }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500)
  }, [])

  const go = useCallback((nextPath) => {
    history.pushState(null, '', nextPath)
    setPath(nextPath)
    setMobileNav(false)
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    const onPop = () => setPath(location.pathname + location.search)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const restore = event => {
      if (event.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  useEffect(() => {
    // Only a login completed in this document can open the portal.
    if (initialUser) return
    let mounted = true
    const loginRoute = location.pathname === '/admin/login'
    async function requireLogin() {
      try {
        const { data } = await apiRequest('/auth/me')
        if (!mounted) return
        if (data.role === 'Admin') {
          await apiRequest('/admin/auth/logout', { method: 'POST' })
        } else if (!loginRoute) {
          setScreen('denied')
          return
        }
      } catch (err) {
        if (mounted && err.status !== 401) setMessage(err.message)
      }
      if (!mounted) return
      history.replaceState(null, '', '/admin/login')
      setPath('/admin/login')
      setScreen('login')
    }
    requireLogin()
    return () => { mounted = false }
  }, [initialUser])

  // Idle session timeout & API 401 listener
  useEffect(() => {
    if (screen !== 'portal') return
    const resetIdle = () => {
      clearTimeout(idleTimer.current)
      idleTimer.current = setTimeout(() => {
        setUser(null)
        setMessage('Your admin session timed out after 30 minutes of inactivity. Please sign in again.')
        history.replaceState(null, '', '/admin/login')
        setPath('/admin/login')
        setScreen('login')
      }, IDLE_MS)
    }
    const onExpired = () => {
      setUser(null)
      setMessage('Your admin session expired or timed out. Please sign in again.')
      history.replaceState(null, '', '/admin/login')
      setPath('/admin/login')
      setScreen('login')
    }
    const events = ['mousemove', 'keydown', 'click', 'scroll']
    events.forEach(ev => window.addEventListener(ev, resetIdle, { passive: true }))
    window.addEventListener('session-expired', onExpired)
    resetIdle()
    return () => {
      clearTimeout(idleTimer.current)
      events.forEach(ev => window.removeEventListener(ev, resetIdle))
      window.removeEventListener('session-expired', onExpired)
    }
  }, [screen])

  const signOut = async () => {
    try {
      await apiRequest('/admin/auth/logout', { method: 'POST' })
    } catch {}
    setUser(null)
    setMessage('')
    history.replaceState(null, '', '/admin/login')
    setPath('/admin/login')
    setScreen('login')
  }

  if (screen === 'checking') {
    return <main className="grid min-h-screen place-items-center bg-canvas"><p className="load-status" aria-busy="true">Verifying Admin session...</p></main>
  }

  if (screen === 'denied') {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas p-6">
        <section className="error-scene max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-2xl font-bold text-ink">Access denied</h1>
          <p className="mt-2 text-sm text-slate-600">This workspace requires an Admin account.</p>
          <a href="/" className="mt-5 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white">Return to CAPSTONE</a>
        </section>
      </main>
    )
  }

  if (screen === 'login') {
    return (
      <AdminLogin
        message={message}
        onSuccess={data => {
          setUser(data)
          setMessage('')
          history.replaceState(null, '', '/admin')
          setPath('/admin')
          setScreen(data.must_change_password ? 'change' : 'portal')
        }}
      />
    )
  }

  if (screen === 'change') {
    return (
      <LoginPage
        mode="change"
        forced={user?.must_change_password}
        onBack={user?.must_change_password ? signOut : () => setScreen('portal')}
        onSuccess={data => {
          setUser(data)
          setScreen('portal')
        }}
      />
    )
  }

  const [pathname, search = ''] = path.split('?')
  const clean = pathname.replace(/\/+$/, '') || '/admin'
  const queryParams = Object.fromEntries(new URLSearchParams(search))

  let content
  let title = 'Admin Dashboard'
  if (clean === '/admin') {
    content = <AdminDashboard userId={user.user_id} go={go} />
  } else if (clean === '/admin/history') {
    title = 'Change History'
    content = <ChangeHistory go={go} initialParams={queryParams} />
  } else if (clean === '/admin/users') {
    title = 'User Management'
    content = <AdminUsers currentUser={user} toast={toast} />
  } else if (clean.startsWith('/admin/data/')) {
    const tbl = clean.slice('/admin/data/'.length)
    if (TABLE_META[tbl]) {
      title = TABLE_META[tbl].label
      content = <DataManager key={tbl} table={tbl} go={go} toast={toast} />
    } else {
      title = 'Not found'
      content = <div className="error-scene rounded-xl border bg-white p-8 text-center">Table not found. Choose another table from the sidebar.</div>
    }
  } else {
    content = <AdminDashboard userId={user.user_id} go={go} />
  }

  const groups = ADMIN_NAV.reduce((acc, item) => {
    ;(acc[item.group] ||= []).push(item)
    return acc
  }, {})

  const navContent = (
    <div data-rail="" className="flex h-full flex-col border-r border-slate-200 bg-white text-slate-700">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5 text-base font-bold text-navy">
          <Mark/>
          <span>CAP<span className="brand-suffix">STONE</span></span>
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">Admin</span>
        </div>
        <button aria-label="Close navigation" className="lg:hidden text-slate-500" onClick={() => setMobileNav(false)}><X size={18} /></button>
      </div>
      <nav data-selection="sidebar" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 text-xs">
        {Object.entries(groups).map(([grp, items]) => (
          <div key={grp}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">{grp}</p>
            <div className="space-y-0.5">
              {items.map(item => {
                const active = clean === item.path
                const Icon = item.id === 'dashboard' ? LayoutDashboard : item.id === 'history' ? History : item.id === 'user-management' ? UsersIcon : Database
                return (
                  <button
                    key={item.id} aria-current={active?"page":undefined} data-anim={active?"hop":"brackets"}
                    onClick={() => go(item.path)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium transition ${active ? 'bg-navy text-white font-semibold shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-navy'}`}
                  >
                    <Icon size={15} className={active ? 'text-amber-400' : 'text-slate-400'} />
                    <span className="truncate">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-200 bg-slate-50/70 p-3 text-xs">
        <p className="truncate font-semibold text-ink">{user?.full_name}</p>
        <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-canvas">
      <div className="flex min-h-screen">
        <aside className="admin-rail hidden w-64 shrink-0 lg:block">{navContent}</aside>
        {mobileNav && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="w-64">{navContent}</div>
            <div className="flex-1 bg-black/40" onClick={() => setMobileNav(false)} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header data-bar="" className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
            <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <button data-morph="" aria-label="Open navigation" aria-expanded={mobileNav} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileNav(true)}>
                  <Menu size={20} /><X size={20} />
                </button>
                <h1 className="text-lg font-bold text-ink">{title}</h1>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="bar-person"><strong>{user.full_name}</strong><span>{user.role}</span></div>
                <button aria-label="Change password" onClick={() => setScreen('change')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50">
                  <KeyRound size={14} /> <span className="hidden md:inline">Change password</span>
                </button>
                <button aria-label="Sign out" onClick={signOut} className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 font-semibold text-white hover:bg-blue-900">
                  <LogOut size={14} /> <span className="hidden md:inline">Sign out</span>
                </button>
              </div>
            </div>
          </header>

          <main data-screen={clean} className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-7">
            {content}
          </main>
        </div>
      </div>

      {/* Toasts */}
      <div className="toast-stack fixed bottom-4 right-4 z-50 space-y-2">
        {toasts.map(t => (
          <div
            key={t.id}
            role="status"
            className={`rounded-lg px-4 py-3 text-sm font-semibold shadow-lg ${t.type === 'error' ? 'bg-rose-700 text-white' : t.type === 'success' ? 'bg-emerald-700 text-white' : 'bg-navy text-white'}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  )
}
