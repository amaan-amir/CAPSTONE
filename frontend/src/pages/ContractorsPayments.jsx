import { useMemo, useState } from 'react'
import { BadgeCheck, BriefcaseBusiness, Building2, CircleAlert, CircleDollarSign, FilePlus2, FileText, LockKeyhole, Plus, ShieldCheck, Star, UsersRound } from 'lucide-react'
import { useBuildSync, formatMoney } from '../context/BuildSyncContext'
import { Panel, SectionHeading, Button, inputClass } from '../components/Ui'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import PrintableVoucher from '../components/PrintableVoucher'

const blankContract = { subcontractor_id: '', contract_value: '', retention_pct: 5, start_date: '', end_date: '', scope_of_work: '' }

export default function ContractorsPayments() {
  const { data, activeRole, activeProjectId, addContract, addPaymentCertificate, updateCertificateStatus } = useBuildSync()
  const [tab, setTab] = useState('contractors')
  const [showContractForm, setShowContractForm] = useState(false)
  const [contractDraft, setContractDraft] = useState(blankContract)
  const [selectedContract, setSelectedContract] = useState('')
  const [selectedMilestone, setSelectedMilestone] = useState('')
  const [voucherId, setVoucherId] = useState('')
  const [notice, setNotice] = useState('')
  const allProjectIds = activeProjectId === 'all' ? data.Projects.map((item) => item.project_id) : [activeProjectId]
  const assignedSubcontractorId = data.Subcontractors[0]?.subcontractor_id
  const scopedContractIds = activeRole === 'Subcontractor'
    ? data.Contracts.filter((contract) => contract.subcontractor_id === assignedSubcontractorId).map((contract) => contract.contract_id)
    : data.Contracts.filter((contract) => allProjectIds.includes(contract.project_id)).map((contract) => contract.contract_id)
  const contracts = data.Contracts.filter((contract) => scopedContractIds.includes(contract.contract_id))
  const contractors = activeRole === 'Subcontractor'
    ? data.Subcontractors.filter((item) => item.subcontractor_id === assignedSubcontractorId)
    : data.Subcontractors
  const certificates = data.Payment_Certificates.filter((cert) => scopedContractIds.includes(cert.contract_id))
  const selectedVoucher = data.Payment_Certificates.find((cert) => cert.certificate_id === Number(voucherId))
  const voucherContract = selectedVoucher && data.Contracts.find((item) => item.contract_id === selectedVoucher.contract_id)
  const voucherMilestone = selectedVoucher && data.Milestones.find((item) => item.milestone_id === selectedVoucher.milestone_id)
  const voucherProject = voucherContract && data.Projects.find((item) => item.project_id === voucherContract.project_id)
  const voucherSubcontractor = voucherContract && data.Subcontractors.find((item) => item.subcontractor_id === voucherContract.subcontractor_id)
  const allowedToManage = ['Project Director', 'Project Manager'].includes(activeRole)
  const selectedContractData = data.Contracts.find((item) => item.contract_id === Number(selectedContract))
  const certifiedMilestones = useMemo(() => selectedContractData ? data.Milestones.filter((item) =>
    item.project_id === selectedContractData.project_id && item.status === 'Certified',
  ) : [], [data.Milestones, selectedContractData])

  const openContractForm = () => {
    setContractDraft({ ...blankContract, subcontractor_id: data.Subcontractors.find((item) => !item.blacklist_flag)?.subcontractor_id || '' })
    setShowContractForm(true)
  }
  const submitContract = async (event) => {
    event.preventDefault()
    const projectId = activeProjectId === 'all' ? data.Projects[0]?.project_id : activeProjectId
    if (!projectId) {
      setNotice('Create or select a project before adding a contract.')
      return
    }
    const sub = data.Subcontractors.find((item) => item.subcontractor_id === contractDraft.subcontractor_id)
    if (sub?.blacklist_flag) {
      setNotice('Contract blocked: this subcontractor is currently blacklisted.')
      return
    }
    const result = await addContract({
      project_id: projectId,
      subcontractor_id: contractDraft.subcontractor_id,
      contract_value: Number(contractDraft.contract_value),
      retention_pct: Number(contractDraft.retention_pct),
      start_date: contractDraft.start_date,
      end_date: contractDraft.end_date,
      scope_of_work: contractDraft.scope_of_work.trim(),
      status: 'Active',
    })
    if (!result.ok) {
      setNotice(result.reason)
      return
    }
    setShowContractForm(false)
    setNotice(`${result.contract.contract_id} created and added to the contracts register.`)
  }
  const generateCertificate = async (event) => {
    event.preventDefault()
    const contract = data.Contracts.find((item) => item.contract_id === Number(selectedContract))
    const milestone = data.Milestones.find((item) => item.milestone_id === Number(selectedMilestone))
    if (!contract || !milestone || contract.status !== 'Active' || milestone.status !== 'Certified') return
    try {
      const certificate = await addPaymentCertificate(contract, milestone)
      setNotice(`Certificate ${certificate.certificate_id} drafted. Retention and net payment calculated by SQL Server.`)
      setVoucherId(certificate.certificate_id)
    } catch (error) {
      setNotice(error.message)
    }
  }
  const statusAction = async (cert) => {
    const next = cert.payment_status === 'Draft' ? 'Approved' : 'Paid'
    const success = await updateCertificateStatus(cert.certificate_id, next)
    if (!success) setNotice(next === 'Paid' ? 'Only the Project Director can release payment.' : 'Only a Project Manager or Director can approve a certificate.')
    else setNotice(`${cert.certificate_id} advanced to ${next}.`)
  }

  const tabs = [
    { id: 'contractors', label: 'Subcontractors', count: contractors.length },
    { id: 'contracts', label: 'Contracts', count: contracts.length },
    { id: 'certificates', label: 'Payment certificates', count: certificates.length },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-slate-500">Commercial controls</p><h2 className="mt-1 text-xl font-bold tracking-tight text-ink">Contractors & payments</h2><p className="mt-1 text-sm leading-6 text-slate-600">Review subcontractor status, contract terms, retention, and payment certificates.</p></div>
        {activeRole === 'Subcontractor' && <span className="inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800"><LockKeyhole size={13} /> Scoped view · {contractors[0]?.company_name || 'Assigned subcontractor'}</span>}
      </div>
      {notice && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-800"><span className="flex items-center gap-2"><CircleAlert size={14} />{notice}</span><button aria-label="Dismiss message" onClick={() => setNotice('')} className="text-blue-500">×</button></div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Registered subcontractors" value={contractors.length} icon={UsersRound} note={`${contractors.filter((item) => item.blacklist_flag).length} blacklisted`} />
        <SummaryCard label="Active contract value" value={formatMoney(contracts.filter((item) => item.status === 'Active').reduce((sum, item) => sum + item.contract_value, 0), true)} icon={BriefcaseBusiness} note={`${contracts.filter((item) => item.status === 'Active').length} active contracts`} />
        <SummaryCard label="Retention held" value={formatMoney(certificates.reduce((sum, item) => sum + item.retention_deducted, 0), true)} icon={LockKeyhole} note="Across all certificates in view" />
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 pt-3 sm:px-6">
          <div className="flex flex-wrap gap-1">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`relative flex items-center gap-2 px-3 py-3 text-xs font-semibold ${tab === item.id ? 'text-navy' : 'text-slate-400 hover:text-slate-700'}`}>{item.label}<span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">{item.count}</span>{tab === item.id && <i className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-navy" />}</button>)}</div>
          {tab === 'contracts' && activeRole !== 'Subcontractor' && <Button size="sm" onClick={openContractForm} disabled={!allowedToManage} title={!allowedToManage ? 'Contract creation requires Manager or Director role' : undefined}><Plus size={13} /> New contract</Button>}
        </div>

        {tab === 'contractors' && <div className="p-5 sm:p-6">
          <SectionHeading eyebrow="Delivery partners" title="Subcontractor register" />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {contractors.map((contractor) => {
              const contractorContracts = data.Contracts.filter((item) => item.subcontractor_id === contractor.subcontractor_id && allProjectIds.includes(item.project_id))
              return <div key={contractor.subcontractor_id} className={`rounded-xl border p-4 ${contractor.blacklist_flag ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-2"><span className={`grid h-10 w-10 place-items-center rounded-xl ${contractor.blacklist_flag ? 'bg-rose-100 text-rose-600' : 'bg-blue-50 text-navy'}`}><Building2 size={19} /></span><Badge>{contractor.blacklist_flag ? 'Suspended' : 'Active'}</Badge></div>
                <h3 className="mt-3 text-sm font-bold text-slate-800">{contractor.company_name}</h3><p className="mt-1 text-xs font-medium text-slate-500">{contractor.trade_specialty}</p>
                <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="flex items-center gap-1 text-xs text-slate-500"><Star size={12} className="fill-amber-400 text-amber-400" />Performance score</span><span className="text-xs font-bold text-slate-700">{contractor.performance_score.toFixed(1)}<span className="ml-0.5 text-[11px] font-normal text-slate-400">/ 5.0</span></span></div>
                <div className="mt-3 flex justify-between text-xs text-slate-400"><span>Contact</span><span className="font-medium text-slate-600">{contractor.contact_person}</span></div>
                <div className="mt-1 flex justify-between text-xs text-slate-400"><span>Current contracts</span><span className="font-semibold text-slate-600">{contractorContracts.length}</span></div>
                <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] leading-5 text-slate-500">Eligibility is calculated from linked inspection findings in the database.</p>
              </div>
            })}
          </div>
          {!contractors.length && <EmptyMessage text="No subcontractors found for this view." />}
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-4 text-amber-800"><CircleAlert size={13} className="mt-0.5 shrink-0" />Blacklisted subcontractors are blocked from new contract creation. Existing agreements remain visible for controlled close-out.</p>
        </div>}

        {tab === 'contracts' && <div className="overflow-x-auto p-5 sm:p-6">
          <SectionHeading eyebrow="Awarded work packages" title="Contracts register" />
          <table className="w-full min-w-[790px] text-left"><thead><tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400"><th className="pb-3">Contract / scope</th><th className="pb-3">Project</th><th className="pb-3">Subcontractor</th><th className="pb-3">Value</th><th className="pb-3">Retention</th><th className="pb-3">Period</th><th className="pb-3">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{contracts.map((contract) => {
              const project = data.Projects.find((item) => item.project_id === contract.project_id)
              const contractor = data.Subcontractors.find((item) => item.subcontractor_id === contract.subcontractor_id)
              return <tr key={contract.contract_id} className="align-top hover:bg-slate-50/60">
                <td className="py-3.5"><p className="text-xs font-bold text-slate-700">{contract.contract_id}</p><p className="mt-1 max-w-[190px] text-[11px] leading-4 text-slate-400">{contract.scope_of_work}</p></td>
                <td className="py-3.5 text-xs font-medium text-slate-600">{project?.project_name}</td>
                <td className="py-3.5 text-xs font-semibold text-slate-600">{contractor?.company_name}<p className="mt-1 text-[11px] font-normal text-slate-400">{contractor?.trade_specialty}</p></td>
                <td className="py-3.5 text-[11px] font-bold text-slate-700">{formatMoney(contract.contract_value, true)}</td>
                <td className="py-3.5"><span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">{contract.retention_pct}%</span></td>
                <td className="py-3.5 text-[11px] text-slate-500">{contract.start_date}<p className="mt-1">{contract.end_date}</p></td>
                <td className="py-3.5"><Badge>{contract.status}</Badge></td>
              </tr>
            })}</tbody>
          </table>
          {!contracts.length && <EmptyMessage text="No contracts in the selected project view." />}
        </div>}

        {tab === 'certificates' && <div className="grid xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,.7fr)]">
          <div className="p-5 sm:p-6">
            <SectionHeading eyebrow="Interim valuations" title="Payment certificates" />
            <div className="space-y-3">
              {certificates.map((cert) => {
                const contract = data.Contracts.find((item) => item.contract_id === cert.contract_id)
                const sub = data.Subcontractors.find((item) => item.subcontractor_id === contract?.subcontractor_id)
                const milestone = data.Milestones.find((item) => item.milestone_id === cert.milestone_id)
                const project = data.Projects.find((item) => item.project_id === contract?.project_id)
                return <div key={cert.certificate_id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-xs font-bold text-slate-800">{cert.certificate_id}</h3><Badge>{cert.payment_status}</Badge></div><p className="mt-1.5 text-xs text-slate-500">{sub?.company_name} · {project?.project_name}</p><p className="mt-1 text-xs text-slate-400">{milestone?.milestone_name} · Certified {cert.certificate_date}</p></div>
                    <button onClick={() => setVoucherId(cert.certificate_id)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"><FileText size={13} /> Voucher</button>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3">
                    <Value label="Gross" value={formatMoney(cert.gross_amount, true)} />
                    <Value label={`Retention (${contract?.retention_pct}%)`} value={formatMoney(cert.retention_deducted, true)} tone="amber" />
                    <Value label="Net due" value={formatMoney(cert.net_payment_due, true)} tone="green" />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-[11px] text-slate-400">Certified by {cert.certified_by_name}</p>
                    {cert.payment_status !== 'Paid' && <Button size="sm" variant={cert.payment_status === 'Draft' ? 'primary' : 'success'} disabled={cert.payment_status === 'Draft' ? !allowedToManage : activeRole !== 'Project Director'} onClick={() => statusAction(cert)}>{cert.payment_status === 'Draft' ? <><BadgeCheck size={12} /> Approve</> : <><CircleDollarSign size={12} /> Mark paid</>}</Button>}
                  </div>
                </div>
              })}
              {!certificates.length && <EmptyMessage text="No payment certificates are available in this view." />}
            </div>
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 p-5 sm:p-6 xl:border-l xl:border-t-0">
            <SectionHeading eyebrow="Retention engine" title="Generate certificate" />
            {activeRole === 'Subcontractor' ? <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-[11px] leading-5 text-blue-800"><LockKeyhole size={16} className="mb-2" /><p>Payment certificates are visible in read-only mode for your assigned contract. Generation and approval are handled by the General Contractor.</p></div> : !allowedToManage ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs leading-4 text-slate-500"><ShieldCheck size={16} className="mb-2 text-blue-700" /><p><strong className="text-slate-700">Manager authorization required.</strong> Switch to Project Manager or Project Director to generate a payment certificate from certified work.</p></div> :
              <form onSubmit={generateCertificate} className="space-y-3">
                <label className="block text-xs font-semibold text-slate-600">Active contract<select required value={selectedContract} onChange={(event) => { setSelectedContract(event.target.value); setSelectedMilestone('') }} className={`${inputClass} mt-1.5`}><option value="">Select a contract…</option>{contracts.filter((item) => item.status === 'Active').map((contract) => <option key={contract.contract_id} value={contract.contract_id}>{contract.contract_id} · {data.Subcontractors.find((sub) => sub.subcontractor_id === contract.subcontractor_id)?.company_name}</option>)}</select></label>
                <label className="block text-xs font-semibold text-slate-600">Certified milestone<select required value={selectedMilestone} onChange={(event) => setSelectedMilestone(event.target.value)} disabled={!selectedContract} className={`${inputClass} mt-1.5 disabled:bg-slate-100`}><option value="">Select a certified milestone…</option>{certifiedMilestones.map((milestone) => <option key={milestone.milestone_id} value={milestone.milestone_id}>{milestone.milestone_name} · {formatMoney(milestone.milestone_value, true)}</option>)}</select></label>
                {selectedContractData && <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Automatic calculation</p>
                  {selectedMilestone ? (() => {
                    const milestone = data.Milestones.find((item) => item.milestone_id === Number(selectedMilestone))
                    const gross = milestone?.milestone_value || 0
                    const retention = Math.round(gross * selectedContractData.retention_pct / 100)
                    return <><Value label="Gross certified" value={formatMoney(gross)} /><Value label={`Retention held · ${selectedContractData.retention_pct}%`} value={`− ${formatMoney(retention)}`} tone="amber" /><div className="border-t border-slate-100 pt-2"><Value label="Net payment due" value={formatMoney(gross - retention)} tone="green" /></div></>
                  })() : <p className="text-xs text-slate-400">Choose a certified milestone to preview retention and net amount.</p>}
                </div>}
                <Button className="w-full" type="submit" disabled={!selectedContract || !selectedMilestone}><FilePlus2 size={14} /> Create draft & preview voucher</Button>
                <p className="text-center text-[11px] text-slate-400">Draft certificate is automatically audited; approval needs manager authority.</p>
              </form>}
          </div>
        </div>}
      </Panel>

      <Modal open={Boolean(showContractForm)} onClose={() => setShowContractForm(false)} title="Create subcontract" description="Award a work package to an eligible subcontractor.">
        <form onSubmit={submitContract} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-600">Subcontractor<select required value={contractDraft.subcontractor_id} onChange={(event) => setContractDraft({ ...contractDraft, subcontractor_id: event.target.value })} className={`${inputClass} mt-1.5`}><option value="">Select an eligible company…</option>{data.Subcontractors.map((item) => <option key={item.subcontractor_id} value={item.subcontractor_id} disabled={item.blacklist_flag}>{item.company_name}{item.blacklist_flag ? ' · BLACKLISTED' : ''}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-600">Contract value (PKR)<input required type="number" min="1" value={contractDraft.contract_value} onChange={(event) => setContractDraft({ ...contractDraft, contract_value: event.target.value })} className={`${inputClass} mt-1.5`} /></label>
            <label className="block text-xs font-semibold text-slate-600">Retention %<select required value={contractDraft.retention_pct} onChange={(event) => setContractDraft({ ...contractDraft, retention_pct: event.target.value })} className={`${inputClass} mt-1.5`}>{[5, 6, 7, 7.5, 8, 9, 10].map((item) => <option key={item} value={item}>{item}%</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-600">Start date<input required type="date" value={contractDraft.start_date} onChange={(event) => setContractDraft({ ...contractDraft, start_date: event.target.value })} className={`${inputClass} mt-1.5`} /></label>
            <label className="block text-xs font-semibold text-slate-600">End date<input required type="date" value={contractDraft.end_date} onChange={(event) => setContractDraft({ ...contractDraft, end_date: event.target.value })} className={`${inputClass} mt-1.5`} /></label>
          </div>
          <label className="block text-xs font-semibold text-slate-600">Scope of work<textarea required rows="3" value={contractDraft.scope_of_work} onChange={(event) => setContractDraft({ ...contractDraft, scope_of_work: event.target.value })} className={`${inputClass} mt-1.5 resize-y`} placeholder="Describe the awarded work package…" /></label>
          <div className="flex justify-end gap-2 pt-2"><Button variant="secondary" type="button" onClick={() => setShowContractForm(false)}>Cancel</Button><Button type="submit"><Plus size={13} /> Create contract</Button></div>
        </form>
      </Modal>

      <Modal open={Boolean(selectedVoucher)} onClose={() => setVoucherId('')} title="Printable payment voucher" description={selectedVoucher ? `${selectedVoucher.certificate_id} · ${voucherProject?.project_name}` : ''} size="max-w-3xl">
        <PrintableVoucher certificate={selectedVoucher} contract={voucherContract} milestone={voucherMilestone} project={voucherProject} subcontractor={voucherSubcontractor} />
      </Modal>
    </div>
  )
}

function SummaryCard({ label, value, icon: Icon, note }) {
  return <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-4"><div><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-2 text-lg font-extrabold text-ink">{value}</p><p className="mt-1 text-[11px] text-slate-400">{note}</p></div><span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-navy"><Icon size={16} /></span></div>
}

function Value({ label, value, tone = 'default' }) {
  const text = tone === 'amber' ? 'text-amber-700' : tone === 'green' ? 'text-emerald-700' : 'text-slate-700'
  return <div className="flex items-center justify-between gap-2"><span className="text-xs text-slate-500">{label}</span><strong className={`text-xs ${text}`}>{value}</strong></div>
}

function EmptyMessage({ text }) {
  return <div className="py-12 text-center"><FileText className="mx-auto text-slate-300" size={25} /><p className="mt-2 text-xs text-slate-500">{text}</p></div>
}
