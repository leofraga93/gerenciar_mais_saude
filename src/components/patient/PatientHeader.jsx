import LogoutButton from '../common/LogoutButton'
import { useLayoutEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Search } from 'lucide-react'
import StickyHeader from '../common/StickyHeader'

function getInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'PC'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function PatientHeader({ fullName, cartButton, onLogout }) {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  return (
    <StickyHeader>
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:gap-4 md:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800 sm:flex">
            {getInitials(fullName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">{fullName || 'Paciente'}</p>
            <p className="truncate text-xs text-slate-600">Portal do paciente</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {cartButton ? (
            <>
              <Link to="/paciente/inicio" className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Meu perfil
              </Link>
              {cartButton}
            </>
          ) : (
            <>
              <Link to="/paciente/catalogo" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-200">
                <Search className="h-4 w-4" aria-hidden="true" /> Buscar exames
              </Link>
              <LogoutButton onLogout={onLogout} />
            </>
          )}
        </div>
      </div>
    </StickyHeader>
  )
}
