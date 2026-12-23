import {Mark} from '../components/Ui'
import {submission} from '../animations'
import { useState } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { apiRequest } from '../data/api'
import { Button, inputClass } from '../components/Ui'
import { Password } from '../pages/LoginPage'

export default function AdminLogin({ onSuccess, message }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    setError('')
    const finish=submission(e.currentTarget)
    setBusy(true)
    try {
      const res = await apiRequest('/admin/login', { method: 'POST', body: JSON.stringify(body) })
      finish(true)
      onSuccess(res.data)
    } catch (err) {
      finish(false)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-page grid min-h-screen lg:grid-cols-2">
      <section className="login-showcase hidden flex-col justify-between p-12 text-white lg:flex">
        <img className="scene" src="/assets/images/towers.jpg" alt="Glass office towers viewed from street level" />
        <div className="flex items-center gap-3 text-lg font-bold">
          <Mark/>
          <span>CAP<span className="brand-suffix">STONE</span> <span className="ml-1 rounded bg-white/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-amber-300">Admin</span></span>
        </div>
        <div>
          <h1 className="text-4xl font-bold tracking-tight">Your portfolio at a glance</h1>
          <p className="mt-4 text-slate-200">Review project spending, manage team access and see what changed across sites.</p>
        </div>
        <p className="text-sm text-slate-300">Administrator sessions close after 30 minutes of inactivity.</p>
      </section>

      <section className="flex items-center justify-center px-5 py-12">
        <div className="auth-box w-full max-w-md">
          <a href="/" className="mb-10 inline-flex items-center gap-2 text-sm font-semibold text-navy hover:text-blue-700">
            <ArrowLeft size={16} /> Back to CAPSTONE
          </a>
          <form className="space-y-5" onSubmit={submit}>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">CAPSTONE Admin Portal</p>
            <h2 className="text-3xl font-bold text-ink">Admin sign in</h2><p className="auth-help">Use your administrator account to continue.</p>
            <label className="block text-sm font-semibold">
              Admin email
              <input className={inputClass} type="email" name="email" autoComplete="username" maxLength={254} required />
            </label>
            <Password label="Password" />
            {(error || message) && (
              <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
                {error || message}
              </p>
            )}
            <Button type="submit" disabled={busy} className="w-full">
              Sign in to admin portal
            </Button>
          </form>
        </div>
      </section>
    </main>
  )
}
