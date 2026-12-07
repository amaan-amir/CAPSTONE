import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../data/api'
import { roles } from '../data/appConfig'

const BuildSyncContext = createContext(null)
const tableRoutes = {
  Project_Managers: 'project-managers',
  Projects: 'projects',
  Milestones: 'milestones',
  Budget_Allocations: 'budget-allocations',
  Subcontractors: 'subcontractors',
  Contracts: 'contracts',
  Site_Inspections: 'site-inspections',
  Payment_Certificates: 'payment-certificates',
  Suppliers: 'suppliers',
  Purchase_Requests: 'purchase-requests',
  Purchase_Orders: 'purchase-orders',
}
const idFields = {
  Project_Managers: 'manager_id',
  Projects: 'project_id',
  Milestones: 'milestone_id',
  Budget_Allocations: 'allocation_id',
  Subcontractors: 'subcontractor_id',
  Contracts: 'contract_id',
  Site_Inspections: 'inspection_id',
  Payment_Certificates: 'certificate_id',
  Suppliers: 'supplier_id',
  Purchase_Requests: 'request_id',
  Purchase_Orders: 'po_id',
}

function emptyData() {
  return {
    Project_Managers: [], Projects: [], Milestones: [], Budget_Allocations: [],
    Subcontractors: [], Contracts: [], Site_Inspections: [], Payment_Certificates: [],
    Suppliers: [], Purchase_Requests: [], Purchase_Orders: [], Audit_Logs: [],
  }
}

function normalizeProjectId(value) {
  if (value === 'all') return 'all'
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : value
}

