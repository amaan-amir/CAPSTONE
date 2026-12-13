import {
  ArrowRight, BadgeDollarSign, ClipboardList, FileCheck2, HardHat, ShieldCheck, Truck,
} from 'lucide-react'

export default function LandingPage({ onSignIn }) {
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-slate-200">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="#home" aria-label="CAPSTONE home" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-coral text-sm font-black text-white"><HardHat aria-hidden="true" size={22} strokeWidth={2.2} /></span>
            <span className="text-lg font-bold tracking-tight text-navy">CAP<span className="brand-suffix">STONE</span></span>
          </a>
          <div className="hidden items-center gap-8 md:flex">
            <a href="#platform" className="text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-navy">Platform</a>
            <a href="#workflow" className="text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-navy">Workflow</a>
            <a href="#controls" className="text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-navy">Project controls</a>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={() => onSignIn('login')} className="hidden rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-navy transition-colors duration-150 hover:border-navy sm:inline-flex">Sign in</button>
            <button onClick={() => onSignIn('register')} className="inline-flex items-center gap-2 rounded-lg bg-coral px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-coral-dark">Create account <ArrowRight size={15} /></button>
          </div>
        </nav>
      </header>

      <main id="home">
        <section className="landing-hero hero-reveal grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[.9fr_1.1fr] lg:gap-16 lg:py-24">
          <img className="scene" src="/assets/images/crew.jpg" alt="Site engineers reviewing work among steel reinforcement bars" />
          <div className="max-w-xl">
            <p className="mb-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-navy"><span className="h-px w-7 bg-coral" /> Construction project control</p>
            <h1 className="text-4xl font-bold leading-[1.08] tracking-[-.04em] text-navy sm:text-5xl lg:text-5xl">Construction procurement and payments.</h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-600">Track site requests, issue purchase orders and certify subcontractor payments against project budgets.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button onClick={() => onSignIn('login')} className="inline-flex h-12 items-center gap-2 rounded-lg bg-coral px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-coral-dark">Sign in <ArrowRight size={16} /></button>
              <button onClick={() => onSignIn('register')} className="inline-flex h-12 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:border-navy hover:text-navy">Create account</button>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">Budgets include both committed and spent amounts.</p>
          </div>

          <div className="relative min-w-0 rounded-xl bg-white p-6">
            <ShieldCheck size={28} className="text-blue-700" />
            <h2 className="mt-4 text-xl font-bold">Project workspace</h2>
            <p className="mt-2 text-sm text-slate-600">Sign in to review project budgets, milestones and purchase orders. Your administrator assigns access after registration.</p>
            <button className="mt-5 rounded-lg bg-navy px-4 py-3 text-sm font-semibold text-white" onClick={()=>onSignIn('register')}>Request access</button>
          </div>
        </section>

        <section id="workflow" className="scroll-mt-8 border-y border-slate-200 bg-canvas">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
            <div className="max-w-md">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-navy">The workflow</p>
              <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-ink">From site demand to supplier delivery.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">Keep each handoff visible, from the first material request to a signed delivery challan.</p>
            </div>
            <div className="grid gap-0 sm:grid-cols-3">
              <WorkflowStep number="01" title="Raise a request" description="Site engineers describe material needs; procurement assigns the project budget category." icon={ClipboardList} />
              <WorkflowStep number="02" title="Review and compare" description="Managers check authority and available variance; procurement compares supplier quotes." icon={BadgeDollarSign} />
              <WorkflowStep number="03" title="Track delivery" description="Issue purchase orders, record challans, and update delivery status." icon={Truck} />
            </div>
          </div>
        </section>

        <section id="platform" className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[.8fr_1.2fr] lg:gap-20">
          <div className="max-w-md">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-navy">One project workspace</p>
            <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-ink">Keep commercial and site teams aligned.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">The same project record connects budget commitments, contractor work, certified milestones, and field inspections.</p>
            <button onClick={() => onSignIn('login')} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-navy transition-colors duration-150 hover:text-teal-900">Explore the workspace <ArrowRight size={15} /></button>
          </div>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            <FeatureRow icon={BadgeDollarSign} title="Budget and commitments" description="See allocated, spent, committed, and remaining amounts before approving a request." />
            <FeatureRow icon={HardHat} title="Contractor payments" description="Apply contract retention to certified milestone values and prepare a printable voucher." />
            <FeatureRow icon={FileCheck2} title="Site quality and safety" description="Record inspection results and flag failed checks that need reinspection." />
          </div>
        </section>

        <section id="controls" className="bg-navy text-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.14em] text-teal-200">Project controls</p><h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight">Give every approval a clear trail.</h2><p className="mt-4 text-base leading-7 text-slate-200">CAPSTONE records changes to requests, purchase orders, budgets, inspections, milestones, and payment certificates in an append-only activity view.</p></div>
            <button onClick={() => onSignIn('login')} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-coral px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-coral-dark">View the workspace <ArrowRight size={16} /></button>
          </div>
        </section>

        <section className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-14 sm:px-8 sm:py-16 md:flex-row md:items-center">
          <div><h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Review project controls in one place.</h2><p className="mt-2 text-base leading-7 text-slate-600">Sign in or request access from your administrator.</p></div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => onSignIn('register')} className="inline-flex h-12 shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:border-navy hover:text-navy">Create account</button>
            <button onClick={() => onSignIn('login')} className="inline-flex h-12 shrink-0 items-center gap-2 rounded-lg bg-coral px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-coral-dark">Sign in to workspace <ArrowRight size={16} /></button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-canvas">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div><a href="#home" className="text-lg font-bold tracking-tight text-navy">CAP<span className="brand-suffix">STONE</span></a><p className="mt-3 max-w-xs text-sm leading-6 text-slate-600">Procurement and contractor controls for construction project teams.</p></div>
          <FooterColumn title="Product" links={[['Overview', '#platform'], ['Budget controls', '#controls'], ['Workspace', '#home']]} onSignIn={onSignIn} />
          <FooterColumn title="Workflows" links={[['Purchase requests', '#workflow'], ['Supplier orders', '#workflow'], ['Milestones & payments', '#platform']]} onSignIn={onSignIn} />
          <div><p className="text-sm font-semibold text-slate-800">System access</p><p className="mt-3 text-sm leading-6 text-slate-600">Project records load directly from Microsoft SQL Server with role-scoped controls.</p></div>
        </div>
        <div className="border-t border-slate-200"><div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-4 text-xs text-slate-500 sm:px-8 sm:flex-row sm:justify-between"><span>© CAPSTONE · Construction project controls</span><button onClick={() => onSignIn('login')} className="self-start font-medium text-navy hover:text-teal-900">Sign in</button></div></div>
      </footer>
    </div>
  )
}

