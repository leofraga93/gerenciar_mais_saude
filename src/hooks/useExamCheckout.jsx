import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ListChecks } from 'lucide-react'
import ExamCheckoutDialogs from '../components/patient/ExamCheckoutDialogs'
import { useExamCart } from './useExamCart'
import { hasCartItemErrors } from '../data/catalogOffers'
import { useCreateAppointmentOrder } from './usePatientAppointments'

export default function useExamCheckout(patient, onRequireAuth, { startWithList = false } = {}) {
  const navigate = useNavigate()
  const [isCartOpen, setCartOpen] = useState(startWithList)
  const [isReviewOpen, setReviewOpen] = useState(false)
  const [draftExam, setDraftExam] = useState(null)
  const [requestError, setRequestError] = useState('')
  const [requestErrorCode, setRequestErrorCode] = useState('')
  const orderMutation = useCreateAppointmentOrder()
  const { items: cartItems, itemCount, addItem, updateItem, removeItem, clearCart, isMutating } = useExamCart()
  const sendingOrder = useRef(false)

  const beginExamRequest = useCallback((item) => {
    setRequestError('')
    setRequestErrorCode('')
    setDraftExam(item)
    setCartOpen(true)
  }, [])

  const updateDraftExam = useCallback((_, updates) => {
    setDraftExam((current) => current ? { ...current, ...updates } : current)
  }, [])

  const closeExamList = useCallback(() => {
    setRequestError('')
    setRequestErrorCode('')
    setCartOpen(false)
    setDraftExam(null)
  }, [])

  const submitOrder = useCallback(async (account) => {
    if (sendingOrder.current) return
    sendingOrder.current = true
    setRequestError('')
    setRequestErrorCode('')
    try {
      const order = await orderMutation.mutateAsync({ items: cartItems, patient: account })
      await clearCart()
      setCartOpen(false)
      navigate('/paciente/inicio', { replace: true, state: { orderId: order.orderId } })
    } catch (error) {
      setRequestError(error.message || 'Não foi possível registrar os agendamentos. Revise os itens e tente novamente.')
      setRequestErrorCode(error.code || '')
      setCartOpen(true)
    } finally {
      sendingOrder.current = false
      setReviewOpen(false)
    }
  }, [cartItems, clearCart, navigate, orderMutation])

  const confirmRequestReview = () => {
    if (patient) {
      submitOrder(patient)
      return
    }
    setReviewOpen(false)
    onRequireAuth()
  }

  const openRequestReview = useCallback(() => {
    if (!cartItems.length || isMutating || sendingOrder.current) return
    if (cartItems.some(hasCartItemErrors)) {
      setCartOpen(true)
      return
    }
    setCartOpen(false)
    setReviewOpen(true)
  }, [cartItems, isMutating])

  const cartButton = (
    <button
      type="button"
      onClick={() => {
        setDraftExam(null)
        setCartOpen(true)
      }}
      aria-label={`Abrir lista de exames: ${itemCount} ${itemCount === 1 ? 'exame' : 'exames'}`}
      aria-expanded={isCartOpen}
      className="relative inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
    >
      <ListChecks className={`h-4 w-4 ${itemCount > 0 ? 'text-red-600' : 'text-slate-500'}`} aria-hidden="true" />
      <span className="hidden sm:inline">Lista de exames</span>
      <span className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none text-white ${itemCount > 0 ? 'bg-red-600' : 'bg-slate-400'}`}>
        {itemCount}
      </span>
    </button>
  )

  const dialogs = (
    <ExamCheckoutDialogs
      drawer={isCartOpen && {
        isOpen: true,
        isMutating,
        items: cartItems,
        draftItem: draftExam,
        onClose: draftExam?.cartItemId ? () => setDraftExam(null) : closeExamList,
        onAddDraft: (item) => item.cartItemId ? updateItem(item.cartItemId, item) : addItem(item),
        onDraftAdded: draftExam?.cartItemId ? () => setDraftExam(null) : closeExamList,
        onUpdateDraft: updateDraftExam,
        onEditItem: setDraftExam,
        onRemoveItem: removeItem,
        onClearCart: clearCart,
        onRequestAppointments: openRequestReview,
        isSubmitting: orderMutation.isPending,
        requestError,
        requestErrorCode,
        onGoToPatientPortal: () => {
          closeExamList()
          navigate('/paciente/inicio')
        },
      }}
      review={isReviewOpen && {
        items: cartItems,
        isAuthenticated: Boolean(patient),
        isSubmitting: orderMutation.isPending || isMutating,
        onClose: () => {
          setReviewOpen(false)
          setCartOpen(true)
        },
        onConfirm: confirmRequestReview,
      }}
    />
  )

  return { cartButton, dialogs, beginExamRequest, setCartOpen, submitOrder, itemCount, cartItems, openRequestReview }
}
