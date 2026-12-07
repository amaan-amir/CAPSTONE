import { useState } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, ShieldCheck, User, UserCog } from 'lucide-react'

const userRoles = [
  { role: 'Project Manager', email: 'ayesha.rahman@buildsync.pk', hint: 'Approve within authority · certify milestones' },
  { role: 'Procurement Officer', email: 'procurement@buildsync.pk', hint: 'Compare vendor quotes · issue purchase orders' },
  { role: 'Site Engineer', email: 'site.engineer@buildsync.pk', hint: 'Raise demand lists · log site HSE inspections' },
  { role: 'Subcontractor', email: 'ops@apexcivil.pk', hint: 'View assigned contracts, milestones & payments' },
]

export default function LoginPage({ onBack, onSignIn }) {
  const [accountType, setAccountType] = useState('admin')
  const [selectedUserRole, setSelectedUserRole] = useState(userRoles[0].role)
  const [email, setEmail] = useState('imran.khalid@buildsync.pk')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const switchAccountType = (type) => {
    setAccountType(type)
    setError('')
    if (type === 'admin') {
      setEmail('imran.khalid@buildsync.pk')
    } else {
      const match = userRoles.find((item) => item.role === selectedUserRole) || userRoles[0]
      setEmail(match.email)
    }
  }

  const handleUserRoleChange = (role) => {
    setSelectedUserRole(role)
    const match = userRoles.find((item) => item.role === role)
    if (match) setEmail(match.email)
  }

  const submit = (event) => {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email address and password to continue.')
      return
    }
    const targetRole = accountType === 'admin' ? 'Project Director' : selectedUserRole
    if (!onSignIn(targetRole)) {
      setError('This browser could not save your session. Check browser storage and try again.')
    }
  }

  const activeUserMeta = userRoles.find((item) => item.role === selectedUserRole)

  return (
    <main className="login-page grid min-h-screen bg-white lg:grid-cols-[.95fr_1.05fr]">
      <section className="login-showcase relative hidden overflow-hidden bg-[#1A365D] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div>
          <a href="#" onClick={(event) => { event.preventDefault(); onBack() }} aria-label="Back to CAPSTONE home" className="inline-flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-coral text-sm font-black text-white">C</span>
            <span className="text-lg font-bold tracking-tight">CAP<span className="text-teal-200">STONE</span></span>
          </a>
          <div className="mt-20 max-w-lg">
            <p className="text-xs font-bold uppercase tracking-[.15em] text-teal-200">EPC Project Controls</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight">One workspace for the work behind the build.</h1>
            <p className="mt-5 text-base leading-7 text-slate-200">Manage project budgets, supplier commitments, contractor milestones, retention-linked payment certificates, and site HSE inspections.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="border-t border-white/20 pt-3"><ShieldCheck size={17} className="text-teal-200" /><p className="mt-2 text-sm font-semibold">Immutable audit trail</p><p className="mt-1 text-xs leading-5 text-slate-300">Every change recorded by SQL Server triggers.</p></div>
          <div className="border-t border-white/20 pt-3"><BadgeCheck size={17} className="text-teal-200" /><p className="mt-2 text-sm font-semibold">Admin & user access</p><p className="mt-1 text-xs leading-5 text-slate-300">Sign in as Director (Admin) or project staff.</p></div>
        </div>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center justify-between">
          <a href="#" onClick={(event) => { event.preventDefault(); onBack() }} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors duration-150 hover:text-navy"><ArrowLeft size={16} /> Back to CAPSTONE</a>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">Enterprise Portal</span>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div className="mb-8 lg:hidden"><span className="grid h-10 w-10 place-items-center rounded-lg bg-coral text-sm font-black text-white">C</span></div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-navy">CAPSTONE workspace</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">Sign in to continue</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Select Admin (Project Director) or User access to enter the workspace.</p>

          <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => switchAccountType('admin')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors duration-150 ${accountType === 'admin' ? 'bg-navy text-white shadow-sm' : 'text-slate-600 hover:text-navy'}`}
            >
              <UserCog size={15} /> Admin Sign In
            </button>
            <button
              type="button"
              onClick={() => switchAccountType('user')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors duration-150 ${accountType === 'user' ? 'bg-navy text-white shadow-sm' : 'text-slate-600 hover:text-navy'}`}
            >
              <User size={15} /> User Sign In
            </button>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {accountType === 'user' ? (
              <label className="block text-sm font-semibold text-slate-700">
                User role
                <select
                  value={selectedUserRole}
                  onChange={(event) => handleUserRoleChange(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition-colors duration-150 focus:border-navy focus:ring-2 focus:ring-teal-100"
                >
                  {userRoles.map((item) => (
                    <option key={item.role} value={item.role}>{item.role}</option>
                  ))}
                </select>
                {activeUserMeta && <span className="mt-1.5 block text-xs font-normal text-slate-500">{activeUserMeta.hint}</span>}
              </label>
            ) : (
              <div className="rounded-lg border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs text-navy">
                <strong>Project Director (Admin):</strong> Full portfolio, budget adjustment, payment release, and audit oversight.
              </div>
            )}

            <label className="block text-sm font-semibold text-slate-700">Email address
              <input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@buildsync.pk" className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm text-slate-800 outline-none transition-colors duration-150 placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-teal-100" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Password
              <input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter password" className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm text-slate-800 outline-none transition-colors duration-150 placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-teal-100" />
            </label>
            {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">{error}</p>}
            <button type="submit" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-coral px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-coral-dark">
              {accountType === 'admin' ? 'Sign in as Admin' : `Sign in as ${selectedUserRole}`} <ArrowRight size={16} />
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-slate-500">Connected to Microsoft SQL Server (`buildsync`). Audit actions are attributed to your active role.</p>
        </div>
        <div className="text-center text-xs text-slate-500">CAPSTONE · Construction Procurement & Contractor Lifecycle System</div>
      </section>
    </main>
  )
}
