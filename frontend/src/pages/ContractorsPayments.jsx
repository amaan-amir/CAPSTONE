import {useBuildSync,formatMoney} from '../context/BuildSyncContext'
import {Records,Summary,create,edit,action,voucher} from '../components/Records'
export default function FinanceDashboard({page,title,go}){
  const {rows}=useBuildSync()
  const certificates=rows('payment-certificates').filter(c=>c.payment_status==='Approved')
  const orders=rows('purchase-orders').filter(o=>o.po_status==='Delivered')
  const variance=rows('finance/variance')
  const sum=key=>formatMoney(variance.reduce((n,b)=>n+b[key],0))
  const payCertificate=r=>[r.payment_status==='Approved'&&action('Mark paid','payment-certificates/'+r.certificate_id+'/pay'),voucher]
  const payOrder=r=>[r.po_status==='Delivered'&&action('Mark paid','purchase-orders/'+r.po_id+'/pay')]
  if(page==='overview')return <Summary title="Financial overview" subtitle="Review spending, retention and payments ready for release."
    metrics={{Allocated:sum('allocated'),Spent:sum('spent'),'Approved certificates':certificates.length,'Unpaid deliveries':orders.length}}>
    <Records title="Budget versus spend" page="finance/variance" items={variance} columns="project_name allocated spent committed variance" go={go}/>
    <Records title="Ready for payment" page="payment-certificates" items={certificates} columns="project_name company_name retention_deducted net_payment_due" actions={payCertificate} go={go}/>
    <Records title="Delivered orders" page="purchase-orders" items={orders} columns="company_name project_name total_po_value" actions={payOrder} go={go}/>
  </Summary>
  if(page==='budget-allocations')return <Records {...{title,page}} add={create('New allocation',page,'project_id cost_category allocated_amount')}
    actions={r=>[edit('Adjust',page+'/'+r.allocation_id,'allocated_amount')]}/>
  return <Records {...{title,page}} actions={page==='payment-certificates'?payCertificate:page==='purchase-orders'?payOrder:null}/>
}
