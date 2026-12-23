import {Mark} from '../components/Ui'
import { submission } from '../animations.js'
import { useState } from 'react'
import { ArrowLeft, Eye, EyeOff, HardHat, Clock } from 'lucide-react'
import { apiRequest } from '../data/api'
import { Button, inputClass } from '../components/Ui'

export function Password({label='Password',name='password',fresh=false}) {
  const [shown,setShown] = useState(false)
  return <div>
    <label htmlFor={name} className="block text-sm font-semibold">{label}</label>
    <div className="relative mt-2">
      <input id={name} name={name} className={inputClass+' pr-12'} type={shown?'text':'password'}
        autoComplete={fresh?'new-password':'current-password'} required minLength={fresh?8:1}/>
      <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-600"
        data-morph="" aria-pressed={shown} aria-label={shown?'Hide password':'Show password'} onClick={()=>setShown(!shown)}>
        <Eye size={18}/><EyeOff size={18}/>
      </button>
    </div>
    {fresh && <p className="mt-2 text-xs text-slate-600">Use at least 8 characters with uppercase, lowercase, a number and a symbol.</p>}
  </div>
}

export default function LoginPage({mode,onMode,onBack,onSuccess,message,forced}) {
  const signup = mode==='register'
  const change = mode==='change'
  const [pending,setPending] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const title = signup?'Request an account':change?'Change password':'Sign in'
  async function submit(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    if (signup && (!body.full_name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()))) {
      return setError('Enter your full name and a valid email address.')
    }
    const p = body.password
    if ((signup || change) && (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p) || !/[^a-zA-Z0-9]/.test(p)
      || new TextEncoder().encode(p).length>72 || /^(password|p@ssw[o0]rd|admin|qwerty|welcome|letmein|changeme|abc|iloveyou|test|passw0rd|capstone)[\d\W_]*$/i.test(p))) {
      return setError('Choose a less common password meeting all requirements (maximum 72 bytes).')
    }
    const finish = submission(event.currentTarget)
    setBusy(true)
    try {
      const path = change?'change-password':signup?'signup':'login'
      const result = await apiRequest('/auth/'+path,{method:'POST',body:JSON.stringify(body)})
      if (signup) setPending(true)
      else onSuccess(change ? (await apiRequest('/auth/me')).data : result.data)
      finish(true)
    } catch (e) { finish(false); setError(e.message) } finally { setBusy(false) }
  }
  return <main className="login-page grid min-h-screen lg:grid-cols-2">
    <section className="login-showcase hidden flex-col justify-between p-12 text-white lg:flex">
      <img className="scene" src="/assets/images/plans.jpg" alt="Engineer reviewing construction plans"/>
      <div className="flex items-center gap-3 text-lg font-bold"><Mark/><span>CAP<span className="brand-suffix">STONE</span></span></div>
      <div><h1 className="text-4xl font-bold tracking-tight">From site requests to signed payments</h1>
        <p className="mt-4 text-slate-200">Track procurement, budgets and certified work across your projects.</p></div>
      <p className="text-sm">Project delivery  /  Procurement  /  Finance</p>
    </section>
    <section className="flex items-center justify-center px-5 py-12">
      <div className="auth-box w-full max-w-md">
        <button disabled={busy} className="mb-10 flex items-center gap-2 text-sm font-semibold" onClick={onBack}><ArrowLeft size={16}/>{change?(forced?'Sign out':'Back to workspace'):'Back to CAPSTONE'}</button>
        {pending ? <div role="status"><Clock size={28}/><h2 className="my-5 text-2xl font-bold">Your account is awaiting approval.</h2>
          <p className="mb-6 text-sm text-slate-600">An administrator must assign your role before you can sign in.</p>
          <Button onClick={()=>onMode('login')}>Return to sign in</Button></div> :
        <form className="space-y-5" onSubmit={submit}>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600">CAPSTONE workspace</p>
          <h2 className="text-3xl font-bold">{title}</h2>
          <p className="auth-help">{signup?'Your administrator will review your request and assign your role.':change?'Use a unique password for your account.':'Use your work email to open your project workspace.'}</p>
          {signup && <label className="block text-sm font-semibold">Full name<input className={inputClass} name="full_name" autoComplete="name" maxLength={100} required/></label>}
          {change ? <Password name="current_password" label="Current or temporary password"/> :
            <label className="block text-sm font-semibold">Email address<input className={inputClass} type="email" name="email" autoComplete="username" maxLength={254} required/></label>}
          <Password fresh={signup||change} label={change?'New password':'Password'}/>
          {(error||message) && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error||message}</p>}
          <Button type="submit" disabled={busy} className="w-full">{title}</Button>
          {!change && <button data-anim="brackets" type="button" disabled={busy} className="w-full text-sm font-semibold text-navy" onClick={()=>onMode(signup?'login':'register')}>{signup?'Already registered? Sign in':'Create account'}</button>}
        </form>}
      </div>
    </section>
  </main>
}
