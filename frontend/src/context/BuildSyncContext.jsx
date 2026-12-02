import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { initialData, roles } from '../data/mockData'

const STORAGE_KEY = 'buildsync-demo-v1'
const BuildSyncContext = createContext(null)

let idSequence = 0
const makeId = (prefix) => `${prefix}-${Date.now().toString(36).toUpperCase()}${(++idSequence).toString(36).toUpperCase()}`
const stamp = () => new Date().toISOString()

function readSavedData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return initialData
    const parsed = JSON.parse(saved)
    return Object.keys(initialData).every((key) => Array.isArray(parsed[key])) ? parsed : initialData
  } catch (error) {
    console.error('Unable to read BuildSync demo data from localStorage.', error)
    return initialData
  }
}

function audit(data, role, action, table, recordId, oldValue, newValue) {
  const entry = {
    log_id: makeId('LOG'),
    action_timestamp: stamp(),
    user_role: role,
    action_type: action,
    table_affected: table,
    record_id_affected: recordId,
    old_value: oldValue || '—',
    new_value: newValue || '—',
  }
  return { ...data, Audit_Logs: [entry, ...data.Audit_Logs] }
}

export function BuildSyncProvider({ children }) {
  const [data, setData] = useState(readSavedData)
  const [activeRole, setActiveRole] = useState(roles[0])
  const [activeProjectId, setActiveProjectId] = useState('PRJ-001')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch (error) {
      console.error('Unable to persist BuildSync demo data to localStorage.', error)
    }
  }, [data])

  const resetDemo = useCallback(() => {
    setData(initialData)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch (error) {
      console.error('Unable to clear BuildSync demo data from localStorage.', error)
    }
  }, [])

  const createRecord = useCallback((table, record, idField, prefix) => {
    const created = { ...record, [idField]: record[idField] || makeId(prefix) }
    setData((current) => {
      const withRecord = { ...current, [table]: [created, ...current[table]] }
      return audit(withRecord, activeRole, 'INSERT', table, created[idField], '—', JSON.stringify(created))
    })
    return created
  }, [activeRole])

  const updateRecord = useCallback((table, idField, id, updates) => {
    setData((current) => {
      const previous = current[table].find((item) => item[idField] === id)
      if (!previous) return current
      const updated = { ...previous, ...updates }
      const next = { ...current, [table]: current[table].map((item) => item[idField] === id ? updated : item) }
      return audit(next, activeRole, 'UPDATE', table, id, JSON.stringify(previous), JSON.stringify(updated))
    })
  }, [activeRole])

  const createRequest = useCallback((request) => createRecord('Purchase_Requests', {
    ...request, approval_status: 'Pending', approved_by: '', request_date: new Date().toISOString().slice(0, 10),
  }, 'request_id', 'REQ'), [createRecord])

  const approveRequest = useCallback((requestId) => {
    const request = data.Purchase_Requests.find((item) => item.request_id === requestId)
    if (!request || request.approval_status !== 'Pending') return { ok: false, reason: 'This request is no longer pending.' }
    if (!['Project Manager', 'Project Director'].includes(activeRole)) {
      return { ok: false, reason: 'Approval is restricted to Project Managers and Project Directors.' }
    }
    const project = data.Projects.find((item) => item.project_id === request.project_id)
    const manager = data.Project_Managers.find((item) => item.manager_id === project?.manager_id)
    const authority = activeRole === 'Project Director' ? 500000000 : (manager?.approval_authority_limit || 0)
    if (request.estimated_cost > authority) {
      return {
        ok: false,
        escalation: true,
        reason: `This request is above ${activeRole === 'Project Director' ? 'the Director' : manager?.full_name + "'s"} approval ceiling of ${formatMoney(authority)}. Escalate to a Project Director.`,
      }
    }
    const allocation = data.Budget_Allocations.find((item) => item.project_id === request.project_id && item.cost_category === request.cost_category)
    const remaining = allocation ? allocation.allocated_amount - allocation.spent_to_date - allocation.committed_amount : 0
    if (!allocation || request.estimated_cost > remaining) {
      return {
        ok: false,
        budgetLock: true,
        reason: `Budget variance lock: ${formatMoney(remaining)} remains in ${request.cost_category}, but this request is ${formatMoney(request.estimated_cost)}.`,
      }
    }
    updateRecord('Purchase_Requests', 'request_id', requestId, {
      approval_status: 'Approved',
      approved_by: activeRole === 'Project Director' ? 'Project Director' : manager?.full_name || 'Project Manager',
    })
    return { ok: true }
  }, [activeRole, data, updateRecord])

  const rejectRequest = useCallback((requestId) => {
    if (!['Project Manager', 'Project Director'].includes(activeRole)) return false
    updateRecord('Purchase_Requests', 'request_id', requestId, { approval_status: 'Rejected' })
    return true
  }, [activeRole, updateRecord])

  const createPurchaseOrder = useCallback((request, supplier, quote) => {
    const total = quote.quantity * quote.unitPrice
    const allocation = data.Budget_Allocations.find((item) => item.project_id === request.project_id && item.cost_category === request.cost_category)
    if (!allocation || total > allocation.allocated_amount - allocation.spent_to_date - allocation.committed_amount) {
      return { ok: false, reason: 'Budget variance lock: the selected quote exceeds the remaining category allocation.' }
    }
    const po = {
      po_id: makeId('PO'), request_id: request.request_id, supplier_id: supplier.supplier_id,
      project_id: request.project_id, quantity: quote.quantity, unit_price: quote.unitPrice,
      total_po_value: total, delivery_challan_no: '', order_date: new Date().toISOString().slice(0, 10),
      delivery_date: '', po_status: 'Issued',
    }
    setData((current) => {
      const next = {
        ...current,
        Purchase_Orders: [po, ...current.Purchase_Orders],
        Budget_Allocations: current.Budget_Allocations.map((item) => item.allocation_id === allocation.allocation_id
          ? { ...item, committed_amount: item.committed_amount + total, variance: item.variance - total }
          : item),
        Purchase_Requests: current.Purchase_Requests.map((item) => item.request_id === request.request_id
          ? { ...item, approval_status: 'Approved' }
          : item),
      }
      const withPoLog = audit(next, activeRole, 'INSERT', 'Purchase_Orders', po.po_id, '—', JSON.stringify(po))
      return audit(withPoLog, activeRole, 'UPDATE', 'Budget_Allocations', allocation.allocation_id,
        JSON.stringify(allocation), JSON.stringify({ ...allocation, committed_amount: allocation.committed_amount + total }))
    })
    return { ok: true, po }
  }, [activeRole, data])

  const advancePurchaseOrder = useCallback((poId, nextStatus, challan = '') => {
    const po = data.Purchase_Orders.find((item) => item.po_id === poId)
    if (!po) return { ok: false, reason: 'Purchase order not found.' }
    const steps = ['Issued', 'Dispatched', 'Delivered', 'Paid']
    if (steps.indexOf(nextStatus) !== steps.indexOf(po.po_status) + 1) return { ok: false, reason: 'Purchase order status must advance one step at a time.' }
    const allocation = data.Budget_Allocations.find((item) => item.project_id === po.project_id &&
      data.Purchase_Requests.find((request) => request.request_id === po.request_id)?.cost_category === item.cost_category)
    const updated = {
      ...po, po_status: nextStatus,
      ...(nextStatus === 'Dispatched' ? { delivery_challan_no: challan || `DC-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}` } : {}),
      ...(nextStatus === 'Delivered' ? { delivery_date: new Date().toISOString().slice(0, 10) } : {}),
    }
    setData((current) => {
      let next = { ...current, Purchase_Orders: current.Purchase_Orders.map((item) => item.po_id === poId ? updated : item) }
      next = audit(next, activeRole, 'UPDATE', 'Purchase_Orders', poId, po.po_status, nextStatus)
      if (nextStatus === 'Paid' && allocation) {
        const revised = { ...allocation, committed_amount: allocation.committed_amount - po.total_po_value, spent_to_date: allocation.spent_to_date + po.total_po_value, variance: allocation.variance }
        next = { ...next, Budget_Allocations: next.Budget_Allocations.map((item) => item.allocation_id === allocation.allocation_id ? revised : item) }
        next = audit(next, activeRole, 'UPDATE', 'Budget_Allocations', allocation.allocation_id, JSON.stringify(allocation), JSON.stringify(revised))
      }
      return next
    })
    return { ok: true }
  }, [activeRole, data])

  const updateMilestone = useCallback((milestoneId, updates) => updateRecord('Milestones', 'milestone_id', milestoneId, updates), [updateRecord])
  const certifyMilestone = useCallback((milestoneId) => {
    if (!['Project Manager', 'Project Director'].includes(activeRole)) return false
    const milestone = data.Milestones.find((item) => item.milestone_id === milestoneId)
    if (!milestone || milestone.completion_pct < 100) return false
    updateRecord('Milestones', 'milestone_id', milestoneId, { status: 'Certified', actual_end: new Date().toISOString().slice(0, 10) })
    return true
  }, [activeRole, data.Milestones, updateRecord])

  const addPaymentCertificate = useCallback((contract, milestone) => {
    const gross = milestone.milestone_value
    const retention = Math.round(gross * contract.retention_pct / 100)
    return createRecord('Payment_Certificates', {
      contract_id: contract.contract_id, milestone_id: milestone.milestone_id,
      certified_by: data.Project_Managers.find((item) => item.manager_id === data.Projects.find((p) => p.project_id === contract.project_id)?.manager_id)?.full_name || 'Project Director',
      gross_amount: gross, retention_deducted: retention, net_payment_due: gross - retention,
      certificate_date: new Date().toISOString().slice(0, 10), payment_date: '', payment_status: 'Draft',
    }, 'certificate_id', 'PC')
  }, [createRecord, data])

  const updateCertificateStatus = useCallback((certificateId, status) => {
    const cert = data.Payment_Certificates.find((item) => item.certificate_id === certificateId)
    const sequence = ['Draft', 'Approved', 'Paid']
    if (!cert || sequence.indexOf(status) !== sequence.indexOf(cert.payment_status) + 1) return false
    if (status === 'Approved' && !['Project Manager', 'Project Director'].includes(activeRole)) return false
    if (status === 'Paid' && activeRole !== 'Project Director') return false
    updateRecord('Payment_Certificates', 'certificate_id', certificateId, {
      payment_status: status, ...(status === 'Paid' ? { payment_date: new Date().toISOString().slice(0, 10) } : {}),
    })
    return true
  }, [activeRole, data.Payment_Certificates, updateRecord])

  const toggleBlacklist = useCallback((subcontractorId) => {
    const contractor = data.Subcontractors.find((item) => item.subcontractor_id === subcontractorId)
    if (contractor) updateRecord('Subcontractors', 'subcontractor_id', subcontractorId, { blacklist_flag: !contractor.blacklist_flag })
  }, [data.Subcontractors, updateRecord])

  const addContract = useCallback((contract) => {
    const subcontractor = data.Subcontractors.find((item) => item.subcontractor_id === contract.subcontractor_id)
    if (subcontractor?.blacklist_flag) return { ok: false, reason: 'Contract blocked: this subcontractor is currently blacklisted.' }
    return { ok: true, contract: createRecord('Contracts', contract, 'contract_id', 'CT') }
  }, [createRecord, data.Subcontractors])

  const addInspection = useCallback((inspection) => createRecord('Site_Inspections', inspection, 'inspection_id', 'IN'), [createRecord])

  const value = useMemo(() => ({
    data, activeRole, setActiveRole, activeProjectId, setActiveProjectId, resetDemo,
    createRequest, approveRequest, rejectRequest, createPurchaseOrder, advancePurchaseOrder,
    updateMilestone, certifyMilestone, addPaymentCertificate, updateCertificateStatus,
    toggleBlacklist, addContract, addInspection, updateRecord,
  }), [
    data, activeRole, activeProjectId, resetDemo, createRequest, approveRequest, rejectRequest,
    createPurchaseOrder, advancePurchaseOrder, updateMilestone, certifyMilestone, addPaymentCertificate,
    updateCertificateStatus, toggleBlacklist, addContract, addInspection, updateRecord,
  ])
  return <BuildSyncContext.Provider value={value}>{children}</BuildSyncContext.Provider>
}

export function useBuildSync() {
  const context = useContext(BuildSyncContext)
  if (!context) throw new Error('useBuildSync must be used within BuildSyncProvider.')
  return context
}

export function formatMoney(value, compact = false) {
  if (compact) {
    if (Math.abs(value) >= 1000000000) return `PKR ${(value / 1000000000).toFixed(1)}B`
    if (Math.abs(value) >= 1000000) return `PKR ${(value / 1000000).toFixed(value >= 10000000 ? 0 : 1)}M`
  }
  return `PKR ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(value || 0)}`
}
