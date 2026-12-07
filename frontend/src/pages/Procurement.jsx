import { useMemo, useState } from 'react'
import { AlertCircle, ArrowRight, Check, ChevronDown, CircleDollarSign, FileCheck2, Package, Search, ShieldAlert, Truck, X } from 'lucide-react'
import { useBuildSync, formatMoney } from '../context/BuildSyncContext'
import { Panel, SectionHeading, Button, inputClass } from '../components/Ui'
import Badge from '../components/Badge'
import Modal from '../components/Modal'

const materials = ['Cement', 'Steel', 'Bricks', 'Aggregates']
const urgencyOptions = ['Normal', 'High', 'Critical']
const materialFor = (request) => request.material_category || (
  /cement|opc/i.test(request.material_description) ? 'Cement'
    : /brick/i.test(request.material_description) ? 'Bricks'
      : /aggregate|crush|sand/i.test(request.material_description) ? 'Aggregates'
        : /steel|rebar|reinforcement|bar|plate|section|anchor/i.test(request.material_description) ? 'Steel' : 'Cement'
)

export default function Procurement() {
  const {
    data, activeRole, setActiveRole, activeProjectId, createRequest, approveRequest, rejectRequest,
    createPurchaseOrder, advancePurchaseOrder,
  } = useBuildSync()
  const [tab, setTab] = useState('requests')
  const [query, setQuery] = useState('')
  const [materialFilter, setMaterialFilter] = useState('All materials')
  const [modalRequest, setModalRequest] = useState(null)
  const [qty, setQty] = useState(1)
  const [quotePrices, setQuotePrices] = useState({})
  const [allocationId, setAllocationId] = useState('')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [selectedSupplierId, setSelectedSupplierId] = useState('')
  const [banner, setBanner] = useState(null)
  const [approvalIssue, setApprovalIssue] = useState(null)
  const [dispatchingId, setDispatchingId] = useState('')
  const [challanDraft, setChallanDraft] = useState('')
  const [form, setForm] = useState({ material_description: '', estimated_cost: '', urgency_level: 'Normal' })
  const projectIds = activeProjectId === 'all' ? data.Projects.map((item) => item.project_id) : [activeProjectId]
  const requests = data.Purchase_Requests.filter((item) => projectIds.includes(item.project_id))
  const pos = data.Purchase_Orders.filter((item) => projectIds.includes(item.project_id))
  const canRequest = activeRole === 'Site Engineer'
  const canApprove = ['Project Manager', 'Project Director'].includes(activeRole)
  const canProcure = ['Procurement Officer', 'Project Director'].includes(activeRole)
  const selectedProject = data.Projects.find((item) => item.project_id === (activeProjectId === 'all' ? projectIds[0] : activeProjectId))
  const filteredSuppliers = useMemo(() => data.Suppliers.filter((supplier) =>
    (materialFilter === 'All materials' || supplier.material_category === materialFilter) &&
    `${supplier.company_name} ${supplier.material_category} ${supplier.contact_person}`.toLowerCase().includes(query.toLowerCase()),
  ), [data.Suppliers, materialFilter, query])
  const quoteSuppliers = modalRequest ? data.Suppliers.filter((supplier) => supplier.material_category === materialFor(modalRequest)).slice(0, 4) : []
  const quoteAllocations = modalRequest ? data.Budget_Allocations.filter((item) => item.project_id === modalRequest.project_id) : []

  const showBanner = (message, tone = 'amber') => {
    setBanner({ message, tone })
    window.setTimeout(() => setBanner(null), 6500)
  }
  const submitRequest = async (event) => {
    event.preventDefault()
    if (!canRequest || !form.material_description.trim() || Number(form.estimated_cost) <= 0) return
    try {
      await createRequest({
        project_id: activeProjectId === 'all' ? selectedProject?.project_id : activeProjectId,
        material_description: form.material_description.trim(),
        estimated_cost: Number(form.estimated_cost),
        urgency_level: form.urgency_level,
      })
      setForm({ material_description: '', estimated_cost: '', urgency_level: 'Normal' })
      showBanner('Purchase request added to the approval queue.', 'green')
    } catch (error) {
      showBanner(error.message, 'red')
    }
  }
  const handleApprove = async (request) => {
    const result = await approveRequest(request.request_id)
    if (!result.ok) {
      if (result.escalation) setApprovalIssue({ ...result, request })
      else showBanner(result.reason, 'amber')
    }
    else showBanner('Request approved. Procurement can now compare supplier quotes.', 'green')
  }
  const handleReject = async (request) => {
    const result = await rejectRequest(request.request_id)
    if (result.ok) showBanner('Request rejected and audit logged.', 'amber')
    else showBanner(result.reason, 'red')
  }
  const openQuotes = (request) => {
    const matching = data.Suppliers.filter((supplier) => supplier.material_category === materialFor(request))
    if (!matching.length) {
      showBanner(`No suppliers are registered for ${materialFor(request)}. Add a supplier before creating a PO.`, 'amber')
      return
    }
    setQty(1)
    setQuotePrices({})
    setSelectedSupplierId('')
    setAllocationId(String(data.Budget_Allocations.find((item) => item.project_id === request.project_id)?.allocation_id || ''))
    setDeliveryDate('')
    setModalRequest(request)
  }
  const issueOrder = async (supplier) => {
    const request = modalRequest
    const quote = { quantity: Number(qty), unitPrice: Number(quotePrices[supplier.supplier_id]), allocationId, deliveryDate }
    const result = createPurchaseOrder(request, supplier, quote)
    const resolved = await result
    if (!resolved.ok) {
      if (resolved.budgetLock) setApprovalIssue({ ...resolved, budgetLock: true, request })
      else showBanner(resolved.reason, 'red')
      return
    }
    setModalRequest(null)
    setTab('orders')
    showBanner(`PO-${resolved.po.po_id} issued to ${supplier.company_name}. Budget commitment updated.`, 'green')
  }
  const updateStatus = async (po, nextStatus, challan = '') => {
    const result = await advancePurchaseOrder(po.po_id, nextStatus, challan)
    if (!result.ok) showBanner(result.reason, 'red')
    else {
      setDispatchingId('')
      setChallanDraft('')
      showBanner(`${po.po_id} moved to ${nextStatus}.`, 'green')
    }
  }
  const openDispatch = (po) => {
    setDispatchingId(po.po_id)
    setChallanDraft(po.delivery_challan_no || '')
  }
  const tabItems = [
    { id: 'requests', label: 'Purchase requests', count: requests.filter((item) => item.approval_status === 'Pending').length },
    { id: 'orders', label: 'Purchase orders', count: pos.length },
    { id: 'suppliers', label: 'Suppliers directory' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-slate-500">Supply chain</p><h2 className="mt-1 text-xl font-bold tracking-tight text-ink">Procurement pipeline</h2><p className="mt-1 text-sm leading-6 text-slate-600">Track requests from site approval through supplier selection to delivery.</p></div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500"><ShieldAlert size={14} className="text-amber-500" /> Budget variance locks enabled</div>
      </div>
      {banner && <div role="status" className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${banner.tone === 'red' ? 'border-rose-200 bg-rose-50 text-rose-700' : banner.tone === 'green' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}><AlertCircle size={15} className="mt-px shrink-0" />{banner.message}</div>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MiniStat label="Requests in view" value={requests.length} icon={FileCheck2} />
        <MiniStat label="Awaiting approval" value={requests.filter((item) => item.approval_status === 'Pending').length} icon={AlertCircle} tone="amber" />
        <MiniStat label="Open purchase orders" value={pos.filter((item) => item.po_status !== 'Paid').length} icon={Truck} />
        <MiniStat label="PO commitments" value={formatMoney(pos.filter((item) => item.po_status !== 'Paid').reduce((sum, item) => sum + item.total_po_value, 0), true)} icon={CircleDollarSign} tone="blue" />
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap gap-1 border-b border-slate-100 px-4 pt-3 sm:px-6">
          {tabItems.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`relative flex items-center gap-2 px-3 py-3 text-xs font-semibold transition ${tab === item.id ? 'text-navy' : 'text-slate-400 hover:text-slate-700'}`}>
            {item.label}{item.count !== undefined && <span className={`rounded-full px-1.5 py-0.5 text-[11px] ${tab === item.id ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>{item.count}</span>}
            {tab === item.id && <i className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-navy" />}
          </button>)}
        </div>

        {tab === 'requests' && <div className="grid xl:grid-cols-[minmax(0,1.35fr)_minmax(290px,.65fr)]">
          <div className="p-5 sm:p-6">
            <SectionHeading eyebrow="Demand register" title="Site purchase requests" />
            <div className="space-y-3">
              {requests.map((request) => {
                const project = data.Projects.find((item) => item.project_id === request.project_id)
                const createdPo = data.Purchase_Orders.find((item) => item.request_id === request.request_id)
                return <div key={request.request_id} className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-[220px] flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-xs font-bold text-slate-800">{request.material_description}</h3><Badge>{request.urgency_level}</Badge></div><p className="mt-1.5 text-xs text-slate-400">{request.request_id} · {project?.project_name} · Raised by {request.requester_name}</p><p className="mt-2 text-xs text-slate-500">{materialFor(request)} · {new Date(`${request.request_date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p></div>
                    <div className="text-right"><p className="text-xs font-bold text-slate-800">{formatMoney(request.estimated_cost)}</p><div className="mt-1"><Badge>{request.approval_status}</Badge></div></div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <p className="text-xs text-slate-400">{request.approval_status === 'Approved' ? `Approved by ${request.approved_by_name || 'Project Manager'}` : request.approval_status === 'Rejected' ? `Reviewed by ${request.approved_by_name || 'Project Manager'}` : 'Awaiting project authorization'}</p>
                    <div className="flex gap-2">
                      {request.approval_status === 'Pending' && <><Button size="sm" variant="secondary" disabled={!canApprove} title={!canApprove ? 'Approval is restricted to Managers and Directors' : 'Reject request'} onClick={() => handleReject(request)}><X size={12} /> Reject</Button><Button size="sm" disabled={!canApprove} title={!canApprove ? 'Approval is restricted to Managers and Directors' : 'Approve request'} onClick={() => handleApprove(request)}><Check size={12} /> Approve</Button></>}
                      {request.approval_status === 'Approved' && !createdPo && <Button size="sm" disabled={!canProcure} title={!canProcure ? 'Only Procurement or Director can issue a PO' : 'Compare vendor quotes'} onClick={() => openQuotes(request)}><Package size={12} /> Compare quotes</Button>}
                      {createdPo && <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"><FileCheck2 size={12} /> {createdPo.po_id} · {createdPo.po_status}</span>}
                    </div>
                  </div>
                </div>
              })}
              {requests.length === 0 && <p className="rounded-xl bg-slate-50 p-8 text-center text-xs text-slate-400">No purchase requests in this project view.</p>}
            </div>
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 p-5 sm:p-6 xl:border-l xl:border-t-0">
            <SectionHeading eyebrow="Site workflow" title="Raise a demand list" />
            {canRequest ? <form onSubmit={submitRequest} className="space-y-3">
              <FormField label="Material / work description"><input required value={form.material_description} onChange={(event) => setForm({ ...form, material_description: event.target.value })} placeholder="e.g. OPC cement for raft pour" className={inputClass} /></FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Estimated cost (PKR)"><input required min="1" type="number" value={form.estimated_cost} onChange={(event) => setForm({ ...form, estimated_cost: event.target.value })} placeholder="0" className={inputClass} /></FormField>
                <FormField label="Urgency"><select value={form.urgency_level} onChange={(event) => setForm({ ...form, urgency_level: event.target.value })} className={inputClass}>{urgencyOptions.map((item) => <option key={item}>{item}</option>)}</select></FormField>
              </div>
              {selectedProject && <p className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2.5 text-xs text-blue-800">Requesting against <strong>{selectedProject.project_name}</strong>. The allocation is selected when a purchase order is issued.</p>}
              <Button className="w-full" type="submit"><FileCheck2 size={14} /> Submit purchase request</Button>
              <p className="text-center text-[11px] text-slate-400">Only the Site Engineer role can raise daily demand lists.</p>
            </form> : <RoleGuidance role={activeRole} required="Site Engineer" />}
          </div>
        </div>}

        {tab === 'orders' && <div className="p-5 sm:p-6">
          <SectionHeading eyebrow="Commercial commitments" title="Purchase orders & delivery challans" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400"><th className="pb-3">Purchase order</th><th className="pb-3">Supplier</th><th className="pb-3">Project / request</th><th className="pb-3">Amount</th><th className="pb-3">Challan</th><th className="pb-3">Status</th><th className="pb-3 text-right">Next action</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pos.map((po) => {
                  const supplier = data.Suppliers.find((item) => item.supplier_id === po.supplier_id)
                  const request = data.Purchase_Requests.find((item) => item.request_id === po.request_id)
                  const steps = ['Issued', 'Delivered', 'Paid']
                  const next = steps[steps.indexOf(po.po_status) + 1]
                  return <tr key={po.po_id}>
                    <td className="py-3.5"><p className="text-xs font-bold text-slate-700">{po.po_id}</p><p className="mt-1 text-[11px] text-slate-400">{po.quantity.toLocaleString()} units · {po.order_date}</p></td>
                    <td className="py-3.5 text-[11px] font-semibold text-slate-600">{supplier?.company_name || '—'}<p className="mt-1 text-[11px] font-normal text-slate-400">{supplier?.material_category}</p></td>
                    <td className="py-3.5 text-xs text-slate-500">{request?.request_id}<p className="mt-1 max-w-[150px] truncate text-[11px] text-slate-400">{request?.material_description}</p></td>
                    <td className="py-3.5 text-[11px] font-bold text-slate-700">{formatMoney(po.total_po_value, true)}</td>
                    <td className="py-3.5 text-xs font-medium text-slate-500">{po.delivery_challan_no || '—'}</td>
                    <td className="py-3.5"><Badge>{po.po_status}</Badge></td>
                    <td className="py-3.5 text-right">{next ? next === 'Delivered' && dispatchingId === po.po_id ? <div className="ml-auto flex max-w-[250px] items-center justify-end gap-1.5">
                      <input aria-label={`Delivery challan for ${po.po_id}`} value={challanDraft} onChange={(event) => setChallanDraft(event.target.value)} placeholder="Challan no." className="w-28 rounded-md border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-blue-400" />
                      <Button size="sm" disabled={!challanDraft.trim() || !canProcure} onClick={() => updateStatus(po, next, challanDraft.trim())}>Save</Button>
                      <button aria-label="Cancel dispatch" onClick={() => setDispatchingId('')} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100"><X size={13} /></button>
                    </div> : <Button size="sm" variant="secondary" disabled={!canProcure} title={!canProcure ? 'Procurement Officer role required' : `Advance to ${next}`} onClick={() => next === 'Delivered' ? openDispatch(po) : updateStatus(po, next)}>{next === 'Delivered' ? 'Log delivery' : 'Mark paid'} <ArrowRight size={12} /></Button> : <span className="text-xs font-semibold text-emerald-600">Complete</span>}</td>
                  </tr>
                })}
              </tbody>
            </table>
            {!pos.length && <div className="py-12 text-center"><Package className="mx-auto text-slate-300" size={26} /><p className="mt-2 text-xs text-slate-500">No purchase orders created for this view yet.</p><button onClick={() => setTab('requests')} className="mt-2 text-[11px] font-semibold text-blue-700">Review approved requests</button></div>}
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-4 text-slate-500"><Truck size={14} className="mt-0.5 text-blue-600" /> Recording delivery requires a challan. The database transfers the commitment to spend on receipt.</div>
        </div>}

        {tab === 'suppliers' && <div className="p-5 sm:p-6">
          <SectionHeading eyebrow="Approved supplier register" title="Supplier directory" />
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <label className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search supplier, contact or material…" className={`${inputClass} pl-9`} /></label>
            <label className="relative"><select value={materialFilter} onChange={(event) => setMaterialFilter(event.target.value)} className={`${inputClass} appearance-none pr-8 sm:w-48`}><option>All materials</option>{materials.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></label>
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[670px] text-left">
            <thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400"><th className="pb-3">Supplier</th><th className="pb-3">Material category</th><th className="pb-3">Contact</th><th className="pb-3">Reliability</th><th className="pb-3">Email</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{filteredSuppliers.map((supplier) => <tr key={supplier.supplier_id} className="hover:bg-slate-50/60">
              <td className="py-3.5"><p className="text-xs font-bold text-slate-700">{supplier.company_name}</p><p className="mt-1 text-[11px] text-slate-400">{supplier.supplier_id}</p></td>
              <td className="py-3.5"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{supplier.material_category}</span></td>
              <td className="py-3.5 text-xs text-slate-600">{supplier.contact_person}<p className="mt-1 text-[11px] text-slate-400">{supplier.phone}</p></td>
              <td className="py-3.5"><span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700"><span className="text-amber-400">★</span>{supplier.reliability_score.toFixed(1)}<span className="text-[11px] font-normal text-slate-400">/ 5</span></span></td>
              <td className="py-3.5 text-xs text-slate-500">{supplier.email}</td>
            </tr>)}</tbody>
          </table>
          {!filteredSuppliers.length && <p className="py-8 text-center text-xs text-slate-400">No suppliers match the selected filters.</p>}
          </div>
        </div>}
      </Panel>

      <Modal open={Boolean(modalRequest)} onClose={() => setModalRequest(null)} title="Compare supplier quotes" description={modalRequest ? `${modalRequest.material_description} · ${modalRequest.request_id} · ${materialFor(modalRequest)}` : ''} size="max-w-3xl">
        {modalRequest && <div>
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Approved estimate</p><p className="mt-1 text-sm font-bold text-slate-800">{formatMoney(modalRequest.estimated_cost)}</p><p className="mt-1 text-xs text-slate-500">Enter each supplier’s actual quoted unit rate.</p></div>
            <label className="text-xs font-semibold text-slate-600">Quantity<input type="number" min="0.01" step="0.01" value={qty} onChange={(event) => setQty(event.target.value)} className={`${inputClass} mt-1.5 w-full sm:w-32`} /></label>
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Budget allocation<select required value={allocationId} onChange={(event) => setAllocationId(event.target.value)} className={`${inputClass} mt-1.5`}><option value="">Select allocation…</option>{quoteAllocations.map((item) => <option key={item.allocation_id} value={item.allocation_id}>{item.cost_category} · {formatMoney(item.variance, true)} available</option>)}</select></label>
            <label className="text-xs font-semibold text-slate-600">Expected delivery date<input type="date" min={new Date().toISOString().slice(0, 10)} value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} className={`${inputClass} mt-1.5`} /></label>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[680px] text-left"><thead className="bg-slate-50"><tr className="text-[11px] font-bold uppercase tracking-wider text-slate-400"><th className="px-3 py-3">Supplier</th><th className="px-3 py-3">Reliability</th><th className="px-3 py-3">Quoted unit rate</th><th className="px-3 py-3">Quoted total</th><th className="px-3 py-3 text-right">Select</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{quoteSuppliers.map((supplier, index) => {
                const price = Number(quotePrices[supplier.supplier_id] || 0)
                const total = price * Number(qty || 0)
                return <tr key={supplier.supplier_id} className={selectedSupplierId === String(supplier.supplier_id) ? 'bg-amber-50/50' : ''}>
                  <td className="px-3 py-3"><label className="flex items-start gap-2"><input aria-label={`Select ${supplier.company_name}`} type="radio" name="supplier-quote" checked={selectedSupplierId === String(supplier.supplier_id)} onChange={() => setSelectedSupplierId(String(supplier.supplier_id))} className="mt-0.5 accent-amber-700" /><span><span className="block text-xs font-bold text-slate-700">{supplier.company_name}</span><span className="mt-1 block text-[11px] text-slate-400">{supplier.contact_person}</span></span></label></td>
                  <td className="px-3 py-3"><span className="text-xs font-bold text-slate-700">{Number(supplier.reliability_score).toFixed(1)} / 5</span></td>
                  <td className="px-3 py-3"><input aria-label={`Quoted unit rate from ${supplier.company_name}`} required type="number" min="0.01" step="0.01" value={quotePrices[supplier.supplier_id] || ''} onChange={(event) => setQuotePrices((current) => ({ ...current, [supplier.supplier_id]: event.target.value }))} className="w-36 rounded-md border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-blue-400" /></td>
                  <td className="px-3 py-3 text-xs font-bold text-slate-800">{price ? formatMoney(total) : '—'}</td>
                  <td className="px-3 py-3 text-right"><Button size="sm" disabled={selectedSupplierId !== String(supplier.supplier_id) || !price || !allocationId || Number(qty) <= 0} onClick={() => issueOrder(supplier)}>Issue PO</Button></td>
                </tr>
              })}</tbody>
            </table>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs text-slate-500"><AlertCircle size={13} className="mt-px shrink-0 text-amber-500" />Choose the supplier, record its quoted rate and select a cost allocation. The database blocks orders that exceed remaining budget.</p>
        </div>}
      </Modal>
      <Modal open={Boolean(approvalIssue)} onClose={() => setApprovalIssue(null)}
        title={approvalIssue?.budgetLock ? 'Budget variance lock' : 'Approval authority escalation'}
        description={approvalIssue?.budgetLock ? 'The order cannot be issued because it exceeds the remaining approved allocation.' : 'This demand is above the assigned Project Manager’s delegated limit.'}>
        {approvalIssue && <div>
          <div className={`rounded-xl border p-4 ${approvalIssue.budgetLock ? 'border-rose-200 bg-rose-50' : 'border-amber-200 bg-amber-50'}`}>
          <div className="flex items-start gap-3"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${approvalIssue.budgetLock ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}><ShieldAlert size={18} /></span><div><p className={`text-xs font-bold ${approvalIssue.budgetLock ? 'text-rose-800' : 'text-amber-900'}`}>{approvalIssue.budgetLock ? 'Budget variance lock' : 'Director approval required'}</p><p className={`mt-1.5 text-[11px] leading-5 ${approvalIssue.budgetLock ? 'text-rose-700' : 'text-amber-800'}`}>{approvalIssue.reason}</p></div></div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-xs text-slate-500">{approvalIssue.request.material_description}</span><strong className="text-[11px] text-slate-700">{formatMoney(approvalIssue.request.estimated_cost)}</strong></div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setApprovalIssue(null)}>Close</Button>
            {approvalIssue.escalation && activeRole !== 'Project Director' && <Button variant="amber" onClick={() => { setActiveRole('Project Director'); setApprovalIssue(null) }}>Switch to Project Director</Button>}
          </div>
        </div>}
      </Modal>
    </div>
  )
}

function MiniStat({ label, value, icon: Icon, tone = 'slate' }) {
  const toneClass = tone === 'amber' ? 'bg-amber-50 text-amber-700' : tone === 'blue' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
  return <div className="rounded-xl border border-slate-200/90 bg-white p-3.5"><div className="flex justify-between"><p className="text-xs font-medium text-slate-500">{label}</p><span className={`grid h-7 w-7 place-items-center rounded-lg ${toneClass}`}><Icon size={14} /></span></div><p className="mt-2 text-lg font-extrabold text-ink">{value}</p></div>
}

function FormField({ label, children }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}<span className="mt-1.5 block">{children}</span></label>
}

function RoleGuidance({ role, required }) {
  return <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5">
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700"><ShieldAlert size={17} /></span>
    <p className="mt-3 text-xs font-bold text-slate-700">Switch role to submit demand</p>
    <p className="mt-1.5 text-xs leading-4 text-slate-500">This workflow is available to the <strong>{required}</strong> role. You are currently simulating <strong>{role}</strong>.</p>
  </div>
}
