import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { findMockLocations } from '../../data/locationCatalog'

function LocationSearchInput({ value, onChange }) {
  const [draft, setDraft] = useState(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const isOpen = draft !== null
  const options = findMockLocations(draft ?? '')
  const active = options[activeIndex]

  const close = () => {
    setDraft(null)
    setActiveIndex(0)
  }

  const selectLocation = (location) => {
    onChange(location)
    close()
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') close()
    if (event.key === 'Enter' && isOpen && active) {
      event.preventDefault()
      selectLocation(active)
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const delta = event.key === 'ArrowDown' ? 1 : -1
      if (!isOpen) {
        setDraft('')
        setActiveIndex(delta === 1 ? 0 : options.length - 1)
      } else if (options.length) {
        setActiveIndex((activeIndex + delta + options.length) % options.length)
      }
    }
  }

  return (
    <div className="space-y-2">
      <label htmlFor="patient-search-location" className="block text-sm font-medium text-slate-700">
        Localização para buscar clínicas
      </label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id="patient-search-location"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen && options.length > 0}
          aria-activedescendant={isOpen && active ? `location-${active.id}` : undefined}
          aria-controls="patient-location-options"
          autoComplete="off"
          value={draft ?? value.label}
          onChange={(event) => {
            setDraft(event.target.value)
            setActiveIndex(0)
          }}
          onKeyDown={handleKeyDown}
          onFocus={(event) => event.target.select()}
          onBlur={close}
          placeholder="Digite um bairro ou cidade"
          className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200"
        />
        {isOpen && options.length > 0 && (
          <ul id="patient-location-options" role="listbox" className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
            {options.map((location, index) => (
              <li
                key={location.id}
                id={`location-${location.id}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectLocation(location)}
                className="cursor-pointer rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-emerald-50 aria-selected:bg-emerald-100"
              >
                {location.label}
              </li>
            ))}
          </ul>
        )}
        {isOpen && draft.trim() && options.length === 0 && (
          <p role="status" className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-600 shadow-lg">
            Nenhuma região encontrada. Escolha uma das regiões disponíveis.
          </p>
        )}
      </div>
      <p className="text-xs text-slate-500">Escolha uma região da lista para ordenar os exames por proximidade.</p>
    </div>
  )
}

export default LocationSearchInput
