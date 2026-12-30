import { MapPin } from 'lucide-react'
import { getCartPrivateTotal } from '../../data/catalogOffers'
import { getInsuranceNames } from '../../data/insurances'
import { formatCurrencyBRL } from '../../utils/serviceValidation'

export default function ExamRequestSummary({ items, showPrep = false }) {
  const total = getCartPrivateTotal(items)
  return (
    <>
      <ul className="mt-5 space-y-3 [overflow-wrap:anywhere]">
        {items.map((item) => <li key={item.cartItemId} className="rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold text-slate-900">{item.examName}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin className="h-4 w-4" aria-hidden="true" />{item.clinicName}</p></div><span className="font-semibold text-slate-800">{item.paymentType === 'PARTICULAR' ? formatCurrencyBRL(item.privatePrice) : 'Via convênio'}</span></div>
          <p className="mt-3 text-sm text-slate-700">{new Date(`${item.selectedDate}T12:00:00`).toLocaleDateString('pt-BR')} às {item.selectedTimeSlot}</p>
          <p className="mt-1 text-sm text-slate-600">{item.paymentType === 'CONVENIO' ? `Convênio: ${getInsuranceNames([item.selectedInsuranceId])[0] || 'selecionado'}` : 'Pagamento particular'}</p>
          {showPrep && item.descriptionPrep && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">Preparo: {item.descriptionPrep}</p>}
        </li>)}
      </ul>
      <div className="mt-4 flex items-center justify-between rounded-lg bg-emerald-50 px-4 py-3 text-sm"><span className="font-semibold text-slate-700">Total particular</span><strong className="text-emerald-800">{formatCurrencyBRL(total)}</strong></div>
    </>
  )
}
