import { createDemoOrders } from '../data/orderFixtures'
import { ORDER_FEE_STATUS, PLATFORM_FEE_BRL } from '../constants/billingConstants'
import { APPOINTMENT_STATUS } from './appointmentStateMachine'

const ORDERS = 'gerenciar_saude_orders_v2'
const ATTEMPTS = 'gerenciar_saude_token_attempts_v2'
const LOAD_ERROR = 'Não foi possível carregar os dados da demonstração.'

export function sameGroup(a, b) {
  return a.orderId === b.orderId && a.clinicId === b.clinicId
}

function validate(state) {
  if (state?.version !== 2 || !Array.isArray(state.appointments) ||
      !Array.isArray(state.orderFees) || !Array.isArray(state.clinicTokens)) throw new Error(LOAD_ERROR)
  const groups = new Map()
  const ids = new Set()
  const group = row => JSON.stringify([row.orderId, row.clinicId])
  for (const item of state.appointments) {
    if (!item?.id || !item.orderId || !item.clinicId || !item.patientId || ids.has(item.id) ||
        !Object.values(APPOINTMENT_STATUS).includes(item.status) || 'checkInToken' in item) throw new Error(LOAD_ERROR)
    ids.add(item.id)
    const key = group(item)
    if (groups.has(key) && groups.get(key) !== item.patientId) throw new Error(LOAD_ERROR)
    groups.set(key, item.patientId)
  }
  const fees = new Set()
  for (const fee of state.orderFees) {
    const key = group(fee)
    if (!groups.has(key) || groups.get(key) !== fee.patientId || fees.has(key) ||
        fee.feeAmount !== PLATFORM_FEE_BRL || !Object.values(ORDER_FEE_STATUS).includes(fee.status)) throw new Error(LOAD_ERROR)
    fees.add(key)
  }
  if (fees.size !== groups.size) throw new Error(LOAD_ERROR)
  const codes = new Set()
  const issued = new Set()
  for (const entry of state.clinicTokens) {
    const key = group(entry)
    if (!groups.has(key) || issued.has(key) || codes.has(entry.checkInToken) ||
        !/^[2-9A-HJ-NP-Z]{6}$/.test(entry.checkInToken) || !entry.tokenIssuedAt) throw new Error(LOAD_ERROR)
    issued.add(key)
    codes.add(entry.checkInToken)
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('Não foi possível salvar. Tente novamente.')
  }
}

function read(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? undefined : JSON.parse(raw)
  } catch {
    throw new Error(LOAD_ERROR)
  }
}

export function saveOrders(state) {
  validate(state)
  write(ORDERS, state)
}

export function readOrders() {
  const state = read(ORDERS)
  if (state === undefined) {
    const initial = createDemoOrders()
    saveOrders(initial)
    return initial
  }
  try {
    validate(state)
  } catch {
    throw new Error(LOAD_ERROR)
  }
  return state
}

function attemptsByClinic() {
  const data = read(ATTEMPTS)
  if (data === undefined) {
    write(ATTEMPTS, {})
    return {}
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.values(data).some(entry => !Number.isInteger(entry?.failures) || entry.failures < 0 ||
        (entry.lockedUntil !== null && !Number.isFinite(Date.parse(entry.lockedUntil))))) throw new Error(LOAD_ERROR)
  return data
}

export function readAttempts(clinicId) {
  const entry = attemptsByClinic()[clinicId]
  if (!entry || (entry.lockedUntil && Date.parse(entry.lockedUntil) <= Date.now())) {
    return { failures: 0, locked: false }
  }
  return { failures: entry.failures, locked: Boolean(entry.lockedUntil), lockedUntil: entry.lockedUntil }
}

export function writeAttempts(clinicId, failures) {
  const lockedUntil = failures >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : null
  write(ATTEMPTS, { ...attemptsByClinic(), [clinicId]: { failures, lockedUntil } })
}
