import { X } from 'lucide-react'
import ExamRequestSummary from './ExamRequestSummary'

function ExamRequestReviewModal({ items, onClose, onConfirm, isAuthenticated, isSubmitting }) {
  if (!items?.length) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (!isSubmitting && event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="exam-review-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
        <header className="flex items-start justify-between gap-4">
          <div><h2 id="exam-review-title" className="text-2xl font-bold text-slate-900">Revise sua solicitação</h2><p className="mt-1 text-sm text-slate-600">Confira os exames, as datas e os horários.</p></div>
          <button type="button" disabled={isSubmitting} onClick={onClose} aria-label="Fechar revisão" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"><X className="h-5 w-5" aria-hidden="true" /></button>
        </header>
        <ExamRequestSummary items={items} showPrep />
        {!isAuthenticated && (
          <p className="mt-4 text-sm text-slate-600">Sua lista será mantida. Ao entrar ou concluir o cadastro, a solicitação será enviada automaticamente.</p>
        )}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button type="button" disabled={isSubmitting} onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Voltar à lista</button>
          <button type="button" disabled={isSubmitting} onClick={onConfirm} className="rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-70">
            <span role="status">{isSubmitting ? 'Enviando solicitação…' : isAuthenticated ? 'Enviar solicitação' : 'Continuar para acesso'}</span>
          </button>
        </div>
      </section>
    </div>
  )
}

export default ExamRequestReviewModal
