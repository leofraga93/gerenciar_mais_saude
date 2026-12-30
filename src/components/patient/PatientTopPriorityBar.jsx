import PatientTokenButton from './PatientTokenButton'
import { attendedPerson } from '../../utils/patientOrders'
import { AlertCircle, CreditCard, KeyRound } from 'lucide-react'
import { APPOINTMENT_STATUS } from '../../data/appointments'
import { ORDER_FEE_STATUS } from '../../constants/billingConstants'
import { shouldPromptPatientAttendance } from '../../services/appointmentStateMachine'
import { formatCurrencyBRL } from '../../utils/serviceValidation'

function formatDate(dateStr) {
  if (!dateStr) return '—'
  const [year, month, day] = dateStr.split('-')
  return `${day}/${month}/${year}`
}

export default function PatientTopPriorityBar({
  orders = [],
  appointments = [],
  orderFees = [],
  onPayOrderFee,
  payingOrderId = '',
  onDeclareAttendance,
}) {
  const activeTokens = orders.flatMap(order => order.clinics.filter(group => group.token))

  const pendingFees = orderFees.filter(
    (fee) => fee.status === ORDER_FEE_STATUS.PENDENTE_PAGAMENTO,
  )

  const pendingAttendanceItems = appointments.filter((apt) => shouldPromptPatientAttendance(apt))

  if (
    activeTokens.length === 0 &&
    pendingFees.length === 0 &&
    pendingAttendanceItems.length === 0
  ) {
    return null
  }

  return (
    <section aria-label="Ações prioritárias do paciente" className="space-y-4">
      {activeTokens.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs sm:p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <KeyRound className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            {activeTokens.length === 1 ? 'Token de atendimento' : 'Tokens de atendimento'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Apresente o código na recepção da clínica indicada. Use o mesmo código nas demais visitas a essa clínica para este pedido.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {activeTokens.map(group => (
              <div key={group.key} className="flex min-w-0 flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 wrap-anywhere">
                  <p className="text-sm font-semibold text-slate-900">{group.clinicName}</p>
                  <p className="text-xs font-semibold text-emerald-900">Pedido {group.orderId}</p>
                  {group.candidates.map(item => (
                    <div key={item.id} className="mt-2 text-xs leading-relaxed text-slate-700">
                      <p>{item.examName} · {attendedPerson(item)}</p>
                      <p>{formatDate(item.selectedDate)} às {item.selectedTimeSlot}</p>
                      {item.status === APPOINTMENT_STATUS.NAO_COMPARECEU && (
                        <p className="font-medium text-slate-800">Ausência registrada. Se compareceu, apresente o código na recepção para revisão.</p>
                      )}
                    </div>
                  ))}
                </div>
                <PatientTokenButton group={group} />
              </div>
            ))}
          </div>
        </div>
      )}

      {pendingFees.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pendingFees.length === 1 ? '1 taxa pendente' : `${pendingFees.length} taxas pendentes`}
                {' · '}{formatCurrencyBRL(pendingFees.reduce((sum, fee) => sum + fee.feeAmount, 0))}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                Pague por PIX, uma taxa por clínica em cada pedido. Você pode apresentar o token na clínica mesmo antes de pagar. Enquanto houver taxas pendentes, novos pedidos ficam bloqueados.
              </p>
            </div>
          </div>
          <ul className="mt-4 divide-y divide-amber-200 border-t border-amber-200">
            {pendingFees.map((fee) => {
              const key = `${fee.orderId}:${fee.clinicId}`
              const label = payingOrderId === key ? 'Confirmando PIX…' : `Pagar ${formatCurrencyBRL(fee.feeAmount)}`
              return (
                <li key={key} className="flex flex-col gap-2 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0 wrap-anywhere">
                    <div className="text-sm font-semibold text-slate-900">{fee.clinicName}</div>
                    <div className="mt-0.5 text-xs text-slate-600">Pedido {fee.orderId}</div>
                  </div>
                  <button
                    type="button"
                    aria-label={`${label} — ${fee.clinicName}, pedido ${fee.orderId}`}
                    disabled={Boolean(payingOrderId)}
                    onClick={() => onPayOrderFee(fee)}
                    className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white tabular-nums shadow-sm transition hover:bg-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {pendingAttendanceItems.length > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Confirme o comparecimento</h2>
          <ul className="mt-2 divide-y divide-blue-200">
            {pendingAttendanceItems.map(item => (
              <li key={item.id} className="flex flex-col gap-3 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 text-xs leading-relaxed text-slate-700 wrap-anywhere">
                  <p className="text-sm font-semibold text-slate-900">{item.examName} · {attendedPerson(item)}</p>
                  <p>{item.clinicName} · Pedido {item.orderId}</p>
                  <p>{formatDate(item.selectedDate)} às {item.selectedTimeSlot}</p>
                </div>
                <button type="button" onClick={() => onDeclareAttendance(item)}
                  aria-label={`Confirmar comparecimento de ${attendedPerson(item)} — ${item.examName}, ${item.clinicName}, pedido ${item.orderId}`}
                  className="min-h-11 shrink-0 cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-200">
                  Confirmar comparecimento
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
