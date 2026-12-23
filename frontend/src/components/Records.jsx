import { submission } from '../animations.js'
import {useState} from 'react'
import {Plus,ClipboardList,ChevronRight} from 'lucide-react'
import {useCapstone,formatMoney} from '../context/CapstoneContext'
import {Panel,Button,inputClass,ProgressBar} from './Ui'
import Badge from './Badge'
import Modal from './Modal'
import PrintableVoucher from './PrintableVoucher'

const money=/amount|balance|cost$|variance|value$|^total_budget|authority_limit|_price|_due|^allocated$|^spent$|^committed$|retention_(held|deducted)/
const numeric=/completion_pct|retention_pct|quantity|violations_found/
const presets={
  material_category:['Cement','Steel','Bricks','Aggregates'],cost_category:['Civil','MEP','Steel','Finishes'],
  urgency_level:['Normal','High','Critical'],inspection_type:['Safety','Structural','Quality'],
  overall_rating:['Pass','Conditional','Fail'],reinspection_required:['No','Yes'],
}
const labels={user_id:'Site engineer',project_id:'Project',manager_id:'Project manager',supplier_id:'Supplier',
  allocation_id:'Budget category',subcontractor_id:'Subcontractor',contract_id:'Contract',milestone_id:'Certified milestone',
  completion_pct:'Progress (%)',retention_pct:'Retention (%)',po_status:'Order status',total_po_value:'Order total'}
const label=key=>labels[key]||key.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())
function display(key,value){
  if(value==null) return '—'
  if(typeof value==='boolean') return value?'Yes':'No'
  if(money.test(key)) return formatMoney(value)
  if(key==='completion_pct') return <div className="min-w-24">{value}%<ProgressBar value={value}/></div>
  if(key==='retention_pct') return value+'%'
  if(/status$|overall_rating/.test(key)) return <Badge>{value}</Badge>
  if(/^(\d{4}-\d\d-\d\d)(T|$)/.test(value) && /date|start|end|_at|timestamp/.test(key))
    return new Date(value).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'})
  return String(value)
}

export const create=(title,path,fields)=>({title,path,fields})
export const edit=(title,path,fields)=>({title,path,fields,method:'PUT'})
export const action=(title,path,fields='')=>({title,path,fields})
export const supplierFields='company_name material_category contact_person phone email'
export const subcontractorFields='company_name trade_specialty contact_person phone email'
export const requestForm=create('Raise request','purchase-requests','project_id material_description estimated_cost urgency_level')
export const voucher={title:'Print voucher',print:true}