export function BuildSyncProvider({ children }) {
  const [data, setData] = useState(emptyData)
  const [activeRole, setActiveRoleState] = useState(() => {
    try {
      const saved = localStorage.getItem('buildsync-session')
      return roles.includes(saved) ? saved : roles[0]
    } catch {
      return roles[0]
    }
  })
  const [activeProjectId, setActiveProjectIdState] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')

  const setActiveRole = useCallback((role) => {
    if (roles.includes(role)) setActiveRoleState(role)
  }, [])
  const setActiveProjectId = useCallback((projectId) => {
    setActiveProjectIdState(normalizeProjectId(projectId))
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const result = await apiRequest('/bootstrap', { role: activeRole })
      setData(result)
      setLoaded(true)
      setLoadError('')
      setActiveProjectIdState((current) => {
        const assignedId = result.Subcontractors[0]?.subcontractor_id
        const visibleProjects = activeRole === 'Subcontractor'
          ? result.Projects.filter((project) => result.Contracts.some(
            (contract) => contract.subcontractor_id === assignedId && contract.project_id === project.project_id,
          ))
          : result.Projects
        if (current === 'all' || visibleProjects.some((project) => project.project_id === current)) return current
        return visibleProjects[0]?.project_id ?? 'all'
      })
      return result
    } catch (error) {
      setLoadError(error.message)
      throw error
    } finally {
      setLoading(false)
    }
  }, [activeRole])

  useEffect(() => {
    refresh().catch(() => {})
  }, [refresh])

  const managerFor = useCallback((projectId, role = activeRole) => {
    if (role === 'Project Director') {
      return [...data.Project_Managers].sort(
        (a, b) => Number(b.approval_authority_limit) - Number(a.approval_authority_limit),
      )[0]
    }
    const project = data.Projects.find((item) => item.project_id === Number(projectId))
      || data.Projects.find((item) => item.project_id === projectId)
    return data.Project_Managers.find((item) => item.manager_id === project?.manager_id)
      || data.Project_Managers[0]
  }, [activeRole, data.Project_Managers, data.Projects])

  const perform = useCallback(async (path, method, body) => {
    setSaving(true)
    setActionError('')
    try {
      const payload = await apiRequest(path, {
        role: activeRole,
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      await refresh()
      return payload.data
    } catch (error) {
      setActionError(error.message)
      throw error
    } finally {
      setSaving(false)
    }
  }, [activeRole, refresh])

  const createRequest = useCallback(async (request) => {
    const actor = managerFor(request.project_id, 'Project Manager')
    if (!actor) throw new Error('No project manager is configured for this project.')
    return perform('/purchase-requests', 'POST', {
      project_id: Number(request.project_id),
      requested_by: actor.manager_id,
      material_description: request.material_description,
      estimated_cost: Number(request.estimated_cost),
      urgency_level: request.urgency_level,
    })
  }, [managerFor, perform])

  const approveRequest = useCallback(async (requestId) => {
    const request = data.Purchase_Requests.find((item) => item.request_id === Number(requestId))
      || data.Purchase_Requests.find((item) => item.request_id === requestId)
    if (!request) return { ok: false, reason: 'Purchase request not found.' }
    const manager = managerFor(request.project_id)
    if (!manager) return { ok: false, reason: 'No project manager is configured for this project.' }
    try {
      await perform(`/purchase-requests/${request.request_id}/approve`, 'POST', { manager_id: manager.manager_id })
      return { ok: true }
    } catch (error) {
      return { ok: false, escalation: /authority/i.test(error.message), reason: error.message }
    }
  }, [data.Purchase_Requests, managerFor, perform])

  const rejectRequest = useCallback(async (requestId) => {
    const request = data.Purchase_Requests.find((item) => item.request_id === Number(requestId))
      || data.Purchase_Requests.find((item) => item.request_id === requestId)
    if (!request) return { ok: false, reason: 'Purchase request not found.' }
    const manager = managerFor(request.project_id)
    if (!manager) return { ok: false, reason: 'No project manager is configured for this project.' }
    try {
      await perform(`/purchase-requests/${request.request_id}/reject`, 'POST', { manager_id: manager.manager_id })
      return { ok: true }
    } catch (error) {
      return { ok: false, reason: error.message }
    }
  }, [data.Purchase_Requests, managerFor, perform])

  const createPurchaseOrder = useCallback(async (request, supplier, quote) => {
    try {
      const po = await perform('/purchase-orders/issue', 'POST', {
        request_id: Number(request.request_id),
        supplier_id: Number(supplier.supplier_id),
        allocation_id: Number(quote.allocationId),
        quantity: Number(quote.quantity),
        unit_price: Number(quote.unitPrice),
        delivery_date: quote.deliveryDate || null,
      })
      return { ok: true, po }
    } catch (error) {
      return { ok: false, reason: error.message, budgetLock: /budget.*lock|allocation/i.test(error.message) }
    }
  }, [perform])

  const advancePurchaseOrder = useCallback(async (poId, nextStatus, challan = '') => {
    const changes = { po_status: nextStatus }
    if (nextStatus === 'Delivered') {
      changes.delivery_challan_no = challan
      changes.actual_delivery_date = new Date().toISOString().slice(0, 10)
    }
    try {
      await perform(`/purchase-orders/${poId}`, 'PUT', changes)
      return { ok: true }
    } catch (error) {
      return { ok: false, reason: error.message }
    }
  }, [perform])

  const updateRecord = useCallback(async (table, _idField, id, updates) => {
    const route = tableRoutes[table]
    if (!route) throw new Error(`Unsupported record type: ${table}.`)
    const writable = { ...updates }
    delete writable.variance
    delete writable.total_po_value
    delete writable.retention_deducted
    delete writable.net_payment_due
    delete writable.performance_score
    delete writable.reliability_score
    return perform(`/${route}/${id}`, 'PUT', writable)
  }, [perform])

  const updateMilestone = useCallback((id, updates) => updateRecord('Milestones', 'milestone_id', id, updates), [updateRecord])
  const certifyMilestone = useCallback(async (id) => {
    try {
      await perform(`/milestones/${id}/certify`, 'POST', { actual_end: new Date().toISOString().slice(0, 10) })
      return true
    } catch {
      return false
    }
  }, [perform])

  const addPaymentCertificate = useCallback(async (contract, milestone) => {
    const manager = managerFor(contract.project_id)
    if (!manager) throw new Error('No certifying manager is configured for this project.')
    return perform('/payment-certificates/generate', 'POST', {
      contract_id: Number(contract.contract_id),
      milestone_id: Number(milestone.milestone_id),
      manager_id: Number(manager.manager_id),
    })
  }, [managerFor, perform])

  const updateCertificateStatus = useCallback(async (certificateId, status) => {
    try {
      await perform(`/payment-certificates/${certificateId}`, 'PUT', { payment_status: status })
      return true
    } catch {
      return false
    }
  }, [perform])

  const addContract = useCallback(async (contract) => {
    try {
      const created = await perform('/contracts', 'POST', {
        ...contract,
        project_id: Number(contract.project_id),
        subcontractor_id: Number(contract.subcontractor_id),
      })
      return { ok: true, contract: created }
    } catch (error) {
      return { ok: false, reason: error.message }
    }
  }, [perform])

  const addInspection = useCallback(async (inspection) => {
    return perform('/site-inspections', 'POST', {
      ...inspection,
      project_id: Number(inspection.project_id),
      contract_id: inspection.contract_id ? Number(inspection.contract_id) : null,
    })
  }, [perform])

  const resetDemo = useCallback(() => refresh(), [refresh])
  const clearActionError = useCallback(() => setActionError(''), [])

  const value = useMemo(() => ({
    data, loading, loaded, saving, loadError, actionError, clearActionError, refresh,
    activeRole, setActiveRole, activeProjectId, setActiveProjectId, resetDemo,
    createRequest, approveRequest, rejectRequest, createPurchaseOrder, advancePurchaseOrder,
    updateMilestone, certifyMilestone, addPaymentCertificate, updateCertificateStatus,
    addContract, addInspection, updateRecord,
  }), [
    data, loading, loaded, saving, loadError, actionError, clearActionError, refresh,
    activeRole, setActiveRole, activeProjectId, setActiveProjectId, resetDemo,
    createRequest, approveRequest, rejectRequest, createPurchaseOrder, advancePurchaseOrder,
    updateMilestone, certifyMilestone, addPaymentCertificate, updateCertificateStatus,
    addContract, addInspection, updateRecord,
  ])
  return <BuildSyncContext.Provider value={value}>{children}</BuildSyncContext.Provider>
}

export function useBuildSync() {
  const context = useContext(BuildSyncContext)
  if (!context) throw new Error('useBuildSync must be used within BuildSyncProvider.')
  return context
}

export function formatMoney(value, compact = false) {
  const amount = Number(value) || 0
  if (compact) {
    if (Math.abs(amount) >= 1000000000) return `PKR ${(amount / 1000000000).toFixed(1)}B`
    if (Math.abs(amount) >= 1000000) return `PKR ${(amount / 1000000).toFixed(amount >= 10000000 ? 0 : 1)}M`
  }
  return `PKR ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(amount)}`
}
