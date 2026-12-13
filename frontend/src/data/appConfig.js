export const roles=['Admin','Project Manager','Procurement Officer','Site Engineer','Finance Officer']
const catalog={
  overview:['Overview','LayoutDashboard'],users:['Users','Users'],projects:['Projects','PanelsTopLeft'],
  'project-managers':['Project managers','Users'], 'project-assignments':['Site assignments','HardHat'],
  milestones:['Milestones','PanelsTopLeft'],contracts:['Contracts','FileBarChart2'],
  subcontractors:['Subcontractors','HardHat'],suppliers:['Suppliers','Users'],
  'purchase-requests':['Purchase requests','PackageSearch'],'purchase-orders':['Purchase orders','PackageSearch'],
  'budget-allocations':['Budget allocations','ChartNoAxesCombined'],'payment-certificates':['Payment certificates','FileBarChart2'],
  'site-inspections':['Site inspections','HardHat'], audit:['Audit trail','ScrollText'],reports:['Change reports','FileBarChart2'],
  'suppliers/rankings':['Reliability ranking','ChartNoAxesCombined'],
  'finance/variance':['Budget variance','ChartNoAxesCombined'],'finance/retention':['Retention summary','FileBarChart2'],
}
const layouts={
  Admin:{Administration:'users projects project-managers project-assignments suppliers subcontractors',Oversight:'milestones contracts site-inspections purchase-requests purchase-orders budget-allocations payment-certificates',Controls:'audit reports'},
  'Project Manager':{Delivery:'projects milestones contracts subcontractors site-inspections',Commercial:'purchase-requests payment-certificates budget-allocations purchase-orders suppliers'},
  'Procurement Officer':{Purchasing:'purchase-requests purchase-orders budget-allocations',Suppliers:'suppliers suppliers/rankings'},
  'Site Engineer':{Fieldwork:'projects milestones site-inspections contracts',Materials:'purchase-requests purchase-orders'},
  'Finance Officer':{Payments:'payment-certificates purchase-orders purchase-requests contracts',Budget:'budget-allocations finance/variance finance/retention'},
}
const names={
  Admin:{overview:'Administration'},
  'Project Manager':{overview:'Project delivery',projects:'My projects'},
  'Procurement Officer':{overview:'Procurement desk','purchase-requests':'Approved requests','budget-allocations':'Available balances'},
  'Site Engineer':{overview:'Site operations',contracts:'Scope of work','purchase-orders':'Deliveries','purchase-requests':'My requests'},
  'Finance Officer':{overview:'Financial overview','payment-certificates':'Payment queue'},
}
export function navigation(role){
  return Object.entries({Workspace:'overview',...layouts[role]}).flatMap(([group,ids])=>
    ids.split(' ').map(id=>({group,id,label:names[role]?.[id]||catalog[id][0],icon:catalog[id][1]})))
}
