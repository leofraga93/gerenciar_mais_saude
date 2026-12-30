import { ChevronDown, ChevronUp } from 'lucide-react'

export default function DetailsToggle({ expanded, controls, onToggle }) {
  const Icon = expanded ? ChevronUp : ChevronDown
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onToggle}
      className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 cursor-pointer"
    >
      {expanded ? 'Ocultar detalhes' : 'Ver detalhes'}
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  )
}
