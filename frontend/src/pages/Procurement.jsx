import {useBuildSync} from '../context/BuildSyncContext'
import {Records,Summary,create,edit,action,supplierFields} from '../components/Records'

export default function Procurement({page,title,go}){
  const {rows}=useBuildSync()
  const orders=rows('purchase-orders')
  const outstanding=rows('purchase-requests').filter(r=>!orders.some(o=>o.request_id===r.request_id))
  const open=orders.filter(o=>o.po_status==='Issued')
  const issue=r=>outstanding.some(item=>item.request_id===r.request_id)?
    [{...action('Issue PO','purchase-orders/issue','supplier_id allocation_id quantity unit_price delivery_date'),issue:true}]:[]
  const deliver=r=>[r.po_status==='Issued'&&action('Record delivery','purchase-orders/'+r.po_id+'/deliver','delivery_challan_no actual_delivery_date')]
  if(page==='overview')return <Summary title="Procurement desk" subtitle="Convert approved demand into orders and track supplier deliveries."
    metrics={{'Ready to order':outstanding.length,'Awaiting delivery':open.length,'Delivered':orders.filter(o=>o.po_status==='Delivered').length,'Suppliers':rows('suppliers').length}}>
    <Records title="Ready for ordering" page="purchase-requests" items={outstanding} columns="project_name material_description estimated_cost urgency_level" actions={issue} go={go}/>
    <Records title="Open orders" page="purchase-orders" items={open} columns="project_name company_name delivery_date total_po_value" actions={deliver} go={go}/>
    <Records title="Supplier reliability" page="suppliers/rankings" items={rows('suppliers/rankings').slice().sort((a,b)=>a.reliability_rank-b.reliability_rank).slice(0,5)} columns="reliability_rank company_name material_category reliability_score" go={go}/>
  </Summary>
  if(page==='suppliers')return <Records {...{title,page}} add={create('New supplier',page,supplierFields)} actions={r=>[edit('Edit',page+'/'+r.supplier_id,supplierFields)]}/>
  if(page==='suppliers/rankings')return <Records {...{title,page}} items={rows(page).slice().sort((a,b)=>a.reliability_rank-b.reliability_rank)}/>
  return <Records {...{title,page}} actions={page==='purchase-requests'?issue:page==='purchase-orders'?deliver:null}/>
}
