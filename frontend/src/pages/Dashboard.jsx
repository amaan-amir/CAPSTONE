import {useBuildSync} from '../context/BuildSyncContext'
import {Records,Summary,create,edit,supplierFields,subcontractorFields} from '../components/Records'

const setup={
  projects:['project','project_id','manager_id project_name client_name location start_date end_date total_budget status'],
  'project-managers':['manager','manager_id','full_name email phone certification_no approval_authority_limit'],
  suppliers:['supplier','supplier_id',supplierFields],
  subcontractors:['subcontractor','subcontractor_id',subcontractorFields],
}
export default function AdminDashboard({page,title,go}){
  const {data,rows}=useBuildSync()
  if(page==='overview'){
    const pending=data.users.filter(u=>u.account_status==='Pending')
    return <Summary title="System oversight" subtitle="Review access requests, site staffing and system activity."
      metrics={{'Pending signups':pending.length,'Active accounts':data.users.filter(u=>u.account_status==='Active').length,
        Projects:data.projects.length,'Site assignments':data['project-assignments'].length}}>
      <Records title="Awaiting approval" page="users" items={pending.slice(0,5)} columns="full_name email created_at" go={go}/>
      <Records title="Recent activity" page="audit" items={data['audit-logs'].slice(0,8)} columns="action_timestamp actor_name user_role action_type table_affected record_id_affected" go={go}/>
    </Summary>
  }
  if(page==='project-assignments') return <Records page={page} title={title}
    add={create('Assign engineer',page,'project_id user_id')}
    actions={r=>[{title:'Unassign',method:'DELETE',path:page+'/'+r.assignment_id}]}/>
  if(setup[page]){
    const [noun,id,fields]=setup[page]
    return <Records title={title} page={page} add={create('New '+noun,page,fields)}
      actions={r=>[edit('Edit',page+'/'+r[id],fields)]}/>
  }
  return <Records title={title} page={page} items={undefined}/>
}
