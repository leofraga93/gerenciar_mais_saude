import { useEffect, useState } from 'react'
import { Check, ClipboardCopy } from 'lucide-react'

export default function PatientTokenButton({ group }) {
  const [feedback, setFeedback] = useState('')
  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(''), 2500)
    return () => clearTimeout(timer)
  }, [feedback])

  async function copy() {
    try {
      await navigator.clipboard.writeText(group.token)
      setFeedback('copied')
    } catch {
      setFeedback('failed')
    }
  }

  const Icon = feedback === 'copied' ? Check : ClipboardCopy
  return (
    <>
      <button
        type="button"
        title="Copiar token"
        aria-label={`Copiar token de ${group.clinicName}, pedido ${group.orderId}: ${group.token}`}
        onClick={copy}
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 font-mono text-base font-bold tracking-widest text-emerald-800 tabular-nums shadow-2xs hover:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <span className="select-all">{group.token}</span>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
      {feedback === 'copied' && <span className="sr-only" role="status">Token copiado.</span>}
      {feedback === 'failed' && <span className="text-xs text-red-700" role="alert">Não foi possível copiar. Selecione o código e copie manualmente.</span>}
    </>
  )
}