function Entry({config,row,close,page}){
  const {data,save,activeProjectId}=useCapstone()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [project,setProject]=useState(String(row.project_id|| (activeProjectId==='all'?'':activeProjectId)))
  const [contract,setContract]=useState('')
  const related=r=>String(r.project_id)===project
  const options={
    project_id:data.projects.filter(r=>page!=='milestones'||activeProjectId==='all'||related(r)).map(r=>[r.project_id,r.project_name]),
    manager_id:data['project-managers']?.map(r=>[r.manager_id,r.full_name]),
    user_id:data.users?.filter(r=>r.role==='Site Engineer'&&r.account_status==='Active').map(r=>[r.user_id,r.full_name+' · '+r.email]),
    subcontractor_id:data.subcontractors?.map(r=>[r.subcontractor_id,r.company_name]),
    contract_id:data.contracts?.filter(r=>!project||related(r)).map(r=>[r.contract_id,r.project_name+' · '+r.company_name+' #'+r.contract_id]),
    milestone_id:data.milestones?.filter(r=>related(r)&&r.status==='Certified'&&!data['payment-certificates']?.some(c=>String(c.contract_id)===contract&&c.milestone_id===r.milestone_id)).map(r=>[r.milestone_id,r.milestone_name+' · '+formatMoney(r.milestone_value)]),
    supplier_id:data.suppliers?.map(r=>[r.supplier_id,r.company_name+' · '+r.material_category]),
    allocation_id:data['budget-allocations']?.filter(related).map(r=>[r.allocation_id,r.cost_category+' · '+formatMoney(r.available_balance)]),
  }
  function field(key){
    const choices=key==='status'?(page==='contracts'?['Active','Suspended','Completed']:['Planning','Active','Completed']):presets[key]
    const items=options[key]||choices?.map(x=>[x,x])
    const type=money.test(key)||numeric.test(key)?'number':/date|planned_start|planned_end|actual_end/.test(key)?'date':key==='email'?'email':'text'
    const optional=key==='contract_id'&&page==='site-inspections'
    const props={name:key,className:inputClass,required:!optional,defaultValue:key==='reinspection_required'?(row[key]?'Yes':'No'):
      row[key]??(key==='project_id'?project:key==='completion_pct'?0:key==='violations_found'?0:choices?.[0]||'')}
    return <label key={key} className="block text-sm font-semibold">{label(key)}{money.test(key)?' (PKR)':''}
      {items?<select {...props} onChange={event=>{
        if(key==='project_id') setProject(event.target.value)
        if(key==='contract_id') {
          setContract(event.target.value)
          if(!optional) setProject(String(data.contracts.find(c=>String(c.contract_id)===event.target.value)?.project_id||''))
        }
      }}>
        <option value="">{optional?'No contract':'Select '+label(key).toLowerCase()}</option>
        {items.map(([value,text])=><option key={value} value={value}>{text}</option>)}
      </select>:<input {...props} type={type} min={type==='number'?(key==='retention_pct'?5:key==='quantity'?0.01:0):undefined}
        max={key==='completion_pct'?100:key==='retention_pct'?10:undefined} step={type==='number'&&key!=='violations_found'?'0.01':undefined}/>}
    </label>
  }
  async function submit(event){
    event.preventDefault()
    const body=Object.fromEntries(new FormData(event.currentTarget))
    if(config.issue) body.request_id=row.request_id
    if('reinspection_required' in body) body.reinspection_required=body.reinspection_required==='Yes'
    if(body.contract_id==='') body.contract_id=null
    const finish = submission(event.currentTarget)
    setBusy(true)
    try {await save(config.path,config.method||'POST',body);finish(true);close()}
    catch(e){finish(false);setError(e.message);setBusy(false)}
  }
  return <Modal open title={config.title} description={row.project_name||row.company_name} onClose={()=>!busy&&close()}>
    {config.print?<PrintableVoucher certificate={row} project={row} milestone={row} contract={row} subcontractor={row}/>:
    <form className="space-y-4" onSubmit={submit}>
      {config.fields?config.fields.split(' ').map(field):
        <p className="text-sm text-slate-600">Confirm this action for {row.material_description||row.milestone_name||row.full_name||row.company_name||'this record'}{row.net_payment_due!=null?' · '+formatMoney(row.net_payment_due):row.total_po_value!=null?' · '+formatMoney(row.total_po_value):''}?</p>}
      {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="form-actions"><Button type="button" variant="secondary" disabled={busy} onClick={close}>Cancel</Button>
        <Button disabled={busy} type="submit">{config.title}</Button></div>
    </form>}
  </Modal>
}

export function Records({page,title,items,columns,add,actions,go}){
  const {rows}=useCapstone()
  const [dialog,setDialog]=useState(null)
  const [search,setSearch]=useState('')
  const records=items||rows(page)
  const source=page==='milestones' ? [...records].sort((a,b)=>
    a.project_name.localeCompare(b.project_name) || a.project_id-b.project_id ||
    String(a.planned_start).localeCompare(String(b.planned_start)) || a.milestone_id-b.milestone_id
  ) : records
  const fields=columns?.split(' ')||Object.keys(source[0]||{}).filter((key,i)=>!key.endsWith('_id')||!i)
  const requests=page==='purchase-requests' && !items
  const groups=requests ? [
    ['request_id','request_date'],['project_name','material_description'],
    ['approval_status','urgency_level'],['requester_name','requested_by','approved_by_name','approved_by'],
    ['estimated_cost']
  ].map(group=>group.filter(k=>fields.includes(k))).filter(group=>group.length) : fields.map(k=>[k])
  const headings={request_id:'Request',project_name:fields.includes('material_description')?'Project / Material':'Project',approval_status:'Status',requester_name:'Requested by',estimated_cost:'Estimated cost'}
  const heading=k=>requests ? headings[k]||label(k) : label(k)
  const filtered=source.filter(row=>!search||fields.some(field=>String(row[field]??'').toLowerCase().includes(search.toLowerCase())))
  return <Panel className="overflow-hidden">
    <div className="flex flex-wrap items-center gap-3 p-5">
      <h2 className="mr-auto text-base font-bold">{title} <span className="ml-1 text-xs text-slate-500">{filtered.length}</span></h2>
      {!items&&<input type="search" placeholder="Search records" aria-label={'Search '+title} value={search} onChange={e=>setSearch(e.target.value)} className="w-44 rounded-lg border p-2 text-sm"/>}
      {add&&<Button data-anim="plus" aria-expanded={dialog?.config===add} size="sm" onClick={()=>setDialog({config:add,row:{}})}><Plus size={16}/>{add.title}</Button>}
      {go&&<Button data-anim="relay" variant="subtle" size="sm" onClick={()=>go(page)}>View all <ChevronRight size={14}/></Button>}
    </div>
    {!filtered.length?<div className="empty-state p-8 text-center text-sm text-slate-600">No records match this view. Check the project or search term.</div>:
    <div className={requests?"overflow-x-auto request-list":"overflow-x-auto"}><table className="w-full text-left text-sm">
      <thead><tr>{actions&&<th>Actions</th>}{groups.map(([key])=><th className={(money.test(key)||numeric.test(key))?'text-right':''} key={key}>{heading(key)}</th>)}</tr></thead>
      <tbody>{filtered.map((row,i)=><tr key={i} data-row={row[Object.keys(row)[0]]+":"+String(row[fields[0]])}>
        {actions&&<td className="record-actions"><div className="flex min-w-max gap-2">{actions(row).filter(Boolean).map(config=>
          <Button data-anim="brackets" key={config.title} size="sm" variant="secondary" onClick={()=>setDialog({config,row})}>{config.title}</Button>)}</div></td>}
        {groups.map(([key,...details])=><td data-label={heading(key)} key={key} className={(money.test(key)||numeric.test(key))?'whitespace-nowrap text-right font-semibold':'min-w-28 max-w-xs break-words'}>{display(key,row[key])}
          {details.map(k=>row[k]!=null&&<span key={k} className="mt-1 block text-xs text-slate-600">
            {k==='approved_by_name'?'Reviewed by: ':k==='approved_by'?'Reviewer ID: ':k==='requested_by'?'Requester ID: ':k==='urgency_level'?'Urgency: ':''}{display(k,row[k])}
          </span>)}
        </td>)}
      </tr>)}</tbody>
    </table></div>}
    {dialog&&<Entry {...dialog} page={page} close={()=>setDialog(null)}/>}
  </Panel>
}

export function Summary({title,subtitle,metrics,children}){
  const {activeRole,user}=useCapstone()
  return <div className="space-y-5">
    <section data-anim="spot" className="dashboard-banner rounded-xl p-6 text-white">
      <img className="scene" src="/assets/images/cranes.jpg" alt="Tower cranes above a construction site at dusk"/>
      <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">{activeRole}</p>
      <h2 className="mt-1 text-2xl font-bold">{title}</h2>
      <p className="mt-1 text-sm">{subtitle}</p>
    </section>
    <div data-widgets={user.user_id+"-"+activeRole} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Object.entries(metrics).map(([key,value])=><Panel data-anim="spot" key={key} className="p-5"><p className="text-sm font-medium text-slate-600">{key}</p><p data-count="" className="mt-2 break-words text-xl font-bold">{value}</p></Panel>)}
    </div>
    {children}
  </div>
}
