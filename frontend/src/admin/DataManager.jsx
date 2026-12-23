import {submission} from '../animations'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, Columns3, Download, Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { apiRequest } from '../data/api'
import { Button, Panel, inputClass } from '../components/Ui'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import { TABLE_META, describeAuditEntry, formatDate, formatPKR, formatPKT } from './adminConfig'

function renderCell(field, value, row) {
  if (field.type === 'fk' && field.displayField && row[field.displayField]) {
    return (
      <div>
        <span className="font-medium text-ink">{row[field.displayField]}</span>
        <span className="ml-1.5 text-[11px] text-slate-400">#{value}</span>
      </div>
    )
  }
  if (field.type === 'money') return <span className="font-medium tabular-nums">{formatPKR(value)}</span>
  if (field.type === 'date') return formatDate(value)
  if (field.type === 'datetime') return formatPKT(value)
  if (field.type === 'pct') return value == null ? '—' : `${Number(value).toFixed(2)}%`
  if (field.type === 'score') return value == null ? '—' : Number(value).toFixed(2)
  if (field.type === 'bool') return <Badge value={value ? 'Yes' : 'No'} />
  if (field.type === 'select' || field.name === 'status' || field.name.endsWith('_status') || field.name === 'overall_rating' || field.name === 'action_type') {
    return <Badge value={value} />
  }
  if (value === null || value === undefined || value === '') return <span className="text-slate-400">—</span>
  const str = String(value)
  return str.length > 65 ? str.slice(0, 62) + '…' : str
}

