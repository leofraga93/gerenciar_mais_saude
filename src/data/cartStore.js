import { assertCartOffer, normalizeOfferInsuranceIds, validateCartItem } from './catalogOffers'

export const EXAM_CART_STORAGE_KEY = 'gms_exam_cart'

const SAVE_ERROR = 'Não foi possível salvar. Tente novamente.'

function createCartItemId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cart-item-${crypto.randomUUID()}`
  }

  return `cart-item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function readCartItems() {
  const raw = window.sessionStorage.getItem(EXAM_CART_STORAGE_KEY)
  if (raw === null) return []
  const items = JSON.parse(raw)
  if (!Array.isArray(items)) throw new Error(SAVE_ERROR)
  return items.map((item) => ({
    ...item,
    insuranceIds: normalizeOfferInsuranceIds(item.insuranceIds),
  }))
}

export function getCartItems() {
  try {
    return readCartItems()
  } catch {
    return []
  }
}

// Uma falha de leitura na mutação nunca deve sobrescrever a lista com uma lista vazia.
function readForMutation() {
  try {
    return readCartItems()
  } catch {
    throw new Error(SAVE_ERROR)
  }
}

function saveCartItems(items) {
  try {
    window.sessionStorage.setItem(EXAM_CART_STORAGE_KEY, JSON.stringify(items))
    return items
  } catch {
    throw new Error(SAVE_ERROR)
  }
}

export function addCartItem(item) {
  validateCartItem(item)

  const cartItem = {
    ...item,
    cartItemId: item.cartItemId || createCartItemId(),
    selectedDate: item.selectedDate || '',
    selectedTimeSlot: item.selectedTimeSlot || '',
    selectedPeriod: item.selectedPeriod || '',
    paymentType: item.paymentType || 'PARTICULAR',
    selectedInsuranceId: item.selectedInsuranceId || '',
  }

  return saveCartItems([...readForMutation(), cartItem])
}

export function updateCartItem(cartItemId, updates) {
  const items = readForMutation()
  const index = items.findIndex((item) => item.cartItemId === cartItemId)
  if (index < 0) throw new Error('Este exame não está mais na lista.')
  assertCartOffer(items[index])
  const updated = { ...items[index], ...updates, cartItemId }
  validateCartItem(updated)
  items[index] = updated
  return saveCartItems(items)
}

export function removeCartItem(cartItemId) {
  return saveCartItems(readForMutation().filter((item) => item.cartItemId !== cartItemId))
}

export function clearCartItems() {
  return saveCartItems([])
}
