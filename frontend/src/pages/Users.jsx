import { submission } from '../animations.js'
import { useEffect, useState } from 'react'
import { useCapstone } from '../context/CapstoneContext'
import { apiRequest } from '../data/api'
import { roles } from '../data/appConfig'
import { Button, Panel, inputClass } from '../components/Ui'
import Modal from '../components/Modal'
import { Password } from './LoginPage'

export default function Users() {
  const {user,data,refresh} = useCapstone()
  const [list,setList] = useState([])
  const [editing,setEditing] = useState(null)
  const [reset,setReset] = useState(false)
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const [error,setError] = useState('')
  const load = async () => setList((await apiRequest('/users')).data)
  useEffect(()=>{load().catch(e=>setError(e.message))},[])
  const open = (item,password=false) => {
    setNotice('')
    setError('')
    setReset(password)
    setEditing({...item,role:item.account_status==='Pending'?'':item.role})
  }
  async function save(item,body,password=false,source) {
    const finish = submission(source)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await apiRequest('/users/'+item.user_id+(password?'/reset-password':''),{
        method:password?'POST':'PATCH',body:JSON.stringify(body),
      })
      setEditing(null)
      setNotice(password?'Temporary password saved. The user must change it at sign-in.':'Account updated.')
      await Promise.all([load(),refresh()])
      finish(true)
    } catch (e) { finish(false); setError(e.message) } finally { setBusy(false) }
  }
  function submit(e) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget))
    if (reset) return save(editing,{password:form.password},true,e.currentTarget)
    const body = {role:editing.role,account_status:'Active',
      manager_id:Number(form.manager_id)||null}
    if (form.manager_id==='new') body.new_manager = {phone:form.phone,certification_no:form.certification_no,
      approval_authority_limit:Number(form.limit)}
    save(editing,body,false,e.currentTarget)
  }
  const alert = error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>
  return <Panel className="space-y-4 p-5">
    <h2 className="text-xl font-bold">Account access</h2>
    <p className="text-sm text-slate-600">Review requests, assign roles and manage account access. Changes end the affected user's sessions.</p>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {!editing && alert}
    <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr><th>Account</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>{list.map(item=><tr data-row={item.user_id} key={item.user_id}>
        <td><strong>{item.full_name}</strong><p className="text-xs text-slate-600">{item.email}</p></td>
        <td>{item.account_status==='Pending'?'Unassigned':item.role}</td>
        <td><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{item.account_status}</span></td>
        <td>{item.user_id===user.user_id?'Your account':<div className="flex flex-wrap gap-2">
          <Button data-anim="brackets" size="sm" disabled={busy} onClick={()=>open(item)}>{item.account_status==='Active'?'Edit access':item.account_status==='Disabled'?'Re-enable':'Approve'}</Button>
          {['Active','Pending'].includes(item.account_status) && <Button size="sm" variant="secondary" disabled={busy}
            data-anim="sent" onClick={event=>save(item,{account_status:item.account_status==='Active'?'Disabled':'Rejected'},false,event.currentTarget)}>{item.account_status==='Active'?'Disable':'Reject'}</Button>}
          {item.account_status==='Active' && <Button size="sm" variant="subtle" disabled={busy} onClick={()=>open(item,true)}>Reset password</Button>}
        </div>}</td>
      </tr>)}</tbody>
    </table></div>
    <Modal open={!!editing} onClose={()=>!busy&&setEditing(null)} title={reset?'Set temporary password':'Assign access'} description={editing?.email}>
      {editing && <form className="space-y-4 text-sm" onSubmit={submit}>
        {reset ? <Password fresh label="Temporary password"/> : <>
          <label className="block font-semibold">Role<select className={inputClass} required value={editing.role}
            onChange={e=>setEditing({...editing,role:e.target.value,manager_id:null})}>
            <option value="">Choose a role</option>{roles.map(r=><option key={r}>{r}</option>)}</select></label>
          {editing.role==='Project Manager' && <>
            <label className="block font-semibold">Manager record<select className={inputClass} name="manager_id" required
              value={editing.manager_id||''} onChange={e=>setEditing({...editing,manager_id:e.target.value})}>
              <option value="">No link</option>
              {data['project-managers'].filter(m=>!list.some(u=>u.user_id!==editing.user_id && u.manager_id===m.manager_id)).map(m=>
                <option key={m.manager_id} value={m.manager_id}>{m.full_name}</option>)}
              <option value="new">Create manager record</option>
            </select></label>
            {editing.manager_id==='new' && <>
              <label className="block">Phone<input className={inputClass} required maxLength={20} name="phone"/></label>
              <label className="block">Certification number<input className={inputClass} required maxLength={50} name="certification_no"/></label>
              <label className="block">Approval limit (PKR)<input className={inputClass} required type="number" min="0" step="0.01" name="limit" defaultValue="0"/></label>
            </>}
          </>}
        </>}
        {alert}
        <div className="form-actions"><Button type="button" variant="secondary" disabled={busy} onClick={()=>setEditing(null)}>Cancel</Button><Button disabled={busy} type="submit">{reset?'Set temporary password':'Save and activate'}</Button></div>
      </form>}
    </Modal>
  </Panel>
}
