import { getInsuranceNames } from './insurances'
import { DEFAULT_APPOINTMENTS } from './appointments'
import { MOCK_SERVICES_CATALOG } from './catalogData'
import { STANDARD_PROCEDURES_CATALOG } from './standardCatalog'
import { ORDER_FEE_STATUS, PLATFORM_FEE_BRL } from '../constants/billingConstants'
import { APPOINTMENT_STATUS } from '../services/appointmentStateMachine'

// Cenários estáticos da demonstração. Não há leitura ou reconciliação de histórico do navegador.
const serviceByAppointment = {
  'apt-001': 'srv-1', 'apt-002': 'srv-2', 'apt-003': 'srv-9', 'apt-004': 'srv-3',
  'apt-005': 'srv-4', 'apt-006': 'srv-7', 'apt-007': 'srv-4', 'apt-008': 'srv-6',
  'apt-009': 'srv-8', 'apt-010': 'srv-3',
}

export function newOrderFee({ orderId, patientId, clinicId, clinicName, createdAt }) {
  return {
    orderId, patientId, clinicId, clinicName, createdAt, updatedAt: createdAt,
    feeAmount: PLATFORM_FEE_BRL, status: ORDER_FEE_STATUS.AGUARDANDO_CONFIRMACAO,
    paymentMethod: null, paidAt: null, waivedReason: null,
  }
}

export function createDemoOrders() {
  const snapshot = { version: 2, appointments: [], orderFees: [], clinicTokens: [] }
  for (const { checkInToken, ...item } of DEFAULT_APPOINTMENTS) {
    const offer = MOCK_SERVICES_CATALOG.find(s => s.id === serviceByAppointment[item.id])
    const exam = STANDARD_PROCEDURES_CATALOG.find(e => e.name === offer.name && e.category === offer.category)
    const { id: clinicId, name: clinicName } = offer.clinic
    const { orderId, createdAt, status } = item
    const plan = item.paymentType === 'CONVENIO'
      ? (offer.insurances.includes(item.insuranceId.slice(4)) ? item.insuranceId : 'ins-' + offer.insurances[0])
      : ''
    const insurance = getInsuranceNames([plan])[0] || 'Particular'
    const appointment = {
      ...item, clinicId, clinicName, examId: exam.id, serviceId: offer.id,
      examName: offer.name, serviceName: offer.name, serviceCategory: offer.category,
      descriptionPrep: offer.descriptionPrep, prepInstructions: offer.descriptionPrep,
      insuranceId: plan, insurance, paymentMethod: plan ? 'Guia Convênio ' + insurance : 'Pagamento direto na clínica',
      price: item.paymentType === 'PARTICULAR' ? offer.privatePrice : 0,
    }
    const fee = newOrderFee(appointment)
    if (checkInToken) {
      snapshot.clinicTokens.push({ orderId, clinicId, clinicName, checkInToken, tokenIssuedAt: createdAt })
      if (status === APPOINTMENT_STATUS.CONFIRMADO_CLINICA) {
        fee.status = ORDER_FEE_STATUS.PENDENTE_PAGAMENTO
      } else {
        fee.status = ORDER_FEE_STATUS.PAGA
        fee.paymentMethod = 'PIX'
        fee.paidAt = createdAt
      }
    } else if (status === APPOINTMENT_STATUS.CANCELADO) {
      fee.status = ORDER_FEE_STATUS.ISENTA
      fee.waivedReason = 'Cancelado antes da confirmação'
    }
    snapshot.appointments.push(appointment)
    snapshot.orderFees.push(fee)
  }
  return snapshot
}
