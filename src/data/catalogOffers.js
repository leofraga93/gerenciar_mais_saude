import { getAvailableClinicSlots } from './clinicAvailability'
import { MOCK_SERVICES_CATALOG } from './catalogData'
import { STANDARD_PROCEDURES_CATALOG } from './standardCatalog'
import { INSURANCES } from './insurances'

export const CART_CATEGORY_BY_CATALOG_CATEGORY = {
  laboratorio: 'LAB',
  imagem: 'IMG',
  cardiologia: 'CARDIO',
  consultas: 'CONSULT',
  outros: 'OUTROS',
}

export function normalizeOfferInsuranceIds(ids) {
  if (!Array.isArray(ids)) return []
  const normalized = new Set(ids.filter((id) => typeof id === 'string')
    .map((id) => id.startsWith('ins-') ? id : `ins-${id}`))
  return INSURANCES.filter(({ id }) => normalized.has(id)).map(({ id }) => id)
}

// O TUSS pode ser compartilhado por várias especialidades.
export function resolveOffer(examId) {
  const exam = STANDARD_PROCEDURES_CATALOG.find(({ id }) => id === examId)
  if (!exam) return null
  const matches = MOCK_SERVICES_CATALOG.filter(
    (service) => service.name === exam.name && service.category === exam.category
  )
  if (matches.length !== 1) return null
  const [service] = matches
  return { ...service, insuranceIds: normalizeOfferInsuranceIds(service.insurances) }
}

export function getCartOfferError(item, offer = resolveOffer(item?.examId)) {
  if (
    !offer || item.examName !== offer.name ||
    item.category !== CART_CATEGORY_BY_CATALOG_CATEGORY[offer.category] ||
    item.serviceId !== offer.id || item.clinicId !== offer.clinic.id ||
    item.clinicName !== offer.clinic.name
  ) {
    return 'Esta oferta não está mais disponível. Remova o item e escolha o exame novamente.'
  }

  const ids = normalizeOfferInsuranceIds(item.insuranceIds)
  if (
    item.privatePrice !== offer.privatePrice || item.descriptionPrep !== offer.descriptionPrep ||
    ids.length !== offer.insuranceIds.length || ids.some((id, index) => id !== offer.insuranceIds[index])
  ) {
    return 'Os dados da oferta mudaram. Remova o item e escolha o exame novamente.'
  }
  return ''
}

export function assertCartOffer(item) {
  const offer = resolveOffer(item?.examId)
  const error = getCartOfferError(item, offer)
  if (error) throw new Error(error)
  return offer
}

export function getSelectionErrors(item, days = getAvailableClinicSlots(item.clinicId, new Date(), item.selectedPeriod)) {
  const errors = {}
  const day = days.find(({ date }) => date === item.selectedDate)
  if (!day) errors.date = 'Selecione uma data disponível.'
  if (!day?.timeSlots.includes(item.selectedTimeSlot)) errors.time = 'Selecione um horário disponível.'

  const ids = normalizeOfferInsuranceIds(item.insuranceIds)
  const validPayment = item.paymentType === 'PARTICULAR'
    ? ids.includes('ins-particular')
    : item.paymentType === 'CONVENIO' && item.selectedInsuranceId !== 'ins-particular' && ids.includes(item.selectedInsuranceId)
  if (!validPayment) errors.payment = 'Escolha uma forma de pagamento aceita para este exame.'
  return errors
}

export function getCartPrivateTotal(items) {
  return items.reduce((sum, item) => item.paymentType === 'PARTICULAR' ? sum + item.privatePrice : sum, 0)
}

export function hasCartItemErrors(item) {
  return Boolean(getCartOfferError(item) || Object.keys(getSelectionErrors(item)).length)
}

export function validateCartItem(item) {
  const offer = assertCartOffer(item)
  const [error] = Object.values(getSelectionErrors(item))
  if (error) throw new Error(error)
  return offer
}
