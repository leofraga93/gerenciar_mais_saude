import { useEffect, useRef, useState } from 'react'
import { KeyRound } from 'lucide-react'
import FormField from '../common/FormField'
import { inputClassName } from '../../utils/formUtils'
import { formatCurrencyBRL } from '../../utils/serviceValidation'
import { getInsuranceNames } from '../../data/insurances'
import { CHECK_IN_METHOD } from '../../constants/billingConstants'
import { useCheckInByToken, usePreviewCheckIn } from '../../hooks/useAppointments'
import { getTokenCheckInAttemptState } from '../../services/appointmentService'

function loadAttempts() {
  try {
    return getTokenCheckInAttemptState()
  } catch (error) {
    return { locked: true, message: error.message }
  }
}

const primary = 'min-h-11 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer'
const checkbox = 'mt-0.5 size-5 shrink-0 accent-emerald-600'

function groupCandidates(items) {
  const groups = new Map()
  for (const item of items) {
    const key = JSON.stringify([item.selectedDate, item.beneficiaryType, item.beneficiaryName])
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return Array.from(groups.entries()).sort(([, a], [, b]) =>
    a[0].selectedDate.localeCompare(b[0].selectedDate))
}

function VisitSelection({ preview, pending, onConfirm, onCancel }) {
  const [selected, setSelected] = useState([])
  const [approved, setApproved] = useState(false)
  const items = preview.items.filter(item => selected.includes(item.appointmentId))
  const reversing = items.some(item => item.action === 'REVERSE_NO_SHOW')

  function toggle(id) {
    setApproved(false)
    setSelected(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }

  return (
    <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 text-sm text-slate-700">
      <p>Pedido {preview.orderId}. Marque apenas os procedimentos desta visita.</p>
      {groupCandidates(preview.items).map(([key, rows]) => {
        const person = rows[0]
        return (
          <fieldset key={key} disabled={pending} className="min-w-0 space-y-2">
            <legend className="wrap-anywhere font-semibold text-slate-900">
              {person.selectedDate.split('-').reverse().join('/')} · {person.beneficiaryName}
              {person.beneficiaryType === 'SELF' ? ' (titular)' : ' (terceiro)'}
            </legend>
            {rows.map(item => (
              <label key={item.appointmentId} className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 has-checked:border-emerald-600 has-checked:bg-emerald-50">
                <input type="checkbox" className={checkbox} checked={selected.includes(item.appointmentId)}
                  onChange={() => toggle(item.appointmentId)} />
                <span className="min-w-0 space-y-1 wrap-anywhere">
                  <span className="block font-semibold text-slate-900">{item.selectedTimeSlot} · {item.examName}</span>
                  <span className="block">{item.paymentType === 'CONVENIO'
                    ? 'Convênio · ' + (getInsuranceNames([item.insuranceId])[0] || 'Consultar guia')
                    : 'Particular · ' + formatCurrencyBRL(item.price)}</span>
                  <span className="block text-xs text-slate-600">Preparo: {item.descriptionPrep || 'Sem orientação cadastrada'}</span>
                  {item.action === 'REVERSE_NO_SHOW' && (
                    <span className="block font-semibold text-amber-800">Reverter ausência e marcar como realizado</span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
        )
      })}
      {reversing && (
        <label className="flex items-start gap-3 rounded-lg bg-amber-50 p-3 font-semibold text-amber-900">
          <input type="checkbox" className={checkbox} checked={approved} disabled={pending}
            onChange={event => setApproved(event.target.checked)} />
          Confirmo a reversão das ausências selecionadas para realizado.
        </label>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={pending} className="cursor-pointer px-3 py-2 font-semibold" onClick={onCancel}>Cancelar</button>
        <button type="button" className={primary} disabled={pending || !items.length || (reversing && !approved)}
          onClick={() => onConfirm(items.map(({ appointmentId, action }) => ({ appointmentId, action })))}>
          {pending ? 'Registrando…' : 'Confirmar seleção'}
        </button>
      </div>
    </div>
  )
}

export default function TokenCheckInForm({ onSuccessToast, onErrorToast }) {
  const [token, setToken] = useState('')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const input = useRef(null)
  const [attemptState, setAttemptState] = useState(loadAttempts)
  const lookup = usePreviewCheckIn()
  const confirm = useCheckInByToken()
  useEffect(() => {
    if (!attemptState.lockedUntil) return
    const remaining = Date.parse(attemptState.lockedUntil) - Date.now()
    const timeout = setTimeout(() => setAttemptState(loadAttempts()), Math.max(0, remaining))
    return () => clearTimeout(timeout)
  }, [attemptState.lockedUntil])

  function clearVisit() {
    setToken('')
    setPreview(null)
    setError('')
  }

  async function consult(event) {
    event.preventDefault()
    if (!/^[2-9A-HJ-NP-Z]{6}$/.test(token)) {
      setError('Informe um código válido de 6 caracteres.')
      input.current?.focus()
      return
    }
    setError('')
    try {
      setPreview(await lookup.mutateAsync({ token }))
    } catch (err) {
      setToken('')
      setError(err.message)
    } finally {
      lookup.reset()
      setAttemptState(loadAttempts())
    }
  }

  async function submit(items) {
    try {
      const { appointments } = await confirm.mutateAsync({ token, items })
      const reversals = appointments.filter(item => item.checkInMethod === CHECK_IN_METHOD.MANUAL_REVERSAL).length
      const arrivals = appointments.length - reversals
      clearVisit()
      const summary = `Chegadas registradas: ${arrivals}. Ausências revertidas: ${reversals}.`
      onSuccessToast?.(arrivals ? summary + ' Use “Marcar realizado” após o atendimento.' : summary)
    } catch (err) {
      clearVisit()
      setError(err.message)
      onErrorToast?.(err.message)
    } finally {
      confirm.reset()
      setAttemptState(loadAttempts())
    }
  }

  return (
    <section aria-labelledby="checkin-token-title" className="min-w-0 rounded-xl border border-emerald-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h2 id="checkin-token-title" className="flex items-center gap-2 text-base font-bold text-slate-900">
            <KeyRound className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
            Check-in presencial por token
          </h2>
          <p className="text-sm text-slate-600">Confira a pessoa e a data antes de registrar a chegada. Marque o procedimento como realizado após o atendimento.</p>
        </div>
        {!preview && (
          <form onSubmit={consult} className="flex w-full shrink-0 flex-col gap-3 sm:flex-row sm:items-start md:w-auto">
            <div className="sm:w-52">
              <FormField label="Código do pedido" htmlFor="reception-checkin-token" error={error}>
                <input ref={input} id="reception-checkin-token" type="password" autoComplete="off"
                  value={token} maxLength={6} placeholder="6 caracteres"
                  onChange={event => { setToken(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setError('') }}
                  disabled={attemptState.locked || lookup.isPending}
                  aria-invalid={Boolean(error)} aria-describedby={error ? 'reception-checkin-token-error' : undefined}
                  className={inputClassName(Boolean(error)) + ' font-mono tracking-wide'} />
              </FormField>
            </div>
            <button type="submit" disabled={attemptState.locked || lookup.isPending} className={primary + ' sm:mt-6'}>
              {lookup.isPending ? 'Consultando…' : 'Consultar token'}
            </button>
          </form>
        )}
      </div>
      {attemptState.locked && !error && <p role="alert" className="mt-3 text-sm text-amber-800">
        {attemptState.message || 'Validação bloqueada por 15 minutos após 5 tentativas inválidas.'}
      </p>}
      {preview && <VisitSelection preview={preview} pending={confirm.isPending} onConfirm={submit} onCancel={clearVisit} />}
    </section>
  )
}
