import { readClinicSession } from './clinicSession'
import { MOCK_SERVICES_CATALOG } from '../data/catalogData'
import { normalizeOfferInsuranceIds } from '../data/catalogOffers'
import { DEFAULT_CLINIC_SERVICES } from '../data/services'

const STORAGE_KEY = 'gerenciar_saude_clinic_services_v2'
const MOCK_DELAY_MS = 300

function catalogStorage() {
  const clinic = readClinicSession()
  if (!clinic?.demo) return { key: STORAGE_KEY, defaults: DEFAULT_CLINIC_SERVICES }
  const defaults = MOCK_SERVICES_CATALOG.filter(offer => offer.clinic.id === clinic.id)
    .map(offer => ({ ...offer, active: true, insuranceIds: normalizeOfferInsuranceIds(offer.insurances) }))
  return { key: `${STORAGE_KEY}:${clinic.id}`, defaults }
}

function loadFromStorage({ key, defaults }) {
  try {
    const raw = localStorage.getItem(key)
    const parsed = raw && JSON.parse(raw)
    if (Array.isArray(parsed) && (parsed.length > 0 || key !== STORAGE_KEY)) return parsed
    localStorage.setItem(key, JSON.stringify(defaults))
  } catch {
    return defaults
  }
  return defaults
}

function saveToStorage({ key }, services) {
  try {
    localStorage.setItem(key, JSON.stringify(services))
  } catch (err) {
    console.error('Erro ao salvar serviços no localStorage:', err)
  }
}

/**
 * Simula GET /clinics/services
 */
export function getClinicServices() {
  const storage = catalogStorage()
  return new Promise((resolve) => {
    setTimeout(() => {
      const services = loadFromStorage(storage)
      resolve([...services])
    }, MOCK_DELAY_MS)
  })
}

/**
 * Restaura / recarrega o pré-cadastro padrão de serviços da clínica.
 */
export function resetClinicServicesToDefault() {
  const storage = catalogStorage()
  return new Promise((resolve) => {
    setTimeout(() => {
      saveToStorage(storage, storage.defaults)
      resolve([...storage.defaults])
    }, MOCK_DELAY_MS)
  })
}


/**
 * Simula POST / PUT /clinics/services
 */
export function saveClinicService(payload) {
  const storage = catalogStorage()
  return new Promise((resolve) => {
    setTimeout(() => {
      const services = loadFromStorage(storage)
      let updatedList = []
      let savedRecord = null

      if (payload.id) {
        // Edição de um serviço existente
        updatedList = services.map((item) => {
          if (item.id === payload.id) {
            savedRecord = {
              ...item,
              name: payload.name.trim(),
              category: payload.category,
              tussCode: payload.tussCode ? payload.tussCode.trim() : '',
              privatePrice: parseFloat(payload.privatePrice),
              insuranceIds: payload.insuranceIds || [],
              descriptionPrep: payload.descriptionPrep.trim(),
              durationMinutes: parseInt(payload.durationMinutes, 10) || 15,
              active: payload.active !== undefined ? payload.active : true,
              imageUrl: payload.imageUrl?.trim() ?? '',
              insurancePricingNotes: payload.insurancePricingNotes?.trim() ?? '',
              commercialNotes: payload.commercialNotes?.trim() ?? '',
              updatedAt: new Date().toISOString(),
            }
            return savedRecord
          }
          return item
        })
      } else {
        // Criação de novo serviço
        savedRecord = {
          id: `cli-srv-${Date.now()}`,
          name: payload.name.trim(),
          category: payload.category,
          tussCode: payload.tussCode ? payload.tussCode.trim() : '',
          privatePrice: parseFloat(payload.privatePrice),
          insuranceIds: payload.insuranceIds || [],
          descriptionPrep: payload.descriptionPrep.trim(),
          durationMinutes: parseInt(payload.durationMinutes, 10) || 15,
          active: payload.active !== undefined ? payload.active : true,
          imageUrl: payload.imageUrl?.trim() ?? '',
          insurancePricingNotes: payload.insurancePricingNotes?.trim() ?? '',
          commercialNotes: payload.commercialNotes?.trim() ?? '',
          createdAt: new Date().toISOString(),
        }
        updatedList = [savedRecord, ...services]
      }

      saveToStorage(storage, updatedList)
      resolve(savedRecord)
    }, MOCK_DELAY_MS)
  })
}

/**
 * Simula PATCH /clinics/services/:id/status
 */
export function toggleClinicServiceStatus(id) {
  const storage = catalogStorage()
  return new Promise((resolve) => {
    setTimeout(() => {
      const services = loadFromStorage(storage)
      let updatedService = null
      const updatedList = services.map((item) => {
        if (item.id === id) {
          updatedService = { ...item, active: !item.active }
          return updatedService
        }
        return item
      })

      saveToStorage(storage, updatedList)
      resolve(updatedService)
    }, MOCK_DELAY_MS)
  })
}

/**
 * Simula DELETE /clinics/services/:id
 */
export function deleteClinicService(id) {
  const storage = catalogStorage()
  return new Promise((resolve) => {
    setTimeout(() => {
      const services = loadFromStorage(storage)
      const updatedList = services.filter((item) => item.id !== id)
      saveToStorage(storage, updatedList)
      resolve(true)
    }, MOCK_DELAY_MS)
  })
}