function WorkflowStep({ number, title, description, icon: Icon }) {
  return <div className="border-t border-slate-300 py-5 sm:px-4 sm:first:pl-0 sm:last:pr-0 sm:first:border-l-0 sm:border-l sm:border-t-0 sm:py-0 sm:pl-5">
    <div className="flex items-center justify-between"><span className="text-xs font-bold tracking-wider text-navy">{number}</span><Icon size={18} strokeWidth={1.8} className="text-navy" /></div>
    <h3 className="mt-5 text-base font-bold text-ink">{title}</h3>
    <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
  </div>
}

function FeatureRow({ icon: Icon, title, description }) {
  return <div className="grid gap-3 py-5 sm:grid-cols-[42px_1fr] sm:gap-4">
    <span className="grid h-9 w-9 place-items-center rounded-lg bg-teal-50 text-navy"><Icon size={18} strokeWidth={1.8} /></span>
    <div><h3 className="text-base font-bold text-ink">{title}</h3><p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p></div>
  </div>
}

function FooterColumn({ title, links, onSignIn }) {
  return <div><p className="text-sm font-semibold text-slate-800">{title}</p><ul className="mt-3 space-y-2.5">{links.map(([label, href]) => <li key={label}><a href={href} onClick={label === 'Sign in' ? (event) => { event.preventDefault(); onSignIn() } : undefined} className="text-sm text-slate-600 transition-colors duration-150 hover:text-navy">{label}</a></li>)}</ul></div>
}
