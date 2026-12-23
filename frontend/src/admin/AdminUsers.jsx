import {submission} from '../animations'
import { useEffect, useState } from 'react'
import { apiRequest } from '../data/api'
import { roles } from '../data/appConfig'
import { Button, Panel, inputClass } from '../components/Ui'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import { Password } from '../pages/LoginPage'

export default function AdminUsers({ currentUser, toast }) {
  const [list, setList] = useState([])
  const [managers, setManagers] = useState([])
  const [editing, setEditing] = useState(null)
  const [reset, setReset] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    const [uRes, lRes] = await Promise.all([
      apiRequest('/admin/users'),
      apiRequest('/admin/lookups'),
    ])
    setList(uRes.data)
    setManagers(lRes.data.project_managers || [])
  }

  useEffect(() => {
    load().catch(e => setError(e.message))
  }, [])

  const open = (item, password = false) => {
    setError('')
    setReason('')
    setReset(password)
    setEditing({ ...item, role: item.account_status === 'Pending' ? '' : item.role })
  }

  async function save(item, body, password = false,source) {
    const finish=source?submission(source,true):()=>{}
    setBusy(true)
    setError('')
    try {
      await apiRequest('/admin/users/' + item.user_id + (password ? '/reset-password' : ''), {
        method: password ? 'POST' : 'PATCH',
        body: JSON.stringify(body),
      })
      finish(true)
      setEditing(null)
      toast(password ? 'Temporary password saved. User must change it on next login.' : 'Account access updated.', 'success')
      await load()
    } catch (e) {
      finish(false)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  function submit(e) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget))
    if (!reason.trim()) return setError('Give a reason for this change.')
    if (reset) return save(editing, { password: form.password, reason: reason.trim() }, true,e.currentTarget)
    const body = {
      role: editing.role,
      account_status: 'Active',
      manager_id: Number(form.manager_id) || null,
      reason: reason.trim(),
    }
    if (form.manager_id === 'new') {
      body.new_manager = {
        phone: form.phone,
        certification_no: form.certification_no,
        approval_authority_limit: Number(form.limit),
      }
    }
    save(editing, body, false,e.currentTarget)
  }

  return (
    <Panel className="space-y-4 p-5">
      <div>
        <h2 className="text-xl font-bold text-ink">Team access</h2>
        <p className="text-sm text-slate-600">Review access requests, assign roles and manage accounts.</p>
      </div>
      {!editing && error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th>Account</th>
              <th>Role</th>
              <th>Linked Manager</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.map(item => (
              <tr data-row={item.user_id} key={item.user_id}>
                <td>
                  <strong>{item.full_name}</strong>
                  <p className="text-xs text-slate-500">{item.email}</p>
                </td>
                <td>{item.account_status === 'Pending' ? 'Unassigned' : item.role}</td>
                <td>{item.manager_name || '—'}</td>
                <td><Badge value={item.account_status} /></td>
                <td>
                  {item.user_id === currentUser.user_id ? (
                    <span className="text-xs font-semibold text-slate-500">Your account</span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busy} onClick={() => open(item)}>
                        {item.account_status === 'Active' ? 'Edit access' : item.account_status === 'Disabled' ? 'Re-enable' : 'Approve'}
                      </Button>
                      {['Active', 'Pending'].includes(item.account_status) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => {
                            const r = window.prompt(`Reason for ${item.account_status === 'Active' ? 'disabling' : 'rejecting'} ${item.full_name}:`)
                            if (r && r.trim()) save(item, { account_status: item.account_status === 'Active' ? 'Disabled' : 'Rejected', reason: r.trim() }, false)
                          }}
                        >
                          {item.account_status === 'Active' ? 'Disable' : 'Reject'}
                        </Button>
                      )}
                      {item.account_status === 'Active' && (
                        <Button size="sm" variant="subtle" disabled={busy} onClick={() => open(item, true)}>
                          Reset password
                        </Button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!editing} onClose={() => !busy && setEditing(null)} title={reset ? 'Set Temporary Password' : 'Assign User Access'} description={editing?.email}>
        {editing && (
          <form className="space-y-4 text-sm" onSubmit={submit}>
            {reset ? (
              <Password fresh label="Temporary password" />
            ) : (
              <>
                <label className="block font-semibold">
                  Role
                  <select className={inputClass} required value={editing.role} onChange={e => setEditing({ ...editing, role: e.target.value, manager_id: null })}>
                    <option value="">Choose a role</option>
                    {roles.map(r => <option key={r}>{r}</option>)}
                  </select>
                </label>
                {editing.role === 'Project Manager' && (
                  <>
                    <label className="block font-semibold">
                      Manager record
                      <select className={inputClass} name="manager_id" required value={editing.manager_id || ''} onChange={e => setEditing({ ...editing, manager_id: e.target.value })}>
                        <option value="">No link</option>
                        {managers.filter(m => !list.some(u => u.user_id !== editing.user_id && u.manager_id === m.id)).map(m => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                        <option value="new">Create manager record</option>
                      </select>
                    </label>
                    {editing.manager_id === 'new' && (
                      <>
                        <label className="block">Phone<input className={inputClass} required maxLength={20} name="phone" /></label>
                        <label className="block">Certification number<input className={inputClass} required maxLength={50} name="certification_no" /></label>
                        <label className="block">Approval limit (PKR)<input className={inputClass} required type="number" min="0" step="0.01" name="limit" defaultValue="0" /></label>
                      </>
                    )}
                  </>
                )}
              </>
            )}
            <label className="block text-xs font-semibold text-slate-700">
              Reason for change (required for audit log)
              <input className={`${inputClass} mt-1`} required maxLength={255} placeholder="e.g. Approved new Site Engineer onboarding" value={reason} onChange={e => setReason(e.target.value)} />
            </label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            <div className="form-actions"><Button type="button" variant="secondary" disabled={busy} onClick={()=>setEditing(null)}>Cancel</Button><Button disabled={busy} type="submit">{reset ? 'Set temporary password' : 'Save and activate'}</Button></div>
          </form>
        )}
      </Modal>
    </Panel>
  )
}
