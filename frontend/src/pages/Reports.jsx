import { useCallback, useEffect, useState } from 'react'
import {
  Calendar, CalendarRange, Download, FileBarChart2, Filter, Layers, PlusCircle, RefreshCw, Trash2, Pencil,
} from 'lucide-react'
import { apiRequest } from '../data/api'
import { useCapstone } from '../context/CapstoneContext'
import { Button, KpiCard, Panel, SectionHeading, inputClass } from '../components/Ui'

const todayIso = () => new Date().toISOString().slice(0, 10)
const daysAgoIso = (days) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

const tableOptions = [
  'project_managers', 'projects', 'milestones', 'budget_allocations',
  'subcontractors', 'contracts', 'site_inspections', 'payment_certificates',
  'suppliers', 'purchase_requests', 'purchase_orders', 'users', 'project_assignments',
]

export default function Reports() {
  const { activeRole } = useCapstone()
  const [mode, setMode] = useState('day')
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [startDate, setStartDate] = useState(() => daysAgoIso(7))
  const [endDate, setEndDate] = useState(todayIso)
  const [tableFilter, setTableFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchReport = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (mode === 'day') {
        params.set('start_date', selectedDate)
        params.set('end_date', selectedDate)
      } else {
        params.set('start_date', startDate)
        params.set('end_date', endDate)
      }
      if (tableFilter) params.set('table_affected', tableFilter)
      if (actionFilter) params.set('action_type', actionFilter)
      if (roleFilter) params.set('user_role', roleFilter)

      const payload = await apiRequest(`/reports/changes?${params.toString()}`)
      setReport(payload.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [actionFilter, activeRole, endDate, mode, roleFilter, selectedDate, startDate, tableFilter])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const applyPreset = (days) => {
    setMode('range')
    setStartDate(daysAgoIso(days))
    setEndDate(todayIso())
  }

  const exportCsv = () => {
    if (!report?.changes?.length) return
    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const headers = ['log_id', 'user_id', 'action_timestamp', 'user_role', 'action_type', 'table_affected', 'record_id_affected', 'old_value', 'new_value']
    const rows = report.changes.map((row) => headers.map((h) => escapeCsv(row[h])).join(','))
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `capstone-change-report-${report.period.start_date}-to-${report.period.end_date}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const summary = report?.summary || { total_changes: 0, inserts: 0, updates: 0, deletes: 0, tables_touched: 0 }
  const breakdown = report?.breakdown || []
  const changes = report?.changes || []

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">Managerial reporting</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-ink">Change & activity reports</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Inspect every database change made on a specific calendar day or across a date range.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button data-anim="roll" variant="secondary" size="sm" onClick={fetchReport} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
          <Button size="sm" onClick={exportCsv} disabled={!changes.length}>
            <Download size={14} /> Export CSV
          </Button>
        </div>
      </div>

      <Panel className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div data-selection="period" role="tablist" aria-label="Report period" className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              role="tab" aria-controls="period-panel" tabIndex={mode==="day"?0:-1} aria-selected={mode==="day"} data-anim={mode === 'day' ? "hop" : undefined}
              onClick={() => setMode('day')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${mode === 'day' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'}`}
            >
              <Calendar size={13} /> Specific day
            </button>
            <button
              type="button"
              role="tab" aria-controls="period-panel" tabIndex={mode==="range"?0:-1} aria-selected={mode==="range"} data-anim={mode === 'range' ? "hop" : undefined}
              onClick={() => setMode('range')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${mode === 'range' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'}`}
            >
              <CalendarRange size={13} /> Time period
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button data-anim="fill" type="button" onClick={() => { setMode('day'); setSelectedDate(todayIso()) }} className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-navy hover:text-navy">Daily (Today)</button>
            <button data-anim="fill" type="button" onClick={() => applyPreset(7)} className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-navy hover:text-navy">Weekly (Last 7 days)</button>
            <button data-anim="fill" type="button" onClick={() => applyPreset(30)} className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-navy hover:text-navy">Monthly (Last 30 days)</button>
          </div>
        </div>

        <div id="period-panel" role="tabpanel" aria-label="Report dates" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {mode === 'day' ? (
            <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
              Calendar date
              <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
          ) : (
            <>
              <label className="block text-xs font-semibold text-slate-600">
                Start date
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                End date
                <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
            </>
          )}

          <label className="block text-xs font-semibold text-slate-600">
            Table
            <select value={tableFilter} onChange={(e) => setTableFilter(e.target.value)} className={`${inputClass} mt-1.5`}>
              <option value="">All tables</option>
              {tableOptions.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>

          <label className="block text-xs font-semibold text-slate-600">
            Action
            <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className={`${inputClass} mt-1.5`}>
              <option value="">All actions</option>
              <option value="INSERT">INSERT</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
            </select>
          </label>

          <label className="block text-xs font-semibold text-slate-600">
            User role
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={`${inputClass} mt-1.5`}>
              <option value="">All roles</option>
              <option value="Admin">Admin</option>
              <option value="Project Manager">Project Manager</option>
              <option value="Procurement Officer">Procurement Officer</option>
              <option value="Site Engineer">Site Engineer</option>
              <option value="Finance Officer">Finance Officer</option>
              <option value="Seed data">Seed data</option>
            </select>
          </label>
        </div>
      </Panel>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total changes" value={summary.total_changes} note={`${summary.tables_touched} table(s) affected`} icon={FileBarChart2} tone="blue" />
        <KpiCard label="Created (INSERT)" value={summary.inserts} note="New records added" icon={PlusCircle} tone="emerald" />
        <KpiCard label="Updated (UPDATE)" value={summary.updates} note="Modified records" icon={Pencil} tone="amber" />
        <KpiCard label="Deleted (DELETE)" value={summary.deletes} note="Removed records" icon={Trash2} tone="rose" />
      </div>

      {breakdown.length > 0 && (
        <Panel className="p-5 sm:p-6">
          <SectionHeading eyebrow="Summary breakdown" title="Changes by table and action" icon={Layers} />
          <div className="flex flex-wrap gap-2">
            {breakdown.map((item) => (
              <div key={`${item.table_affected}-${item.action_type}`} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <code className="font-semibold text-slate-700">{item.table_affected}</code>
                <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${item.action_type === 'INSERT' ? 'bg-emerald-100 text-emerald-700' : item.action_type === 'DELETE' ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'}`}>{item.action_type}</span>
                <span className="font-bold text-ink">{item.change_count}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-bold text-ink">Detailed change log</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {report ? `Showing ${changes.length} change(s) from ${report.period.start_date} to ${report.period.end_date}. Click any row to expand full JSON values.` : 'Loading report…'}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="table-history w-full min-w-[960px] text-left">
            <thead className="bg-slate-50">
              <tr className="text-xs font-bold uppercase tracking-wider text-slate-400">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Table</th>
                <th className="px-3 py-3">Record ID</th>
                <th className="px-3 py-3">Previous value</th>
                <th className="px-3 py-3">New value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {changes.map((log) => (
                <tr data-row={log.log_id} key={log.log_id} onClick={() => setExpandedId(expandedId === log.log_id ? null : log.log_id)} className="cursor-pointer align-top hover:bg-blue-50/30">
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <p className="text-xs font-semibold text-slate-700">{new Date(log.action_timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{new Date(log.action_timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
                  </td>
                  <td className="px-3 py-3.5 text-xs font-medium text-slate-700">{log.user_role}{log.user_id && <span className="block text-xs text-slate-500">User #{log.user_id}</span>}</td>
                  <td className="px-3 py-3.5">
                    <span className={`rounded-md px-2 py-1 text-xs font-bold ${log.action_type === 'INSERT' ? 'bg-emerald-50 text-emerald-700' : log.action_type === 'DELETE' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>{log.action_type}</span>
                  </td>
                  <td className="px-3 py-3.5"><code className="rounded bg-slate-100 px-1.5 py-1 text-xs text-slate-600">{log.table_affected}</code></td>
                  <td className="px-3 py-3.5 font-mono text-xs font-semibold text-slate-700">{log.record_id_affected}</td>
                  <td className="max-w-[220px] px-3 py-3.5">
                    <p className={`break-words text-xs leading-4 text-slate-500 ${expandedId !== log.log_id ? 'line-clamp-2' : ''}`}>{log.old_value || '—'}</p>
                  </td>
                  <td className="max-w-[220px] px-3 py-3.5">
                    <p className={`break-words text-xs leading-4 text-slate-700 ${expandedId !== log.log_id ? 'line-clamp-2' : ''}`}>{log.new_value || '—'}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && !changes.length && (
            <div className="px-6 py-12 text-center">
              <Filter className="mx-auto text-slate-300" size={24} />
              <p className="mt-2 text-xs text-slate-500">No changes were recorded for the selected date or time period.</p>
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}
