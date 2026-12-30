import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ListChecks, LoaderCircle, MapPin, Pencil, Trash2, X } from 'lucide-react'
import { ExamReviewButton } from './PatientActionButtons'
import ExamCartItem from './ExamCartItem'
import { formatCurrencyBRL } from '../../utils/serviceValidation'
import { getInsuranceNames } from '../../data/insurances'
import Toast from '../common/Toast'
import { getCartOfferError, getSelectionErrors, hasCartItemErrors } from '../../data/catalogOffers'

function ExamCartDrawer({
  items,
  draftItem,
  isOpen,
  onClose,
  onAddDraft,
  onDraftAdded,
  onUpdateDraft,
  onRemoveItem,
  onEditItem,
  onClearCart,
  onRequestAppointments,
  isMutating = false,
  isSubmitting = false,
  requestError = '',
  requestErrorCode = '',
  onGoToPatientPortal = null,
}) {
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  const [draftStatus, setDraftStatus] = useState('idle')
  const [saveError, setSaveError] = useState('')
  const busy = useRef(false)
  const dialog = useRef(null)
  const successTimeout = useRef(null)
  const draftOfferError = draftItem && getCartOfferError(draftItem)
  const isEditingItem = Boolean(draftItem?.cartItemId)
  const requiresPortal = requestErrorCode === 'FEE_PAYMENT_PENDING' || requestErrorCode === 'ATTENDANCE_PENDING'
  const locked = isMutating || draftStatus !== 'idle'

  useEffect(() => () => window.clearTimeout(successTimeout.current), [])

  const save = async (action) => {
    if (busy.current || locked) return
    busy.current = true
    setSaveError('')
    try {
      await action()
      return true
    } catch (error) {
      setSaveError(error.message || 'Não foi possível salvar. Tente novamente.')
      return false
    } finally {
      busy.current = false
    }
  }

  const handleAddDraft = async () => {
    if (busy.current || locked || draftOfferError) return
    setHasAttemptedSubmit(true)
    const errors = getSelectionErrors(draftItem)
    const [first] = Object.keys(errors)
    if (first) {
      const control = document.getElementById(`exam-${first}`) || dialog.current.querySelector('fieldset button:enabled')
      control?.focus()
      return
    }

    setDraftStatus('loading')
    const saved = await save(() => Promise.all([
      onAddDraft(draftItem),
      new Promise((resolve) => window.setTimeout(resolve, 350)),
    ]))
    if (!saved) {
      setDraftStatus('idle')
      return
    }
    setDraftStatus('saved')
    successTimeout.current = window.setTimeout(onDraftAdded, 850)
  }

  const handleRequest = () => {
    if (requiresPortal || !items.length || locked || isSubmitting) return
    const firstInvalid = items.findIndex(hasCartItemErrors)
    if (firstInvalid !== -1) {
      setHasAttemptedSubmit(true)
      dialog.current.querySelectorAll('li')[firstInvalid]?.querySelector('button:enabled')?.focus()
      return
    }
    onRequestAppointments()
  }

  useEffect(() => {
    if (!isOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !locked) onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [locked, isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/40"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !locked) onClose()
      }}
    >
      <aside
        ref={dialog}
        aria-labelledby="exam-cart-title"
        aria-modal="true"
        className="ml-auto flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        role="dialog"
      >
        <Toast message={saveError} type="error" onClose={() => setSaveError('')} />
        <header className="flex items-start justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 id="exam-cart-title" className="text-xl font-bold text-slate-900">
              {draftItem ? (isEditingItem ? 'Editar exame' : 'Configurar exame') : 'Lista de exames'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {draftItem
                ? `${items.length} ${items.length === 1 ? 'exame já adicionado' : 'exames já adicionados'} à lista`
                : `${items.length} ${items.length === 1 ? 'exame selecionado' : 'exames selecionados'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={locked}
            aria-label={draftItem ? 'Fechar configuração do exame' : 'Fechar lista de exames'}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {draftItem ? (
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <article className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{draftItem.examName}</h3>
                    <p className="mt-1 text-sm text-slate-600">{formatCurrencyBRL(draftItem.privatePrice)}</p>
                  </div>
                </div>
                {draftItem.clinicName && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {draftItem.clinicName}
                  </p>
                )}
                {draftItem.descriptionPrep && (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                    {draftItem.descriptionPrep}
                  </p>
                )}
                <ExamCartItem
                  item={draftItem}
                  onUpdate={onUpdateDraft}
                  submitted={hasAttemptedSubmit}
                  disabled={locked}
                />
              </article>
            </div>
            <footer className="border-t border-slate-200 p-4 sm:p-6">
              <div className="space-y-3">
                {draftOfferError && <p role="alert" className="text-sm text-red-700">{draftOfferError}</p>}
                {!draftOfferError && !hasAttemptedSubmit && (
                  <p className="text-xs text-slate-600">Escolha uma data, um horário e uma forma de pagamento antes de adicionar o exame.</p>
                )}
                <button
                  type="button"
                  onClick={handleAddDraft}
                  disabled={locked || Boolean(draftOfferError)}
                  aria-live="polite"
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 disabled:cursor-not-allowed ${draftStatus === 'saved' ? 'bg-emerald-700' : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300'}`}
                >
                  {draftStatus === 'loading' ? (
                    <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> {isEditingItem ? 'Salvando alterações…' : 'Adicionando exame…'}</>
                  ) : draftStatus === 'saved' ? (
                    <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {isEditingItem ? 'Alterações salvas' : 'Exame adicionado'}</>
                  ) : isEditingItem ? 'Salvar alterações' : 'Adicionar exame'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={locked}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isEditingItem ? 'Voltar à lista' : 'Cancelar'}
                </button>
              </div>
            </footer>
          </>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <ListChecks className="h-10 w-10 text-slate-300" aria-hidden="true" />
            <p className="mt-4 font-semibold text-slate-800">Sua lista de exames está vazia</p>
            <p className="mt-1 text-sm text-slate-500">Escolha um exame na vitrine para iniciar sua solicitação.</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
            >
              Voltar à vitrine
            </button>
          </div>
        ) : (
          <>
            <ul className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
              {items.map((item) => {
                const offerError = getCartOfferError(item)
                const isUnavailable = Boolean(offerError)
                const errors = isUnavailable ? [] : Object.values(getSelectionErrors(item))
                return (
                  <li key={item.cartItemId} className={`rounded-xl border p-4 ${isUnavailable || errors.length > 0 ? 'border-red-300 bg-red-50/40' : 'border-slate-200'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900">{item.examName}</h3>
                        {!isUnavailable && <p className="mt-1 text-sm text-slate-600">{formatCurrencyBRL(item.privatePrice)}</p>}
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button type="button" disabled={isUnavailable || locked} onClick={() => onEditItem(item)} aria-label={`Editar ${item.examName}`} className="rounded-lg p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
                        <button type="button" disabled={locked} onClick={() => save(() => onRemoveItem(item.cartItemId))} aria-label={`Remover ${item.examName} da lista de exames`} className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                      </div>
                    </div>
                    {!isUnavailable && item.clinicName && (
                      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {item.clinicName}
                      </p>
                    )}
                    {isUnavailable && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{offerError}</p>}
                    {!isUnavailable && item.descriptionPrep && (
                      <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                        {item.descriptionPrep}
                      </p>
                    )}
                    <p className="mt-3 text-sm text-slate-700">{item.selectedDate ? new Date(`${item.selectedDate}T12:00:00`).toLocaleDateString('pt-BR') : 'Data não selecionada'}{item.selectedTimeSlot ? ` às ${item.selectedTimeSlot}` : ''}</p>
                    <p className="mt-1 text-sm text-slate-600">{item.paymentType === 'CONVENIO' ? `Convênio: ${getInsuranceNames([item.selectedInsuranceId])[0] || 'não selecionado'}` : 'Pagamento particular'}</p>
                    {errors.map((message) => (
                      <p key={message} role="alert" className="mt-2 text-sm text-red-700">{message}</p>
                    ))}
                  </li>
                )
              })}
            </ul>
            <footer className="border-t border-slate-200 p-4 sm:p-6">
              <div className="space-y-3">
                {requestError && (
                  <div role="alert" className="space-y-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                    <p>{requestError}</p>
                    {requiresPortal && onGoToPatientPortal && (
                        <button
                          type="button"
                          onClick={onGoToPatientPortal}
                          className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 cursor-pointer"
                        >
                          Ir para meu portal
                        </button>
                      )}
                  </div>
                )}
                {hasAttemptedSubmit && items.some(hasCartItemErrors) && <p className="text-sm text-red-700">Corrija os itens destacados para continuar.</p>}
                <p className="text-xs text-slate-500">
                  Cada clínica que confirmar um ou mais procedimentos deste pedido gera uma única taxa de R$ 5,00.
                </p>
                <ExamReviewButton
                  onClick={handleRequest}
                  disabled={requiresPortal || locked}
                  isSubmitting={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => save(onClearCart)}
                  disabled={locked || isSubmitting}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
                >
                  Remover todos
                </button>
              </div>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}

export default ExamCartDrawer
