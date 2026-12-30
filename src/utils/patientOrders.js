import { receptionAction } from '../services/appointmentStateMachine'

export function attendedPerson(item) {
  return item.beneficiaryType === 'THIRD_PARTY'
    ? item.beneficiaryName || 'Beneficiário não identificado'
    : item.patientName
}

export function groupPatientOrders(appointments, orderFees) {
  const orders = new Map()
  const fees = new Map(orderFees.map(fee => [`${fee.orderId}:${fee.clinicId}`, fee]))
  for (const item of appointments) {
    const { orderId, clinicId, clinicName, createdAt } = item
    if (!orders.has(orderId)) orders.set(orderId, { orderId, createdAt, clinics: new Map() })
    const { clinics } = orders.get(orderId)
    const key = `${orderId}:${clinicId}`
    if (!clinics.has(clinicId)) {
      clinics.set(clinicId, { key, orderId, clinicId, clinicName, fee: fees.get(key), items: [], candidates: [] })
    }
    const group = clinics.get(clinicId)
    group.items.push(item)
    if (item.checkInToken && receptionAction(item)) {
      group.token = item.checkInToken
      group.candidates.push(item)
    }
  }
  return Array.from(orders.values(), order => ({ ...order, clinics: [...order.clinics.values()] }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}
