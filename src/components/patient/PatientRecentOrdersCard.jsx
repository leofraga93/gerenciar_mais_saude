import { useState } from 'react'
import { CreditCard } from 'lucide-react'
import PatientTokenButton from './PatientTokenButton'
import { attendedPerson } from '../../utils/patientOrders'
import DetailsToggle from './DetailsToggle'
import { StatusBadge } from '../clinic/StatusBadge'
import { ORDER_FEE_STATUS, PLATFORM_FEE_BRL } from '../../constants/billingConstants'
import { APPOINTMENT_STATUS, shouldPromptPatientAttendance } from '../../services/appointmentStateMachine'
import { formatCurrencyBRL } from '../../utils/serviceValidation'

export default function PatientRecentOrdersCard({ initialOrderId = '', orders = [], ...actions }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6" aria-labelledby="patient-orders-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="patient-orders-title" className="text-lg font-bold text-slate-900">Meus agendamentos</h2>
        <span className="text-xs text-slate-600">
          A taxa de {formatCurrencyBRL(PLATFORM_FEE_BRL)} é cobrada uma vez por clínica no pedido, após confirmação.
        </span>
      </div>
      {orders.length === 0 && (
        <p className="mt-3 text-sm text-slate-600">Suas solicitações de agendamento aparecerão aqui.</p>
      )}
      <ul className="mt-4 space-y-5">
        {orders.map(order => (
          <li key={order.orderId} className={order.orderId === initialOrderId
            ? 'rounded-xl border border-emerald-200 bg-emerald-50/40 p-3'
            : 'border-t border-slate-200 pt-4 first:border-0 first:pt-0'}>
            <h3 className="font-semibold text-slate-900 wrap-anywhere">Pedido {order.orderId}</h3>
            <div className="divide-y divide-slate-200">
              {order.clinics.map(group => (
                <ClinicGroup key={group.key} group={group} initiallyOpen={order.orderId === initialOrderId} {...actions} />
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ClinicGroup({ group, initiallyOpen, onDeclareAttendance, onPayOrderFee, payingOrderId }) {
  const [isExpanded, setExpanded] = useState(initiallyOpen)
  const { fee, items } = group
  const subtotal = items.reduce((sum, item) =>
    item.paymentType === 'PARTICULAR' ? sum + (item.price || 0) : sum, 0)
  return (
    <section aria-label={`${group.clinicName} · ${group.orderId}`} className="py-4 last:pb-0 wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h4 className="text-sm font-semibold text-slate-900">{group.clinicName}</h4>
          <div className="flex flex-wrap items-center gap-2">
            {fee && <StatusBadge status={fee.status} type="orderFee" size="sm" />}
            {group.token && <PatientTokenButton group={group} />}
          </div>
          {isExpanded && <p className="text-sm text-slate-700">Total particular: {formatCurrencyBRL(subtotal)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {fee?.status === ORDER_FEE_STATUS.PENDENTE_PAGAMENTO && onPayOrderFee && (
            <button type="button" disabled={Boolean(payingOrderId)} onClick={() => onPayOrderFee(fee)}
              aria-label={`Pagar taxa de ${formatCurrencyBRL(fee.feeAmount)} — ${fee.clinicName}, pedido ${fee.orderId}`}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              {payingOrderId === group.key ? 'Quitando…' : `Pagar taxa (${formatCurrencyBRL(fee.feeAmount)})`}
            </button>
          )}
          <DetailsToggle expanded={isExpanded} onToggle={() => setExpanded(open => !open)} />
        </div>
      </div>
      <ul className="mt-3 space-y-3">
        {items.map((item) => {
          const needsAttendancePrompt = shouldPromptPatientAttendance(item)
          return (
            <li
              key={item.appointmentId || item.id}
              className="rounded-lg border border-slate-200 p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {item.examName || item.serviceName}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 tabular-nums">
                    {new Date(
                      `${item.selectedDate || item.date}T12:00:00`,
                    ).toLocaleDateString('pt-BR')}{' '}
                    às {item.selectedTimeSlot || item.time} ·{' '}
                    {attendedPerson(item)}
                  </p>
                </div>
                <StatusBadge status={item.status} size="sm" />
              </div>

              {item.status === APPOINTMENT_STATUS.CONFIRMADO_CLINICA && item.checkedInAt && (
                <p className="mt-2 text-xs font-medium text-amber-800">Chegada registrada. Aguardando conclusão pela clínica.</p>
              )}

              {needsAttendancePrompt && onDeclareAttendance && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                  <span>O atendimento foi realizado?</span>
                  <button
                    type="button"
                    onClick={() => onDeclareAttendance(item)}
                    className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900 cursor-pointer"
                  >
                    Informar comparecimento
                  </button>
                </div>
              )}

              {isExpanded && (
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm text-slate-600">
                  <p>
                    <strong className="text-slate-700">Pagamento do exame:</strong>{' '}
                    {item.paymentType === 'CONVENIO'
                      ? `Convênio (${item.insurance})`
                      : `Particular (${formatCurrencyBRL(item.price || 0)} direto na clínica)`}
                  </p>
                  {item.descriptionPrep && (
                    <p>
                      <strong className="text-slate-700">Preparo:</strong>{' '}
                      {item.descriptionPrep}
                    </p>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