export default function DataManager({ table, go, toast }) {
  const meta = TABLE_META[table]
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, pageSize: 25, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lookups, setLookups] = useState({})

  // Query state
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [colFilters, setColFilters] = useState({})
  const milestones = table === 'milestones'
  const projectFilter = milestones ? colFilters.project_id || '' : ''
  const defaultSort = milestones ? 'project_id' : meta.pk
  const [sort, setSort] = useState(defaultSort)
  const [order, setOrder] = useState('desc')
  const [page, setPage] = useState(1)

  // Column visibility
  const [visibleCols, setVisibleCols] = useState(() => new Set(meta.fields.filter(f => meta.defaultCols.includes(f.name) || meta.defaultCols.includes(f.displayField)).map(f => f.name)))
  const [colMenuOpen, setColMenuOpen] = useState(false)

  // Drawer & modals
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [editing, setEditing] = useState(null) // null | { mode: 'create'|'edit', row: {} }
  const [deleting, setDeleting] = useState(null)
  const [reason, setReason] = useState('')
  const [formErr, setFormErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    apiRequest('/admin/lookups').then(r => setLookups(r.data)).catch(() => {})
  }, [])

  const buildQuery = useCallback((extra = {}) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (status) p.set('status', status)
    if (from) p.set('from', from)
    if (to) p.set('to', to)
    for (const [k, v] of Object.entries(colFilters)) if (v) p.set(`f_${k}`, v)
    p.set('sort', sort)
    p.set('order', order)
    p.set('page', String(extra.page ?? page))
    p.set('page_size', String(pagination.pageSize))
    if (extra.format) p.set('format', extra.format)
    return p.toString()
  }, [q, status, from, to, colFilters, sort, order, page, pagination.pageSize])

  const latest = useRef(0)
  const load = useCallback(async () => {
    const requestId = ++latest.current
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest(`/admin/tables/${table}?${buildQuery()}`)
      if (requestId !== latest.current) return
      setRows(res.data)
      setPagination(res.pagination)
    } catch (e) {
      if (requestId === latest.current) setError(e.message)
    } finally {
      if (requestId === latest.current) setLoading(false)
    }
  }, [table, buildQuery])

  useEffect(() => { load() }, [load])

  const openDetail = async (id) => {
    setDetailLoading(true)
    setDetail({ loading: true })
    try {
      const res = await apiRequest(`/admin/tables/${table}/${id}`)
      setDetail(res)
    } catch (e) {
      toast(e.message, 'error')
      setDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }

  const toggleSort = (col) => {
    if (sort === col) setOrder(o => o === 'asc' ? 'desc' : 'asc')
    else { setSort(col); setOrder('asc') }
    setPage(1)
  }

  const openCreate = () => {
    const blank = {}
    for (const f of meta.fields) {
      if (f.readOnly) continue
      if (f.type === 'bool') blank[f.name] = false
      else if (f.options) blank[f.name] = f.options[0]
      else blank[f.name] = ''
    }
    setReason('')
    setFormErr('')
    if (projectFilter) blank.project_id = Number(projectFilter)
    setEditing({ mode: 'create', row: blank })
  }

  const openEdit = (row) => {
    setReason('')
    setFormErr('')
    setEditing({ mode: 'edit', row: { ...row } })
  }

  const creatingProject = table === 'projects' && editing?.mode === 'create'
  const saveForm = async (e) => {
    e.preventDefault()
    setFormErr('')
    const auditReason = creatingProject ? 'Created project' : reason.trim()
    if (!auditReason) return setFormErr('Please enter a short reason for this change.')
    const payload = { reason: auditReason }
    for (const f of meta.fields) {
      if (f.readOnly) continue
      const val = editing.row[f.name]
      if (f.required && (val === '' || val === null || val === undefined)) {
        return setFormErr(`${f.label} is required.`)
      }
      if (val !== undefined) payload[f.name] = val === '' && f.optional ? null : val
    }
    const finish=submission(e.currentTarget,true)
    setBusy(true)
    try {
      if (editing.mode === 'create') {
        await apiRequest(`/admin/tables/${table}`, { method: 'POST', body: JSON.stringify(payload) })
        toast(`${meta.label} record created.`, 'success')
      } else {
        await apiRequest(`/admin/tables/${table}/${editing.row[meta.pk]}`, { method: 'PUT', body: JSON.stringify(payload) })
        toast(`${meta.label} #${editing.row[meta.pk]} updated.`, 'success')
      }
      setEditing(null)
      finish(true)
      await load()
    } catch (err) {
      finish(false)
      setFormErr(err.message)
    } finally {
      setBusy(false)
    }
  }

  const confirmDelete = async (e) => {
    e.preventDefault()
    setFormErr('')
    if (!reason.trim()) return setFormErr('Please enter a reason for deleting this record.')
    const finish=submission(e.currentTarget,true)
    setBusy(true)
    try {
      await apiRequest(`/admin/tables/${table}/${deleting[meta.pk]}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason: reason.trim() }),
      })
      toast(`${meta.label} #${deleting[meta.pk]} deleted.`, 'success')
      setDeleting(null)
      if (detail?.data?.[meta.pk] === deleting[meta.pk]) setDetail(null)
      finish(true)
      await load()
    } catch (err) {
      finish(false)
      setFormErr(err.message)
    } finally {
      setBusy(false)
    }
  }

  const shortLabels = { reinspection_required: "Reinspect", violations_found: "Violations", inspection_type: "Type", overall_rating: "Rating", inspection_id: "ID", project_id: "ID", inspector_name: "Inspector", project_name: "Project", manager_id: "Manager" }
  const shownFields = meta.fields.filter(f => visibleCols.has(f.name))
  const canWrite = !meta.readOnlyTable

  return (
    <div className="space-y-4">
      <Panel className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink">{meta.label}</h2>
            <p className="text-xs text-slate-500">{pagination.total.toLocaleString()} records in this view</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Button variant="secondary" size="sm" onClick={() => setColMenuOpen(o => !o)}>
                <Columns3 size={14} /> Columns
              </Button>
              {colMenuOpen && (
                <div className="absolute left-0 sm:left-auto sm:right-0 z-20 mt-1 w-56 rounded-lg border border-slate-200 bg-white p-3 shadow-xl">
                  <p className="mb-2 text-xs font-bold uppercase text-slate-500">Show / Hide Columns</p>
                  <div className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
                    {meta.fields.map(f => (
                      <label key={f.name} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={visibleCols.has(f.name)}
                          onChange={e => {
                            const next = new Set(visibleCols)
                            if (e.target.checked) next.add(f.name)
                            else if (next.size > 1) next.delete(f.name)
                            setVisibleCols(next)
                          }}
                        />
                        <span>{f.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <a
              href={`/api/admin/tables/${table}?${buildQuery({ format: 'csv' })}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download size={14} /> Export CSV
            </a>
            {canWrite && table !== 'roles' && (
              <Button size="sm" data-anim="plus" aria-expanded={editing?.mode==="create"} onClick={openCreate}>
                <Plus size={14} /> Add {meta.label.replace(/s$/, '')}
              </Button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className={'mt-4 grid gap-3 sm:grid-cols-2 ' + (milestones ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
          {milestones && (
            <label className="block text-xs font-semibold text-slate-600">Project
              <select className={inputClass + ' mt-1 py-2'} value={projectFilter}
                onChange={e => {
                  const project_id = e.target.value
                  setColFilters(prev => ({ ...prev, project_id }))
                  setPage(1)
                }}>
                <option value="">All projects</option>
                {lookups.projects?.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </label>
          )}
          <label className="relative block text-xs font-semibold text-slate-600">
            Search
            <div className="relative mt-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className={`${inputClass} pl-9 py-2`}
                placeholder={`Search ${meta.label.toLowerCase()}...`}
                value={q}
                onChange={e => { setQ(e.target.value); setPage(1) }}
              />
            </div>
          </label>
          {meta.statuses && (
            <label className="block text-xs font-semibold text-slate-600">
              {meta.statusCol === 'cost_category' || meta.statusCol === 'material_category' ? 'Category' : 'Status'}
              <select className={`${inputClass} mt-1 py-2`} value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}>
                <option value="">All</option>
                {meta.statuses.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          )}
          {meta.dateCol && (
            <>
              <label className="block text-xs font-semibold text-slate-600">
                From ({meta.dateCol.replace(/_/g, ' ')})
                <input type="date" className={`${inputClass} mt-1 py-2`} value={from} onChange={e => { setFrom(e.target.value); setPage(1) }} />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                To (inclusive)
                <input type="date" className={`${inputClass} mt-1 py-2`} value={to} onChange={e => { setTo(e.target.value); setPage(1) }} />
              </label>
            </>
          )}
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

        {/* Table */}
        <div className="admin-grid mt-4 overflow-x-auto rounded-lg border border-slate-200" tabIndex={0} aria-label={meta.label}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {shownFields.map(f => (
                  <th
                    key={f.name}
                    aria-sort={sort===f.name?(order==="asc"?"ascending":"descending"):"none"}
                    className={`cursor-pointer select-none text-xs uppercase ${f.type === 'money' ? 'text-right' : ''}`}
                  >
                    <button type="button" onClick={()=>toggleSort(f.name)} className="inline-flex items-center gap-1 uppercase">
                      {(f.name === 'project_id' && f.type !== 'pk') ? f.label : shortLabels[f.name] || f.label}
                      <ArrowUp size={12} data-sort={sort===f.name?order:"off"}/>
                    </button>
                  </th>
                ))}
                <th className="text-right text-xs uppercase">Actions</th>
              </tr>
              <tr className="bg-slate-50/70">
                {shownFields.map(f => (
                  <th key={`f-${f.name}`} className="py-1.5 px-2 font-normal">
                    {!(milestones && f.name === 'project_id') && !f.readOnly && f.type !== 'bool' && f.type !== 'date' && f.type !== 'datetime' && (
                      <input
                        className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-normal"
                        aria-label={'Filter by '+f.label} placeholder="Filter..."
                        value={colFilters[f.name] || ''}
                        onChange={e => { setColFilters(cf => ({ ...cf, [f.name]: e.target.value })); setPage(1) }}
                      />
                    )}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={shownFields.length + 1} className="py-10 text-center text-slate-500"><span className="load-status" aria-busy="true">Loading {meta.label.toLowerCase()}...</span></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={shownFields.length + 1} className="empty-state py-10 text-center text-slate-500">No matching records found.</td></tr>
              ) : (
                rows.map((row, idx) => (
                  <tr data-row={row[meta.pk]} key={row[meta.pk]} className={idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                    {shownFields.map(f => (
                      <td key={f.name} data-kind={f.type} className={f.type === 'money' ? 'text-right' : ''}>
                        {renderCell(f, row[f.name], row)}
                      </td>
                    ))}
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openDetail(row[meta.pk])} data-anim="expand" aria-label="Inspect" className="rounded p-1.5 text-slate-600 hover:bg-blue-50 hover:text-navy"><Eye size={15} /></button>
                        {canWrite && (
                          <button onClick={() => openEdit(row)} data-anim="expand" aria-label="Edit" className="rounded p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700"><Pencil size={15} /></button>
                        )}
                        {canWrite && table !== 'roles' && (
                          <button onClick={() => { setReason(''); setFormErr(''); setDeleting(row) }} data-anim="expand" aria-label="Delete" className="rounded p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={15} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex flex-col items-center justify-between gap-3 text-xs text-slate-600 sm:flex-row">
          <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button size="sm" variant="secondary" disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      </Panel>

      {/* Row Detail Drawer */}
      {detail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-navy/40 backdrop-blur-[1px]" onClick={() => setDetail(null)}>
          <aside className="record-drawer h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{meta.label}</p>
                <h3 className="text-xl font-bold text-ink">Record #{detail.data?.[meta.pk] ?? '...'}</h3>
              </div>
              <button onClick={() => setDetail(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </div>
            {detailLoading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading details...</p>
            ) : (
              <div className="mt-5 space-y-6">
                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm">
                  {meta.fields.map(f => (
                    <div key={f.name} className={f.type === 'textarea' ? 'col-span-2' : ''}>
                      <dt className="text-xs font-semibold text-slate-500">{f.label}</dt>
                      <dd className="mt-0.5 text-ink">{renderCell(f, detail.data[f.name], detail.data)}</dd>
                    </div>
                  ))}
                </dl>

                {detail.related && Object.entries(detail.related).map(([relName, list]) => (
                  <div key={relName}>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Related {relName.replace(/_/g, ' ')} ({list.length})
                    </h4>
                    {list.length === 0 ? (
                      <p className="text-xs text-slate-400">None</p>
                    ) : (
                      <div className="space-y-1.5">
                        {list.slice(0, 6).map((item, i) => (
                          <div key={i} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                            <span className="truncate font-medium text-ink">{Object.values(item).slice(0, 3).join(' · ')}</span>
                            <button onClick={() => go(`/admin/data/${relName}`)} className="font-semibold text-navy hover:underline">Open</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Record Change History ({detail.history?.length || 0})</h4>
                    <button
                      onClick={() => go(`/admin/history?table=${table}&record_id=${detail.data[meta.pk]}`)}
                      className="text-xs font-semibold text-navy hover:underline"
                    >
                      Open in Change History
                    </button>
                  </div>
                  {detail.history?.length === 0 ? (
                    <p className="text-xs text-slate-400">No recorded changes for this record.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detail.history.map(h => (
                        <li key={h.log_id} className="rounded-lg border border-slate-200 p-3 text-xs">
                          <div className="flex items-center gap-2">
                            <Badge value={h.action_type} />
                            <span className="font-medium text-ink">{describeAuditEntry(h)}</span>
                          </div>
                          {h.change_reason && <p className="mt-1 text-slate-600">Reason: {h.change_reason}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal open={!!editing} onClose={() => !busy && setEditing(null)} title={editing?.mode === 'create' ? `Create ${meta.label.replace(/s$/, '')}` : `Edit ${meta.label.replace(/s$/, '')} #${editing?.row?.[meta.pk]}`}>
        {editing && (
          <form onSubmit={saveForm} className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              {meta.fields.filter(f => f.type !== 'pk').map(f => {
                const val = editing.row[f.name] ?? ''
                const setVal = v => setEditing(prev => {
                  const row = { ...prev.row, [f.name]: v }
                  if (table === 'payment_certificates' && f.name === 'contract_id') row.milestone_id = ''
                  return { ...prev, row }
                })
                const isRead = f.readOnly

                if (f.type === 'fk') {
                  const certificate = table === 'payment_certificates' && f.name === 'milestone_id'
                  const contract = certificate && lookups.contracts?.find(c => c.id === Number(editing.row.contract_id))
                  const opts = (lookups[f.ref] || []).filter(o => !certificate ||
                    (contract && o.project_id === contract.project_id && o.status === 'Certified'))
                  const locked = milestones && f.name === 'project_id' && (editing.mode === 'edit' || !!projectFilter)
                  return (
                    <label key={f.name} className="block text-xs font-semibold text-slate-700">
                      {f.label}
                      <select className={`${inputClass} mt-1`} disabled={isRead || locked || (certificate && !contract)} required={f.required} value={val} onChange={e => setVal(e.target.value ? Number(e.target.value) : '')}>
                        <option value="">Select {f.label}...</option>
                        {opts.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                      {f.helper && <span className="mt-1 block font-normal text-slate-500">{f.helper}</span>}
                    </label>
                  )
                }
                if (f.type === 'select') {
                  return (
                    <label key={f.name} className="block text-xs font-semibold text-slate-700">
                      {f.label}
                      <select className={`${inputClass} mt-1`} disabled={isRead} required={f.required} value={val} onChange={e => setVal(e.target.value)}>
                        {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                      {f.helper && <span className="mt-1 block font-normal text-slate-500">{f.helper}</span>}
                    </label>
                  )
                }
                if (f.type === 'bool') {
                  return (
                    <label key={f.name} className="flex items-center gap-2 pt-5 text-xs font-semibold text-slate-700">
                      <input type="checkbox" disabled={isRead} checked={Boolean(val)} onChange={e => setVal(e.target.checked)} />
                      <span>{f.label}</span>
                    </label>
                  )
                }
                if (f.type === 'textarea') {
                  return (
                    <label key={f.name} className="col-span-2 block text-xs font-semibold text-slate-700">
                      {f.label}
                      <textarea rows={3} className={`${inputClass} mt-1`} disabled={isRead} required={f.required} maxLength={f.maxLength} value={val} onChange={e => setVal(e.target.value)} />
                    </label>
                  )
                }
                const inputType = f.type === 'date' ? 'date' : (f.type === 'money' || f.type === 'number' || f.type === 'pct' || f.type === 'score') ? 'number' : 'text'
                return (
                  <label key={f.name} className="block text-xs font-semibold text-slate-700">
                    {f.label}
                    <input
                      type={inputType}
                      className={`${inputClass} mt-1 ${isRead ? 'bg-slate-100 text-slate-500' : ''}`}
                      disabled={isRead}
                      required={!isRead && f.required}
                      min={f.min}
                      max={f.max}
                      step={f.step || (inputType === 'number' ? 'any' : undefined)}
                      maxLength={f.maxLength}
                      value={val}
                      onChange={e => setVal(e.target.value)}
                    />
                    {f.helper && <span className="mt-1 block font-normal text-slate-500">{f.helper}</span>}
                  </label>
                )
              })}
            </div>

            {!creatingProject && <label className="block border-t border-slate-200 pt-3 text-xs font-semibold text-slate-700">
              Reason for change (required for audit log)
              <input
                className={`${inputClass} mt-1`}
                required
                maxLength={255}
                placeholder="e.g. Updated project end date per client change order"
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
            </label>}

            {formErr && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{formErr}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving...' : creatingProject ? 'Create Project' : 'Save Changes'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={!!deleting} onClose={() => !busy && setDeleting(null)} title={`Delete ${meta.label.replace(/s$/, '')} #${deleting?.[meta.pk]}`}>
        {deleting && (
          <form onSubmit={confirmDelete} className="space-y-4 text-sm">
            <p className="text-slate-600">
              You are about to permanently delete <strong>{meta.label.replace(/s$/, '')} #{deleting[meta.pk]}</strong>. If other records depend on this row, the database foreign key constraints will block deletion.
            </p>
            <label className="block text-xs font-semibold text-slate-700">
              Reason for deletion (required for audit log)
              <input
                className={`${inputClass} mt-1`}
                required
                maxLength={255}
                placeholder="e.g. Duplicate test entry removed"
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
            </label>
            {formErr && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{formErr}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button>
              <Button type="submit" variant="danger" disabled={busy}>{busy ? 'Deleting...' : 'Confirm Delete'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
