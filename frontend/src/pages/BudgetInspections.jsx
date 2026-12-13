import {useBuildSync} from '../context/BuildSyncContext'
import {Records,Summary,create,edit,action,requestForm} from '../components/Records'
export default function SiteDashboard({page,title,go}){
  const {rows}=useBuildSync()
  const progress=r=>[r.status!=='Certified'&&edit('Update progress','milestones/'+r.milestone_id,'completion_pct')]
  const confirm=r=>[r.po_status!=='Issued'&&!r.received_at&&action('Confirm receipt','purchase-orders/'+r.po_id+'/receive')]
  const deliveries=rows('purchase-orders').filter(r=>!r.received_at)
  if(page==='overview')return <Summary title="Site operations" subtitle="Track assigned work, inspections and materials requested by you."
    metrics={{'Assigned sites':rows('projects').length,'Open milestones':rows('milestones').filter(r=>r.status!=='Certified').length,
      'Reinspections':rows('site-inspections').filter(r=>r.reinspection_required).length,'Expected receipts':deliveries.length}}>
    <Records title="Assigned projects" page="projects" items={rows('projects')} columns="project_name location manager_name status" go={go}/>
    <Records title="Work progress" page="milestones" items={rows('milestones')} columns="project_name milestone_name planned_end completion_pct" actions={progress} go={go}/>
    <Records title="Expected deliveries" page="purchase-orders" items={deliveries} columns="material_description delivery_date po_status" actions={confirm} go={go}/>
  </Summary>
  if(page==='site-inspections'){
    const fields='contract_id inspection_date inspection_type violations_found overall_rating reinspection_required'
    return <Records {...{title,page}} add={create('Record inspection',page,'project_id '+fields)}
      actions={r=>[edit('Edit inspection',page+'/'+r.inspection_id,fields)]}/>
  }
  if(page==='purchase-requests')return <Records {...{title,page}} add={requestForm}/>
  return <Records {...{title,page}} actions={page==='milestones'?progress:page==='purchase-orders'?confirm:null}/>
}
