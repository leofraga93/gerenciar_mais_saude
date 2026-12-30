import { PencilLine } from 'lucide-react'

export function PatientEditButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-200"
    >
      <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </button>
  )
}

export function ExamReviewButton({ onClick, compact = false, disabled = false, isSubmitting = false }) {
  const layout = compact ? 'flex-1 py-2.5 md:flex-none' : 'w-full py-3'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isSubmitting}
      className={`${layout} cursor-pointer rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:bg-slate-300`}
    >
      {isSubmitting ? 'Enviando solicitação…' : compact ? 'Revisar' : 'Revisar solicitação'}
    </button>
  )
}
