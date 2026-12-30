import { useState } from 'react'
import FormField from '../common/FormField'
import { inputClassName } from '../../utils/formUtils'
import { getSelectionErrors } from '../../data/catalogOffers'
import { CalendarDays, Clock3, Info } from 'lucide-react'
import { INSURANCES } from '../../data/insurances'
import { getAvailableClinicSlots } from '../../data/clinicAvailability'

const PAYMENT_OPTIONS = [
  { id: 'PARTICULAR', label: 'Particular' },
  { id: 'CONVENIO', label: 'Convênio' },
]

function formatDateLabel(dateValue) {
  const [year, month, day] = dateValue.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
  })
}

function ExamCartItem({ item, onUpdate, submitted, disabled = false }) {
  const [touched, setTouched] = useState({})
  const availableDays = getAvailableClinicSlots(item.clinicId, new Date(), item.selectedPeriod)
  const errors = getSelectionErrors(item, availableDays)
  const errorFor = (field) => submitted || touched[field] ? errors[field] : ''
  const fieldProps = (field) => ({
    id: `exam-${field}`,
    'aria-invalid': Boolean(errorFor(field)),
    'aria-describedby': errorFor(field) ? `exam-${field}-error` : undefined,
    onBlur: () => setTouched((prev) => ({ ...prev, [field]: true })),
    className: inputClassName(Boolean(errorFor(field))),
  })
  const selectedDay = availableDays.find((day) => day.date === item.selectedDate)
  const compatibleInsurances = INSURANCES.filter(
    (insurance) =>
      insurance.id !== 'ins-particular' &&
      (item.insuranceIds || []).includes(insurance.id)
  )
  const offersParticular = (item.insuranceIds || []).includes('ins-particular')
  const selectedInsuranceIsCompatible = compatibleInsurances.some(
    (insurance) => insurance.id === item.selectedInsuranceId
  )

  const updatePaymentType = (paymentType) => {
    if (paymentType === 'PARTICULAR' && !offersParticular) return
    if (paymentType === 'CONVENIO' && compatibleInsurances.length === 0) return

    onUpdate(item.cartItemId, {
      paymentType,
      selectedInsuranceId: paymentType === 'CONVENIO' && selectedInsuranceIsCompatible ? item.selectedInsuranceId : '',
    })
  }

  return (
    <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          htmlFor="exam-date"
          error={errorFor('date')}
          label={
            <span className="mb-1.5 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Data disponível
            </span>
          }
        >
          <select
            {...fieldProps('date')}
            value={selectedDay?.date || ''}
            disabled={disabled}
            onChange={(event) =>
              onUpdate(item.cartItemId, {
                selectedDate: event.target.value,
                selectedTimeSlot: '',
              })
            }
          >
            <option value="">Selecione uma data</option>
            {availableDays.map((day) => (
              <option key={day.date} value={day.date}>{formatDateLabel(day.date)}</option>
            ))}
          </select>
        </FormField>

        <FormField
          htmlFor="exam-time"
          error={errorFor('time')}
          label={
            <span className="mb-1.5 flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Horário disponível
            </span>
          }
        >
          <select
            {...fieldProps('time')}
            value={errors.time ? '' : item.selectedTimeSlot}
            onChange={(event) => onUpdate(item.cartItemId, { selectedTimeSlot: event.target.value })}
            disabled={!selectedDay || disabled}
          >
            <option value="">Selecione um horário</option>
            {selectedDay?.timeSlots.map((timeSlot) => (
              <option key={timeSlot} value={timeSlot}>{timeSlot}</option>
            ))}
          </select>
        </FormField>
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Forma de pagamento</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {PAYMENT_OPTIONS.map((option) => {
            const isUnavailable = option.id === 'CONVENIO'
              ? compatibleInsurances.length === 0
              : !offersParticular
            const isSelected = item.paymentType === option.id
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isSelected}
                aria-describedby={errorFor('payment') ? 'exam-payment-error' : undefined}
                disabled={isUnavailable || disabled}
                onClick={() => updatePaymentType(option.id)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-300'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>

        {item.paymentType === 'CONVENIO' && compatibleInsurances.length > 0 ? (
          <FormField htmlFor="exam-payment" label="Convênio" error={errorFor('payment')}>
            <select
              {...fieldProps('payment')}
              value={selectedInsuranceIsCompatible ? item.selectedInsuranceId : ''}
              disabled={disabled}
              onChange={(event) =>
                onUpdate(item.cartItemId, { selectedInsuranceId: event.target.value })
              }
            >
              <option value="">Selecione um convênio</option>
              {compatibleInsurances.map((insurance) => (
                <option key={insurance.id} value={insurance.id}>{insurance.name}</option>
              ))}
            </select>
          </FormField>
        ) : errorFor('payment') ? (
          <p role="alert" id="exam-payment-error" className="mt-2 text-sm text-red-600">{errors.payment}</p>
        ) : null}
        {compatibleInsurances.length === 0 && (
          <p className="mt-2 flex items-center gap-1 text-sm text-slate-600">
            <Info className="h-4 w-4" aria-hidden="true" />
            Este serviço não aceita convênio.
          </p>
        )}
      </fieldset>
    </div>
  )
}

export default ExamCartItem
