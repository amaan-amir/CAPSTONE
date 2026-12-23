import { useEffect, useState } from 'react'
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, Database, FileText, FolderKanban, History, Users, Wallet } from 'lucide-react'
import { apiRequest } from '../data/api'
import { KpiCard, Panel, SectionHeading } from '../components/Ui'
import Badge from '../components/Badge'
import { TABLE_META, describeAuditEntry, formatPKR, formatDate } from './adminConfig'

export default function AdminDashboard({ go,userId }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    apiRequest('/admin/dashboard')
      .then(r => { if (active) setData(r.data) })
      .catch(e => { if (active) setError(e.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5" />)}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
      </div>
    )
  }

  if (error) {
    return <Panel className="p-6 text-rose-800 bg-rose-50">{error}</Panel>
  }

  const { kpis, tableCounts, recentChanges, budgetByProject, activity14Days } = data
  const maxBudget = Math.max(1, ...budgetByProject.map(p => Number(p.allocated) || 0))
  const maxAct = Math.max(1, ...activity14Days.map(d => Number(d.total) || 0))

  return (
    <div className="space-y-6">
      <section className="dashboard-banner rounded-xl p-6 text-white" data-anim="spot">
        <img className="scene" src="/assets/images/bridge.webp" alt="Steel bridge girder under construction" />
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">Administration</p>
        <h2 className="mt-1 text-2xl font-bold">Portfolio overview</h2>
        <p className="mt-1 text-sm">Review project budgets, pending requests and recent changes.</p>
      </section>
      <div data-widgets={userId+"-admin"} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Projects"
          value={kpis.total_projects}
          note={`${kpis.active_projects} Active · ${kpis.planning_projects} Planning · ${kpis.completed_projects} Completed`}
          icon={FolderKanban}
          tone="blue"
        />
        <KpiCard
          label="Budget Allocated vs Spent"
          value={formatPKR(kpis.total_allocated)}
          note={`Spent: ${formatPKR(kpis.total_spent)} · Committed: ${formatPKR(kpis.total_committed)}`}
          icon={Wallet}
          tone="emerald"
        />
        <KpiCard
          label="Active Contracts & Pending Certs"
          value={`${kpis.active_contracts} Active`}
          note={`${kpis.awaiting_payment_count} certs awaiting payment (${formatPKR(kpis.awaiting_payment_amount)})`}
          icon={FileText}
          tone="amber"
        />
        <KpiCard
          label="Approvals, HSE & Users"
          value={`${kpis.pending_requests} pending requests`}
          note={`${kpis.blacklisted_subcontractors} Blacklisted subs · ${kpis.pending_users} Pending signups`}
          icon={kpis.blacklisted_subcontractors > 0 || kpis.pending_users > 0 ? AlertTriangle : CheckCircle2}
          tone={kpis.blacklisted_subcontractors > 0 ? 'rose' : 'slate'}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <SectionHeading eyebrow="Financials" title="Budget by project" icon={Wallet} action="Allocations" onAction={() => go('/admin/data/budget_allocations')} />
          {budgetByProject.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No budget allocations recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {budgetByProject.map(p => {
                const alloc = Number(p.allocated) || 0
                const spentPct = Math.min(100, (Number(p.spent) / maxBudget) * 100)
                const commPct = Math.min(100 - spentPct, (Number(p.committed) / maxBudget) * 100)
                const remPct = Math.max(0, (alloc / maxBudget) * 100 - spentPct - commPct)
                return (
                  <div key={p.project_id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-ink">{p.project_name}</span>
                      <span className="shrink-0 text-slate-500">{formatPKR(p.spent)} / {formatPKR(alloc)}</span>
                    </div>
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="bg-emerald-600" style={{ width: `${spentPct}%` }} title={`Spent: ${formatPKR(p.spent)}`} />
                      <div className="bg-amber-400" style={{ width: `${commPct}%` }} title={`Committed: ${formatPKR(p.committed)}`} />
                      <div className="bg-blue-200" style={{ width: `${remPct}%` }} title={`Remaining: ${formatPKR(alloc - p.spent - p.committed)}`} />
                    </div>
                  </div>
                )
              })}
              <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />Spent</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" />Committed</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-200" />Remaining</span>
              </div>
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <SectionHeading eyebrow="Audit Activity" title="Database Changes (Last 14 Days)" icon={Activity} action="Change History" onAction={() => go('/admin/history')} />
          {activity14Days.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No database changes recorded in the last 14 days.</p>
          ) : (
            <div className="flex h-44 items-end gap-2 pt-4">
              {activity14Days.map(d => {
                const h = Math.max(8, Math.round((d.total / maxAct) * 100))
                return (
                  <div key={d.day} className="group relative flex flex-1 flex-col items-center justify-end h-full">
                    <span className="mb-1 text-[10px] font-semibold text-slate-500 opacity-0 group-hover:opacity-100">{d.total}</span>
                    <div
                      className="w-full max-w-[28px] rounded-t bg-navy transition-colors group-hover:bg-blue-700"
                      style={{ height: `${h}%` }}
                      title={`${formatDate(d.day)}: ${d.total} changes (${d.inserts} I, ${d.updates} U, ${d.deletes} D)`}
                    />
                    <span className="mt-1.5 text-[10px] text-slate-500">{String(d.day).slice(5)}</span>
                  </div>
                )
              })}
            </div>
          )}
        </Panel>
      </div>

      {/* Table Record Counts */}
      <Panel className="p-5">
        <SectionHeading eyebrow="Data manager" title="Records by table" icon={Database} />
        <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-5">
          {Object.entries(TABLE_META).map(([tbl, meta]) => (
            <button
              data-anim="tilt" key={tbl}
              onClick={() => go(`/admin/data/${tbl}`)}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-blue-300 hover:bg-blue-50/60"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink">{meta.label.replace(/ \(.*\)$/, '')}</p>
                
              </div>
              <span data-count="" className="ml-2 rounded-md bg-white px-2 py-0.5 text-xs font-bold text-navy shadow-sm ring-1 ring-slate-200">
                {tableCounts[tbl] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </Panel>

      {/* Recent Changes Feed */}
      <Panel className="p-5">
        <SectionHeading eyebrow="Audit Trail" title="Recent Changes (Last 15)" icon={History} action="View full Change History" onAction={() => go('/admin/history')} />
        {recentChanges.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No changes recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentChanges.map(item => (
              <li key={item.log_id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge value={item.action_type} />
                    <span className="text-sm font-medium text-ink">{describeAuditEntry(item)}</span>
                  </div>
                  {item.change_reason && (
                    <p className="mt-1 text-xs text-slate-600">Reason: <span className="italic">{item.change_reason}</span></p>
                  )}
                </div>
                <button
                  onClick={() => go(`/admin/history?table=${item.table_affected}&record_id=${item.record_id_affected}`)}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-navy hover:text-blue-700"
                >
                  Inspect <ArrowRight size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
