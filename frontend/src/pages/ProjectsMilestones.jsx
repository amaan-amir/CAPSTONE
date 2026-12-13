import {useBuildSync,formatMoney} from '../context/BuildSyncContext'
import {Records,Summary,create,edit,action,requestForm,subcontractorFields,voucher} from '../components/Records'
import {Panel,ProgressBar} from '../components/Ui'

export default function ManagerDashboard({page,title,go}){
  const {rows}=useBuildSync()
  const projects=rows('projects')
  const pending=rows('approvals/pending')
  const drafts=rows('payment-certificates').filter(c=>c.payment_status==='Draft')
  const issues=rows('site-inspections').filter(s=>s.reinspection_required||s.overall_rating==='Fail')
  const within=(r,amount)=>amount<=projects.find(p=>p.project_id===r.project_id)?.approval_authority_limit
  const review=r=>r.approval_status==='Pending'&&within(r,r.estimated_cost)?
    [action('Approve','purchase-requests/'+r.request_id+'/approve'),action('Reject','purchase-requests/'+r.request_id+'/reject')]:[]
  const certify=r=>[r.payment_status==='Draft'&&within(r,r.gross_amount)&&action('Certify','payment-certificates/'+r.certificate_id+'/approve'),voucher]
  if(page==='overview')return <Summary title="Project delivery" subtitle="Monitor progress, committed costs and decisions on your projects."
    metrics={{'My projects':projects.length,'Pending requests':pending.length,'Draft certificates':drafts.length,'Inspection issues':issues.length}}>
    <div className="grid gap-4 lg:grid-cols-2">{projects.map(p=>{
      const budget=rows('budget-allocations').filter(b=>b.project_id===p.project_id)
      const total=budget.reduce((n,b)=>n+b.allocated_amount,0)
      const used=budget.reduce((n,b)=>n+b.committed_amount+b.spent_to_date,0)
      const steps=rows('milestones').filter(m=>m.project_id===p.project_id)
      return <Panel key={p.project_id} className="space-y-3 p-5">
        <h3 className="font-bold">{p.project_name}</h3>
        <p className="text-sm text-slate-600">{formatMoney(used)} committed or spent of {formatMoney(total)}</p>
        <ProgressBar value={total?100*used/total:0}/>
        <p className="text-sm">{steps.filter(s=>s.status==='Certified').length} of {steps.length} milestones certified</p>
        <p className="text-xs text-slate-600">Approval limit {formatMoney(p.approval_authority_limit)}</p>
      </Panel>
    })}</div>
    <Records title="Requests awaiting review" page="purchase-requests" items={pending} columns="project_name material_description estimated_cost" actions={review} go={go}/>
    <Records title="Draft certificates" page="payment-certificates" items={drafts} columns="project_name milestone_name gross_amount" actions={certify} go={go}/>
    <Records title="Inspection issues" page="site-inspections" items={issues} columns="project_name inspection_type inspection_date overall_rating" go={go}/>
  </Summary>
  if(page==='purchase-requests')return <Records {...{page,title}} add={requestForm} actions={review}/>
  if(page==='milestones'){
    const fields='milestone_name planned_start planned_end milestone_value completion_pct'
    return <Records {...{page,title}} add={create('New milestone',page,'project_id '+fields)}
      actions={r=>r.status==='Certified'?[]:[edit('Edit',page+'/'+r.milestone_id,fields),
        r.completion_pct===100&&action('Certify',page+'/'+r.milestone_id+'/certify','actual_end')]}/>
  }
  if(page==='contracts'){
    const fields='subcontractor_id contract_value retention_pct start_date end_date scope_of_work status'
    return <Records {...{page,title}} add={create('New contract',page,'project_id '+fields)}
      actions={r=>[edit('Edit',page+'/'+r.contract_id,fields)]}/>
  }
  if(page==='subcontractors')return <Records {...{page,title}} add={create('Register subcontractor',page,subcontractorFields)}/>
  if(page==='payment-certificates')return <Records {...{page,title}} actions={certify} add={create('Generate certificate',page+'/generate','contract_id milestone_id')}/>
  return <Records {...{page,title}}/>
}
