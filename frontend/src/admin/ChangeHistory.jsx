import { useCallback, useEffect, useState } from 'react'
import { Calendar, ChevronDown, ChevronRight, Download, Filter, History, List, Table2 } from 'lucide-react'
import { apiRequest } from '../data/api'
import { Button, Panel, inputClass } from '../components/Ui'
import Badge from '../components/Badge'
import { TABLE_META, describeAuditEntry, formatDate, formatPKR, formatPKT, pktDayKey, tableLabel } from './adminConfig'

function pktToday(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

function formatDiffVal(field, val) {
  if (val === null || val === undefined || val === '') return '—'
  if (/amount|budget|cost|price|value|variance|limit|retention_deducted|net_payment_due/i.test(field)) return formatPKR(val)
  if (/date$/i.test(field) && String(val).length === 10) return formatDate(val)
  return String(val)
}

export default function ChangeHistory({ go, initialParams }) {
  const [view, setView] = useState('timeline') // 'timeline' | 'table'
  const [from, setFrom] = useState(initialParams?.from || pktToday(-6))
  const [to, setTo] = useState(initialParams?.to || pktToday(0))
  const [table, setTable] = useState(initialParams?.table || '')
  const [action, setAction] = useState('')
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState('')
  const [recordId, setRecordId] = useState(initialParams?.record_id || '')
  const [page, setPage] = useState(1)

  const [actors, setActors] = useState({ users: [], roles: [] })
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState({ total: 0, byTable: [], byAction: [], topActors: [], byDay: [] })
  const [pagination, setPagination] = useState({ total: 0, page: 1, pageSize: 25, totalPages: 1 })
  const [expanded, setExpanded] = useState(() => new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest('/admin/audit/actors').then(r => setActors(r.data)).catch(() => {})
  }, [])

  const buildParams = useCallback((extra = {}) => {
    const p = new URLSearchParams()
    if (from) p.set('from', from)
    if (to) p.set('to', to)
    if (table) p.set('table', table)
    if (action) p.set('action', action)
    if (userId) p.set('user_id', userId)
    if (role) p.set('role', role)
    if (recordId) p.set('record_id', recordId)
    p.set('page', String(extra.page ?? page))
    p.set('page_size', '25')
    if (extra.format) p.set('format', extra.format)
    return p.toString()
  }, [from, to, table, action, userId, role, recordId, page])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest(`/admin/audit?${buildParams()}`)
      setRows(res.data)
      setSummary(res.summary)
      setPagination(res.pagination)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [buildParams])

  useEffect(() => { load() }, [load])

  const applyPreset = (preset) => {
    const today = pktToday(0)
    if (preset === 'today') { setFrom(today); setTo(today) }
    else if (preset === 'yesterday') { const y = pktToday(-1); setFrom(y); setTo(y) }
    else if (preset === '7d') { setFrom(pktToday(-6)); setTo(today) }
    else if (preset === '30d') { setFrom(pktToday(-29)); setTo(today) }
    else if (preset === 'month') { setFrom(today.slice(0, 8) + '01'); setTo(today) }
    setPage(1)
  }

  const toggleExpand = (id) => {
    const next = new Set(expanded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setExpanded(next)
  }

  // Group rows by PKT day for timeline view
  const grouped = rows.reduce((acc, r) => {
    const day = pktDayKey(r.action_timestamp) || 'Unknown'
    ;(acc[day] ||= []).push(r)
    return acc
  }, {})

  return (
    <div className="space-y-5">
      <Panel className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink">Activity by date</h2>
            <p className="text-xs text-slate-500">All timestamps stored in UTC and displayed in Pakistan Standard Time (Asia/Karachi, UTC+5).</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div data-selection="view" role="tablist" aria-label="History display" className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button role="tab" aria-controls="history-panel" aria-selected={view==="timeline"} tabIndex={view==="timeline"?0:-1} data-anim={view==="timeline"?"hop":undefined} onClick={()=>setView("timeline")} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${view === 'timeline' ? 'bg-white text-navy shadow-sm' : 'text-slate-600'}`}>
                <List size={14} /> Timeline
              </button>
              <button role="tab" aria-controls="history-panel" aria-selected={view==="table"} tabIndex={view==="table"?0:-1} data-anim={view==="table"?"hop":undefined} onClick={()=>setView("table")} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${view === 'table' ? 'bg-white text-navy shadow-sm' : 'text-slate-600'}`}>
                <Table2 size={14} /> Table
              </button>
            </div>
            <a
              href={`/api/admin/audit?${buildParams({ format: 'csv' })}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download size={14} /> Export CSV
            </a>
          </div>
        </div>

        {/* Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><Calendar size={13} /> Quick range:</span>
          {[['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month']].map(([k, lbl]) => (
            <button key={k} onClick={() => applyPreset(k)} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50">
              {lbl}
            </button>
          ))}
          {(table || action || userId || role || recordId) && (
            <button
              onClick={() => { setTable(''); setAction(''); setUserId(''); setRole(''); setRecordId(''); setPage(1) }}
              className="ml-auto text-xs font-semibold text-rose-700 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Combined Filters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          <label className="block text-xs font-semibold text-slate-600">
            From (PKT)
            <input type="date" className={`${inputClass} mt-1 py-2`} value={from} onChange={e => { setFrom(e.target.value); setPage(1) }} />
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            To (PKT, inclusive)
            <input type="date" className={`${inputClass} mt-1 py-2`} value={to} onChange={e => { setTo(e.target.value); setPage(1) }} />
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Table
            <select className={`${inputClass} mt-1 py-2`} value={table} onChange={e => { setTable(e.target.value); setPage(1) }}>
              <option value="">All tables</option>
              {Object.keys(TABLE_META).map(t => <option key={t} value={t}>{tableLabel(t)}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Action
            <select className={`${inputClass} mt-1 py-2`} value={action} onChange={e => { setAction(e.target.value); setPage(1) }}>
              <option value="">All actions</option>
              <option value="INSERT">INSERT</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            User
            <select className={`${inputClass} mt-1 py-2`} value={userId} onChange={e => { setUserId(e.target.value); setPage(1) }}>
              <option value="">All users</option>
              {actors.users.map(u => <option key={u.user_id} value={u.user_id}>{u.full_name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Role
            <select className={`${inputClass} mt-1 py-2`} value={role} onChange={e => { setRole(e.target.value); setPage(1) }}>
              <option value="">All roles</option>
              {actors.roles.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Record ID
            <input type="number" min="1" placeholder="e.g. 12" className={`${inputClass} mt-1 py-2`} value={recordId} onChange={e => { setRecordId(e.target.value); setPage(1) }} />
          </label>
        </div>
      </Panel>

      {/* Summary Strip */}
      <div className="grid gap-4 md:grid-cols-4">
        <Panel className="p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Matching</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.total}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {summary.byAction.map(a => (
              <span key={a.label} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {a.label}: {a.n}
              </span>
            ))}
          </div>
        </Panel>
        <Panel className="p-4 md:col-span-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Changes by Table</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {summary.byTable.length === 0 ? <span className="text-xs text-slate-400">No activity</span> : summary.byTable.slice(0, 8).map(t => (
              <button key={t.label} onClick={() => { setTable(t.label); setPage(1) }} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-ink hover:border-blue-300">
                {tableLabel(t.label)} <span className="ml-1 text-navy">{t.n}</span>
              </button>
            ))}
          </div>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Top Active Users</p>
          <ul className="mt-2 space-y-1 text-xs">
            {summary.topActors.length === 0 ? <li className="text-slate-400">None</li> : summary.topActors.map(a => (
              <li key={a.label} className="flex justify-between">
                <span className="truncate font-medium text-ink">{a.label}</span>
                <span className="font-bold text-navy">{a.n}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {error && <Panel className="bg-rose-50 p-4 text-sm text-rose-800">{error}</Panel>}

      <div id="history-panel" role="tabpanel" aria-label="History results">
      {loading ? (
        <Panel className="p-10 text-center text-sm text-slate-500"><span className="load-status" aria-busy="true">Searching audit history...</span></Panel>
      ) : rows.length === 0 ? (
        <Panel className="empty-state p-10 text-center text-sm text-slate-500">No changes match the selected period and filters.</Panel>
      ) : view === 'timeline' ? (
        <div className="space-y-5">
          {Object.entries(grouped).map(([day, items]) => (
            <Panel key={day} className="p-5">
              <h3 className="mb-3 border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                {formatDate(day)} ({items.length} {items.length === 1 ? 'change' : 'changes'})
              </h3>
              <div className="space-y-2.5">
                {items.map(entry => {
                  const isOpen = expanded.has(entry.log_id)
                  return (
                    <div key={entry.log_id} className="rounded-lg border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => toggleExpand(entry.log_id)}
                        className="flex w-full items-start justify-between gap-3 p-3.5 text-left hover:bg-slate-50/70"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {isOpen ? <ChevronDown size={15} className="text-slate-400" /> : <ChevronRight size={15} className="text-slate-400" />}
                            <Badge value={entry.action_type} />
                            <span className="text-sm font-semibold text-ink">{describeAuditEntry(entry)}</span>
                          </div>
                          {entry.change_reason && (
                            <p className="pl-6 text-xs text-slate-600">Reason: <span className="italic">{entry.change_reason}</span></p>
                          )}
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-navy">
                          {entry.changes?.length || 0} {entry.changes?.length === 1 ? 'field' : 'fields'}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="border-t border-slate-200 bg-slate-50/60 p-4 text-xs">
                          <div className="mb-3 flex flex-wrap items-center gap-3">
                            <button
                              onClick={() => go(`/admin/data/${entry.table_affected}`)}
                              className="font-semibold text-navy hover:underline"
                            >
                              Open {tableLabel(entry.table_affected)} table
                            </button>
                            <button
                              onClick={() => { setTable(entry.table_affected); setRecordId(String(entry.record_id_affected)); setPage(1) }}
                              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                            >
                              <History size={12} /> Full history of #{entry.record_id_affected}
                            </button>
                          </div>
                          {(!entry.changes || entry.changes.length === 0) ? (
                            <p className="text-slate-500">No field-level diff recorded.</p>
                          ) : (
                            <div className="overflow-x-auto rounded border border-slate-200 bg-white">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr>
                                    <th>Field</th>
                                    {entry.action_type !== 'INSERT' && <th>Old Value</th>}
                                    {entry.action_type !== 'DELETE' && <th>New Value</th>}
                                  </tr>
                                </thead>
                                <tbody>
                                  {entry.changes.map(c => (
                                    <tr key={c.field_name}>
                                      <td className="font-semibold text-slate-700">{c.field_name}</td>
                                      {entry.action_type !== 'INSERT' && (
                                        <td className="bg-rose-50/70 text-rose-800">{formatDiffVal(c.field_name, c.old_value)}</td>
                                      )}
                                      {entry.action_type !== 'DELETE' && (
                                        <td className="bg-emerald-50/70 text-emerald-800">{formatDiffVal(c.field_name, c.new_value)}</td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        <Panel className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr>
                  <th>Time (PKT)</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Table</th>
                  <th>Record</th>
                  <th>Reason</th>
                  <th>Changes</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr data-row={r.log_id} key={r.log_id}>
                    <td className="whitespace-nowrap">{formatPKT(r.action_timestamp)}</td>
                    <td className="font-semibold">{r.actor_name}</td>
                    <td>{r.user_role}</td>
                    <td><Badge value={r.action_type} /></td>
                    <td>{tableLabel(r.table_affected)}</td>
                    <td>
                      <button
                        onClick={() => { setTable(r.table_affected); setRecordId(String(r.record_id_affected)); setPage(1) }}
                        className="font-semibold text-navy hover:underline"
                      >
                        #{r.record_id_affected}
                      </button>
                    </td>
                    <td>{r.change_reason || '—'}</td>
                    <td>
                      {r.changes?.map(c => (
                        <div key={c.field_name}>
                          <span className="font-semibold">{c.field_name}:</span>{' '}
                          {r.action_type !== 'INSERT' && <span className="text-rose-700">{formatDiffVal(c.field_name, c.old_value)}</span>}
                          {r.action_type === 'UPDATE' && ' → '}
                          {r.action_type !== 'DELETE' && <span className="text-emerald-700">{formatDiffVal(c.field_name, c.new_value)}</span>}
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      </div>{/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)</span>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <Button size="sm" variant="secondary" disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>
    </div>
  )
}
