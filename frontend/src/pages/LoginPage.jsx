import { useState } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, ShieldCheck } from 'lucide-react'

export default function LoginPage({ onBack, onSignIn }) {
  const [email, setEmail] = useState('director@buildsync.pk')
  const [password, setPassword] = useState('buildsync-demo')
  const [error, setError] = useState('')

  const submit = (event) => {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Enter an email and password to continue.')
      return
    }
    if (!onSignIn()) setError('This browser could not save the demo session. Check browser storage and try again.')
  }

  return (
    <main className="login-page grid min-h-screen bg-white lg:grid-cols-[.95fr_1.05fr]">
      <section className="login-showcase relative hidden overflow-hidden bg-[#1A365D] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div>
          <a href="#" onClick={(event) => { event.preventDefault(); onBack() }} aria-label="Back to BuildSync home" className="inline-flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-coral text-sm font-black text-white">B</span>
            <span className="text-lg font-bold tracking-tight">Build<span className="text-teal-200">Sync</span></span>
          </a>
          <div className="mt-20 max-w-lg">
            <p className="text-xs font-bold uppercase tracking-[.15em] text-teal-200">Project operations</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight">One workspace for the work behind the build.</h1>
            <p className="mt-5 text-base leading-7 text-slate-200">Review project budgets, supplier commitments, contractor milestones, payment certificates, and site inspections.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="border-t border-white/20 pt-3"><ShieldCheck size={17} className="text-teal-200" /><p className="mt-2 text-sm font-semibold">Approval history</p><p className="mt-1 text-xs leading-5 text-slate-300">Changes recorded in the audit trail.</p></div>
          <div className="border-t border-white/20 pt-3"><BadgeCheck size={17} className="text-teal-200" /><p className="mt-2 text-sm font-semibold">Role-based demo</p><p className="mt-1 text-xs leading-5 text-slate-300">Switch between five project roles.</p></div>
        </div>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center justify-between">
          <a href="#" onClick={(event) => { event.preventDefault(); onBack() }} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors duration-150 hover:text-navy"><ArrowLeft size={16} /> Back to BuildSync</a>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">Demo access</span>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <div className="mb-8 lg:hidden"><span className="grid h-10 w-10 place-items-center rounded-lg bg-coral text-sm font-black text-white">B</span></div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-navy">BuildSync workspace</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">Sign in to continue</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Open the interactive construction project demo.</p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <label className="block text-sm font-semibold text-slate-700">Email address
              <input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-base text-slate-800 outline-none transition-colors duration-150 placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-teal-100" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Password
              <input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-base text-slate-800 outline-none transition-colors duration-150 placeholder:text-slate-400 focus:border-navy focus:ring-2 focus:ring-teal-100" />
            </label>
            {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">{error}</p>}
            <button type="submit" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-coral px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-coral-dark">Sign in to demo <ArrowRight size={16} /></button>
          </form>

          <div className="mt-5 rounded-lg border border-teal-100 bg-teal-50/70 p-3.5">
            <p className="text-xs font-semibold text-teal-900">Prototype sign-in</p>
            <p className="mt-1 text-xs leading-5 text-teal-800">Use any email and password. This demo checks that both fields are filled; it does not send credentials to a server.</p>
          </div>
          <p className="mt-8 text-center text-xs text-slate-500">Your project demo data remains in this browser.</p>
        </div>
        <div className="text-center text-xs text-slate-500">BuildSync · Construction project controls</div>
      </section>
    </main>
  )
}
