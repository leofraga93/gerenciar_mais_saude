import { ADMIN_SESSION_STORAGE_KEY } from '../constants/adminAccess'
import { ORDER_FEE_STATUS } from '../constants/billingConstants'
import { readOrders, saveOrders, sameGroup } from './orderStore'
import { getRegisteredPatient, requirePatientId } from './patientService'
import { shouldPromptPatientAttendance } from './appointmentStateMachine'

function requireAdmin() {
  if (sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) !== 'true') {
    throw Object.assign(new Error('Acesso restrito à administração.'), { code: 'FORBIDDEN_ROLE' })
  }
}

export function getOrderFeesSync() {
  requireAdmin()
  return readOrders().orderFees
}

export function getOrderFeesForPatientSync(patientId) {
  requirePatientId(patientId)
  return readOrders().orderFees.filter(fee => fee.patientId === patientId)
}

export function getPendingOrderFeesSync(patientId) {
  return getOrderFeesForPatientSync(patientId).filter(fee => fee.status === ORDER_FEE_STATUS.PENDENTE_PAGAMENTO)
}

export async function getOrderFeesForPatient(patientId) {
  return getOrderFeesForPatientSync(patientId)
}

function updateFee(state, fee, changes) {
  if (!fee) throw new Error('Taxa da clínica não encontrada.')
  if (changes.status === ORDER_FEE_STATUS.PAGA && fee.status === ORDER_FEE_STATUS.PAGA) return fee
  if (fee.status !== ORDER_FEE_STATUS.PENDENTE_PAGAMENTO) {
    throw new Error('Esta taxa não está disponível para alteração neste momento.')
  }
  Object.assign(fee, changes, { updatedAt: new Date().toISOString() })
  saveOrders(state)
  return fee
}

export async function payOrderFeeWithBalance({ orderId, clinicId }) {
  const patient = await getRegisteredPatient()
  if (!patient?.id || sessionStorage.getItem('gms_patient_authenticated') !== 'true') {
    throw new Error('Acesse sua conta de paciente para pagar a taxa.')
  }
  const state = readOrders()
  const group = { orderId, clinicId }
  const target = state.orderFees.find(item => sameGroup(item, group))
  if (!target || target.patientId !== patient.id) throw new Error('Taxa da clínica não encontrada.')
  const fee = updateFee(state, target, {
    status: ORDER_FEE_STATUS.PAGA,
    paymentMethod: 'PIX',
    pixTxId: `PIX-GMS-${orderId}-${clinicId}`,
    paidAt: new Date().toISOString(),
  })
  const remaining = state.orderFees.filter(item =>
    item.patientId === patient.id && item.status === ORDER_FEE_STATUS.PENDENTE_PAGAMENTO).length
  const attendancePending = state.appointments.some(item =>
    item.patientId === patient.id && shouldPromptPatientAttendance(item))
  return { fee, remaining, attendancePending }
}

export async function payOrderFee(group) {
  return (await payOrderFeeWithBalance(group)).fee
}

export async function waiveOrderFee(group, reason) {
  requireAdmin()
  const waivedReason = typeof reason === 'string' ? reason.trim() : ''
  if (!waivedReason || waivedReason.length < 5 || waivedReason.length > 300) {
    throw Object.assign(new Error('Informe um motivo de 5 a 300 caracteres.'), { code: 'VALIDATION_ERROR' })
  }
  const state = readOrders()
  const fee = state.orderFees.find(item => sameGroup(item, group))
  return updateFee(state, fee, { status: ORDER_FEE_STATUS.ISENTA, waivedReason })
}
