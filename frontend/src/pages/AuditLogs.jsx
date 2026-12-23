import { useMemo, useState } from 'react'
import { Activity, ArrowDownWideNarrow, Filter, Search, ShieldCheck } from 'lucide-react'
import { useCapstone } from '../context/CapstoneContext'
import { Panel, SectionHeading, inputClass } from '../components/Ui'
import Badge from '../components/Badge'

const actionTypes = ['INSERT', 'UPDATE', 'DELETE']

export default function AuditLogs() {
  const { data, activeProjectId } = useCapstone()
  const [query, setQuery] = useState('')
  const [tableFilter, setTableFilter] = useState('All tables')
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [actionFilter, setActionFilter] = useState('All actions')
  const [expanded, setExpanded] = useState('')
  const logs = useMemo(() => [...data['audit-logs']].sort((a, b) => new Date(b.action_timestamp) - new Date(a.action_timestamp)), [data['audit-logs']])
  const tableNames = [...new Set(logs.map((item) => item.table_affected))].sort()
  const roleNames = [...new Set(logs.map((item) => item.user_role))].sort()
  const filtered = logs.filter((log) => {
    const text = `${log.log_id} ${log.table_affected} ${log.record_id_affected} ${log.old_value} ${log.new_value}`.toLowerCase()
    return (tableFilter === 'All tables' || log.table_affected === tableFilter) &&
      (roleFilter === 'All roles' || log.user_role === roleFilter) &&
      (actionFilter === 'All actions' || log.action_type === actionFilter) && text.includes(query.toLowerCase())
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="text-xs font-medium text-slate-500">Governance & accountability</p><h2 className="mt-1 text-xl font-extrabold tracking-tight text-ink">Immutable audit trail</h2><p className="mt-1 text-xs text-slate-500">Every create, update, approval, rejection and status transition is recorded automatically.</p></div>
        <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700"><ShieldCheck size={14} /> Append-only · database trigger log</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Total audit events" value={logs.length} />
        <Metric label="Creates" value={logs.filter((item) => item.action_type === 'INSERT').length} tone="green" />
        <Metric label="Updates" value={logs.filter((item) => item.action_type === 'UPDATE').length} tone="blue" />
        <Metric label="Tables tracked" value={tableNames.length} />
      </div>
      <Panel className="overflow-hidden">
        <div className="p-5 sm:p-6">
          <SectionHeading eyebrow="System of record" title="Activity journal" icon={Activity} />
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <label className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, table or record values…" className={`${inputClass} pl-9`} /></label>
            <select aria-label="Filter by table" value={tableFilter} onChange={(event) => setTableFilter(event.target.value)} className={inputClass}><option>All tables</option>{tableNames.map((name) => <option key={name}>{name}</option>)}</select>
            <select aria-label="Filter by user role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className={inputClass}><option>All roles</option>{roleNames.map((name) => <option key={name}>{name}</option>)}</select>
            <select aria-label="Filter by action" value={actionFilter} onChange={(event) => setActionFilter(event.target.value)} className={inputClass}><option>All actions</option>{actionTypes.map((name) => <option key={name}>{name}</option>)}</select>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400"><span>{filtered.length} event{filtered.length === 1 ? '' : 's'} shown</span><span className="inline-flex items-center gap-1"><ArrowDownWideNarrow size={12} /> Newest first</span></div>
        </div>
        <div className="overflow-x-auto border-t border-slate-100">
          <table className="table-history w-full min-w-[980px] text-left">
            <thead className="bg-slate-50"><tr className="text-xs font-bold uppercase tracking-wider text-slate-400"><th className="px-5 py-3">Timestamp</th><th className="px-3 py-3">Role</th><th className="px-3 py-3">Action</th><th className="px-3 py-3">Table affected</th><th className="px-3 py-3">Record ID</th><th className="px-3 py-3">Previous value</th><th className="px-3 py-3">New value</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => <tr data-row={log.log_id} key={log.log_id} onClick={() => setExpanded(expanded === log.log_id ? '' : log.log_id)} className="cursor-pointer align-top hover:bg-blue-50/30">
                <td className="whitespace-nowrap px-5 py-3.5"><p className="text-xs font-semibold text-slate-700">{new Date(log.action_timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p><p className="mt-1 text-xs text-slate-400">{new Date(log.action_timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p></td>
                <td className="px-3 py-3.5 text-xs font-medium text-slate-600">{log.user_role}{log.user_id && <span className="block text-xs text-slate-500">User #{log.user_id}</span>}</td>
                <td className="px-3 py-3.5"><span className={`rounded-md px-2 py-1 text-xs font-bold ${log.action_type === 'INSERT' ? 'bg-emerald-50 text-emerald-700' : log.action_type === 'DELETE' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>{log.action_type}</span></td>
                <td className="px-3 py-3.5"><code className="rounded bg-slate-100 px-1.5 py-1 text-xs text-slate-600">{log.table_affected}</code></td>
                <td className="px-3 py-3.5 font-mono text-xs font-semibold text-slate-700">{log.record_id_affected}</td>
                <td className="max-w-[200px] px-3 py-3.5"><p className={`break-words text-xs leading-4 text-slate-500 ${expanded !== log.log_id ? 'line-clamp-2' : ''}`}>{log.old_value}</p></td>
                <td className="max-w-[200px] px-3 py-3.5"><p className={`break-words text-xs leading-4 text-slate-600 ${expanded !== log.log_id ? 'line-clamp-2' : ''}`}>{log.new_value}</p></td>
              </tr>)}
            </tbody>
          </table>
          {!filtered.length && <div className="px-6 py-12 text-center"><Filter className="mx-auto text-slate-300" size={24} /><p className="mt-2 text-xs text-slate-500">No audit entries match the selected filters.</p></div>}
        </div>
        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs leading-4 text-slate-400 sm:px-6">Audit events are written by database triggers and remain global. Current project view: {activeProjectId === 'all' ? 'All projects' : data.projects.find((item) => item.project_id === activeProjectId)?.project_name}.</div>
      </Panel>
    </div>
  )
}

function Metric({ label, value, tone = 'default' }) {
  const color = tone === 'green' ? 'text-emerald-700' : tone === 'blue' ? 'text-blue-700' : 'text-ink'
  return <div className="rounded-xl border border-slate-200/90 bg-white p-4"><p className="text-xs font-semibold text-slate-500">{label}</p><p className={`mt-2 text-xl font-extrabold ${color}`}>{value}</p></div>
}
