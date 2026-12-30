import { useState } from 'react'
import { getCartPrivateTotal } from '../../data/catalogOffers'
import { getInsuranceNames } from '../../data/insurances'
import { formatCurrencyBRL } from '../../utils/serviceValidation'
import { ExamReviewButton, PatientEditButton } from './PatientActionButtons'
import DetailsToggle from './DetailsToggle'

export default function PatientDraftCard({ items, onEdit, onReview }) {
  const [expanded, setExpanded] = useState(false)
  const clinics = new Set(items.map(item => item.clinicId)).size
  const insured = items.filter(item => item.paymentType === 'CONVENIO').length

  return (
    <section aria-labelledby="draft-title" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="grid items-center gap-x-5 gap-y-2 md:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="draft-title" className="text-lg font-bold text-slate-900">Minha lista de exames</h2>
          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">Não enviada</span>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600 md:col-start-1 md:row-start-2">
          <span>{items.length} {items.length === 1 ? 'procedimento' : 'procedimentos'} · {clinics} {clinics === 1 ? 'clínica' : 'clínicas'}</span>
          {insured < items.length && (
            <span>Total particular <strong className="whitespace-nowrap text-slate-900">{formatCurrencyBRL(getCartPrivateTotal(items))}</strong></span>
          )}
          {insured > 0 && <span>{insured} via convênio</span>}
        </div>
        <div className="mt-2 flex items-center gap-2 md:col-start-2 md:row-start-1 md:mt-0">
          <PatientEditButton onClick={onEdit}>Editar</PatientEditButton>
          <ExamReviewButton compact onClick={onReview} />
        </div>
        <div className="justify-self-center md:justify-self-end">
          <DetailsToggle expanded={expanded} controls="draft-items" onToggle={() => setExpanded(value => !value)} />
        </div>
      </div>
      <ul id="draft-items" hidden={!expanded} className="mt-3 divide-y divide-slate-100 border-t border-slate-200">
        {expanded && items.map(item => (
          <li key={item.cartItemId} className="py-3 text-sm last:pb-0 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
              <span className="font-semibold text-slate-900">{item.examName}</span>
              <span className="text-slate-700">
                {item.paymentType === 'CONVENIO'
                  ? getInsuranceNames([item.selectedInsuranceId])[0] || 'Convênio'
                  : <><span className="sr-only">Pagamento particular </span>{formatCurrencyBRL(item.privatePrice)}</>}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              {new Date(`${item.selectedDate}T12:00:00`).toLocaleDateString('pt-BR')} às {item.selectedTimeSlot} · {item.clinicName}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
