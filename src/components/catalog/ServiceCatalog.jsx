import { useMemo, useState } from 'react'
import { Activity, ArrowRight, Clock3, FileText, FlaskConical, HeartPulse, Stethoscope } from 'lucide-react'
import { STANDARD_PROCEDURES_CATALOG } from '../../data/standardCatalog'
import { CART_CATEGORY_BY_CATALOG_CATEGORY, resolveOffer } from '../../data/catalogOffers'
import { DEFAULT_SEARCH_LOCATION_ID, MOCK_SEARCH_LOCATIONS, getHaversineDistanceKm } from '../../data/locationCatalog'
import { SERVICE_CATEGORIES } from '../../constants/catalogConstants'
import { INSURANCES, getInsuranceNames } from '../../data/insurances'
import { formatCurrencyBRL } from '../../utils/serviceValidation'
import { CatalogFilters } from './CatalogFilters'
import LocationSearchInput from '../patient/LocationSearchInput'
import { APPOINTMENT_PERIODS, getAvailableClinicSlots } from '../../data/clinicAvailability'

const CLINIC_LOCATION_BY_NEIGHBORHOOD = {
  'Vilas do Atlântico': 'vilas-atlantico',
  'Estrada do Coco': 'estrada-coco',
  Centro: 'centro-lauro',
}

function getCategoryIcon(category) {
  switch (category) {
    case 'laboratorio':
      return <FlaskConical className="h-4 w-4 text-sky-600" aria-hidden="true" />
    case 'imagem':
      return <Activity className="h-4 w-4 text-emerald-600" aria-hidden="true" />
    case 'cardiologia':
      return <HeartPulse className="h-4 w-4 text-rose-600" aria-hidden="true" />
    case 'consultas':
      return <Stethoscope className="h-4 w-4 text-indigo-600" aria-hidden="true" />
    default:
      return <FileText className="h-4 w-4 text-teal-600" aria-hidden="true" />
  }
}

function getCategoryBadgeClass(category) {
  switch (category) {
    case 'laboratorio':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    case 'imagem':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    case 'cardiologia':
      return 'border-rose-200 bg-rose-50 text-rose-700'
    case 'consultas':
      return 'border-indigo-200 bg-indigo-50 text-indigo-700'
    default:
      return 'border-slate-200 bg-slate-50 text-slate-700'
  }
}

export default function ServiceCatalog({ onAddToCart }) {
  const catalog = useMemo(() => STANDARD_PROCEDURES_CATALOG.map((exam) => ({
    ...exam,
    offer: resolveOffer(exam.id),
  })), [])
  const prices = catalog.filter(({ offer }) => offer).map(({ offer }) => offer.privatePrice)
  const baseMinPrice = prices.length ? Math.min(...prices) : 0
  const baseMaxPrice = prices.length ? Math.max(...prices) : 0
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedInsurance, setSelectedInsurance] = useState('all')
  const [selectedPeriod, setSelectedPeriod] = useState('all')
  const [minPrice, setMinPrice] = useState(baseMinPrice)
  const [maxPrice, setMaxPrice] = useState(baseMaxPrice)
  const [visibleCount, setVisibleCount] = useState(9)
  const [searchLocation, setSearchLocation] = useState(
    MOCK_SEARCH_LOCATIONS.find((location) => location.id === DEFAULT_SEARCH_LOCATION_ID)
  )

  const resetVisibleCount = (callback) => (value) => {
    callback(value)
    setVisibleCount(9)
  }

  const [locationReset, setLocationReset] = useState(0)
  const handleResetFilters = () => {
    setLocationReset((count) => count + 1)
    setSearchTerm('')
    setSelectedCategory('all')
    setSelectedInsurance('all')
    setSelectedPeriod('all')
    setMinPrice(baseMinPrice)
    setMaxPrice(baseMaxPrice)
    setSearchLocation(MOCK_SEARCH_LOCATIONS.find((location) => location.id === DEFAULT_SEARCH_LOCATION_ID))
    setVisibleCount(9)
  }

  const filteredCatalog = useMemo(() => {
    const term = searchTerm.toLowerCase().trim()

    return catalog.filter((item) => {
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory
      const { offer } = item
      const matchesInsurance = selectedInsurance === 'all' || offer?.insuranceIds.includes(selectedInsurance)
      const matchesPeriod = selectedPeriod === 'all' ||
        (offer && getAvailableClinicSlots(offer.clinic.id, new Date(), selectedPeriod).length > 0)
      const matchesPrice = offer
        ? offer.privatePrice >= minPrice && offer.privatePrice <= maxPrice
        : minPrice === baseMinPrice && maxPrice === baseMaxPrice
      const matchesTerm =
        !term ||
        item.name.toLowerCase().includes(term) ||
        item.tussCode?.toLowerCase().includes(term) ||
        offer?.descriptionPrep?.toLowerCase().includes(term)

      return matchesCategory && matchesInsurance && matchesPeriod && matchesPrice && matchesTerm
    })
  }, [catalog, baseMinPrice, baseMaxPrice, maxPrice, minPrice, searchTerm, selectedCategory, selectedInsurance, selectedPeriod])

  const orderedCatalog = useMemo(() => {
    return filteredCatalog
      .map((service, originalIndex) => {
        const clinicService = service.offer
        const clinicLocationId = CLINIC_LOCATION_BY_NEIGHBORHOOD[clinicService?.clinic.neighborhood]
        const clinicLocation = MOCK_SEARCH_LOCATIONS.find((location) => location.id === clinicLocationId)
        return {
          service,
          originalIndex,
          rating: clinicService?.clinic.rating || 0,
          distance: clinicLocation ? getHaversineDistanceKm(searchLocation, clinicLocation) : Number.POSITIVE_INFINITY,
        }
      })
      .sort((a, b) => {
        if (Number.isFinite(a.distance) !== Number.isFinite(b.distance)) {
          return Number.isFinite(a.distance) ? -1 : 1
        }
        const distanceDifference = a.distance - b.distance
        if (Number.isFinite(distanceDifference) && Math.abs(distanceDifference) > 0.001) return distanceDifference
        if (Math.abs(distanceDifference) <= 0.001) return b.rating - a.rating || a.originalIndex - b.originalIndex
        return a.originalIndex - b.originalIndex
      })
      .map(({ service }) => service)
  }, [filteredCatalog, searchLocation])

  const displayedCatalog = useMemo(
    () => orderedCatalog.slice(0, visibleCount),
    [orderedCatalog, visibleCount]
  )

  const categoryOptions = useMemo(
    () => [
      { id: 'all', label: 'Todos', count: STANDARD_PROCEDURES_CATALOG.length },
      ...SERVICE_CATEGORIES.map((category) => ({
        id: category.id,
        label: category.label,
        icon: getCategoryIcon(category.id),
        count: STANDARD_PROCEDURES_CATALOG.filter((item) => item.category === category.id).length,
      })),
    ],
    []
  )

  const insuranceOptions = useMemo(
    () => [
      { id: 'all', label: 'Todos os Planos', count: STANDARD_PROCEDURES_CATALOG.length },
      ...INSURANCES.map((insurance) => ({
        id: insurance.id,
        label: insurance.name,
        count: catalog.filter(({ offer }) => offer?.insuranceIds.includes(insurance.id)).length,
      })),
    ],
    [catalog]
  )

  const periodOptions = useMemo(() => [
    { id: 'all', label: 'Todos os períodos', count: STANDARD_PROCEDURES_CATALOG.length },
    ...APPOINTMENT_PERIODS.map((period) => ({
      ...period,
      count: catalog.filter(({ offer }) =>
        offer && getAvailableClinicSlots(offer.clinic.id, new Date(), period.id).length > 0
      ).length,
    })),
  ], [catalog])

  return (
    <section id="catalogo-paciente" className="scroll-mt-24 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
      <div>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">Encontre o exame ou serviço que procura</h2>
        <p className="mt-2 text-sm text-slate-600 md:text-base">Filtre por categoria, convênio e valor de referência.</p>
      </div>

      <LocationSearchInput key={locationReset} value={searchLocation} onChange={(location) => { setSearchLocation(location); setVisibleCount(9) }} />

      <CatalogFilters
        priceDisabled={!prices.length}
        searchTerm={searchTerm}
        onSearchChange={resetVisibleCount(setSearchTerm)}
        categoryOptions={categoryOptions}
        selectedCategory={selectedCategory}
        onCategoryChange={resetVisibleCount(setSelectedCategory)}
        insuranceOptions={insuranceOptions}
        selectedInsurance={selectedInsurance}
        onInsuranceChange={resetVisibleCount(setSelectedInsurance)}
        periodOptions={periodOptions}
        selectedPeriod={selectedPeriod}
        onPeriodChange={resetVisibleCount(setSelectedPeriod)}
        baseMinPrice={baseMinPrice}
        baseMaxPrice={baseMaxPrice}
        minPrice={minPrice}
        maxPrice={maxPrice}
        onMinPriceChange={resetVisibleCount(setMinPrice)}
        onMaxPriceChange={resetVisibleCount(setMaxPrice)}
        hasActiveFilters
        onResetFilters={handleResetFilters}
        displayedCount={displayedCatalog.length}
        totalFilteredCount={filteredCatalog.length}
      />

      {displayedCatalog.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
          <p className="text-sm font-semibold text-slate-700">Nenhum exame encontrado.</p>
          <p className="mt-1 text-xs text-slate-500">Ajuste os filtros ou restaure a busca para ver outras opções.</p>
          <button type="button" onClick={handleResetFilters} className="mt-4 rounded-lg bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">Restaurar filtros</button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayedCatalog.map((service) => {
            const clinicService = service.offer
            const clinicInsuranceIds = clinicService?.insuranceIds || []
            const insurances = getInsuranceNames(clinicInsuranceIds.filter((insuranceId) => insuranceId !== 'ins-particular'))
            const selectedOfferedInsuranceId =
              selectedInsurance !== 'all' &&
              selectedInsurance !== 'ins-particular' &&
              clinicInsuranceIds.includes(selectedInsurance)
                ? selectedInsurance
                : ''
            const initialPaymentType = !selectedOfferedInsuranceId && clinicInsuranceIds.includes('ins-particular')
              ? 'PARTICULAR'
              : 'CONVENIO'
            const cartItem = clinicService
              ? {
                  examId: service.id,
                  examName: service.name,
                  category: CART_CATEGORY_BY_CATALOG_CATEGORY[service.category] || 'OUTROS',
                  clinicId: clinicService.clinic.id,
                  clinicName: clinicService.clinic.name,
                  clinicAddress: clinicService.clinic.address,
                  clinicNeighborhood: clinicService.clinic.neighborhood,
                  clinicRating: clinicService.clinic.rating,
                  serviceId: clinicService.id,
                  privatePrice: clinicService.privatePrice,
                  tussCode: clinicService.tussCode || service.tussCode || '',
                  descriptionPrep: clinicService.descriptionPrep,
                  insuranceIds: clinicInsuranceIds,
                  paymentType: initialPaymentType,
                  selectedInsuranceId: selectedOfferedInsuranceId,
                  selectedDate: '',
                  selectedTimeSlot: '',
                  selectedPeriod: selectedPeriod === 'all' ? '' : selectedPeriod,
                }
              : null
            return (
              <article key={service.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:shadow-md">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${getCategoryBadgeClass(service.category)}`}>
                      {getCategoryIcon(service.category)}<span>{SERVICE_CATEGORIES.find(({ id }) => id === service.category)?.label}</span>
                    </span>
                    {service.tussCode && <span className="rounded bg-slate-100 px-1.5 py-1 font-mono text-[10px] text-slate-600">TUSS: {service.tussCode}</span>}
                  </div>
                  <h3 className="text-base font-semibold leading-snug text-slate-900">{service.name}</h3>
                  {clinicService && (
                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="text-slate-500">Valor particular</span>
                      <span className="font-semibold text-emerald-700">{formatCurrencyBRL(clinicService.privatePrice)}</span>
                    </div>
                  )}
                  {clinicService?.durationMinutes && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Clock3 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" /> Duração média: {clinicService?.durationMinutes} min
                    </div>
                  )}
                  {clinicService?.descriptionPrep && (
                    <div className="rounded-lg border border-amber-200/70 bg-amber-50/70 p-2 text-[11px] text-amber-900">
                      <p className="font-medium text-amber-800">Preparo / orientações</p>
                      <p className="mt-0.5 line-clamp-3">{clinicService?.descriptionPrep}</p>
                    </div>
                  )}
                  {insurances.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Convênios aceitos</p>
                      <div className="flex flex-wrap gap-1">
                        {insurances.slice(0, 3).map((insurance) => <span key={insurance} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">{insurance}</span>)}
                        {insurances.length > 3 && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">+{insurances.length - 3}</span>}
                      </div>
                    </div>
                  )}
                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={!cartItem}
                      onClick={() => onAddToCart(cartItem)}
                      className="w-full rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      {cartItem ? 'Solicitar agendamento' : 'Sem clínica disponível'}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {visibleCount < orderedCatalog.length && (
        <div className="flex justify-center pt-3">
          <button type="button" onClick={() => setVisibleCount((count) => count + 6)} className="inline-flex items-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-6 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white">
            Carregar mais <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  )
}
