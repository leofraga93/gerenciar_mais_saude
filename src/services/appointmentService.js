import { maskCpf } from '../utils/patientSignupValidation'
import { requirePatientId } from './patientService'
import { newOrderFee } from '../data/orderFixtures'
import { getRegisteredClinic, requireClinicId } from './clinicService'
import { readOrders, saveOrders, sameGroup, readAttempts, writeAttempts } from './orderStore'
import { validateCartItem } from '../data/catalogOffers'
import { INSURANCES } from '../data/insurances'
import {
  ORDER_FEE_STATUS,
  CHECK_IN_METHOD,
  PATIENT_ATTENDANCE,
  generateCheckInToken,
} from '../constants/billingConstants'
import {
  APPOINTMENT_STATUS,
  canTransition,
  receptionAction,
  shouldPromptPatientAttendance,
} from './appointmentStateMachine'

const wait = () => new Promise(resolve => setTimeout(resolve, 250))

// Revalidar a sessão após a espera do mock antes de acessar o snapshot.
async function clinicOrders(expectedId = requireClinicId()) {
  await wait()
  if (requireClinicId() !== expectedId) throw new Error('A sessão da clínica mudou. Entre novamente.')
  return { state: readOrders(), clinicId: expectedId }
}

function findAppointment(state, id, clinicId) {
  const item = state.appointments.find(row => row.id === id && row.clinicId === clinicId)
  if (!item) throw new Error('Agendamento não encontrado.')
  return item
}

function createId(prefix) {
  return `${prefix}-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`
}

function createReadableOrderId(existing = []) {
  const year = new Date().getFullYear()
  const baseNumber = 1 + existing.reduce((max, item) =>
    item.orderId.startsWith(`ORD-${year}-`) ? Math.max(max, Number(item.orderId.slice(-6))) : max, 106)
  return `ORD-${year}-${String(baseNumber).padStart(6, '0')}`
}

function normalizeAppointmentRecord(item) {
  if (!item || typeof item !== 'object') return item
  const normalizedStatus = item.status === 'PAGO' ? APPOINTMENT_STATUS.REALIZADO : item.status
  const normalizedDate = item.selectedDate || item.date
  const normalizedTime = item.selectedTimeSlot || item.time
  const paymentType =
    item.paymentType ||
    (item.insurance && item.insurance !== 'Particular' ? 'CONVENIO' : 'PARTICULAR')

  return {
    ...item,
    id: item.id || item.appointmentId,
    appointmentId: item.appointmentId || item.id,
    status: normalizedStatus,
    date: normalizedDate,
    selectedDate: normalizedDate,
    time: normalizedTime,
    selectedTimeSlot: normalizedTime,
    examName: item.examName || item.serviceName,
    serviceName: item.serviceName || item.examName,
    descriptionPrep: item.descriptionPrep || item.prepInstructions || '',
    prepInstructions: item.prepInstructions || item.descriptionPrep || '',
    paymentType,
    checkedInAt:
      normalizedStatus === APPOINTMENT_STATUS.REALIZADO && !item.checkedInAt
        ? item.updatedAt || item.createdAt || new Date().toISOString()
        : item.checkedInAt || null,
  }
}

export function getTokenCheckInAttemptState() {
  return readAttempts(requireClinicId())
}

function beneficiarySnapshot(item) {
  if (item.beneficiaryType == null || item.beneficiaryType === 'SELF') {
    return { beneficiaryType: 'SELF' }
  }
  if (item.beneficiaryType !== 'THIRD_PARTY' || item.beneficiaryAuthorized !== true ||
      !/^\s*\S+\s+\S+/.test(item.beneficiaryName ?? '') || !item.beneficiaryBirthDate ||
      (item.beneficiaryCpf != null && !/^\d{11}$/.test(item.beneficiaryCpf))) {
    throw new Error('Confira os dados e a autorização do beneficiário.')
  }
  return {
    beneficiaryType: 'THIRD_PARTY',
    beneficiaryName: item.beneficiaryName.trim(),
    beneficiaryBirthDate: item.beneficiaryBirthDate,
    beneficiaryRelationship: item.beneficiaryRelationship ?? null,
    beneficiaryCpfMasked: item.beneficiaryCpf ? maskCpf(item.beneficiaryCpf) : null,
  }
}

export async function createAppointmentOrder({ items, patient }) {
  await wait()
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Adicione ao menos um exame ao carrinho.')
  }
  if (!patient?.id || !patient?.fullName) {
    throw new Error('Acesse sua conta de paciente para solicitar os agendamentos.')
  }

  const offers = items.map(validateCartItem)
  const state = readOrders()
  const pendingFees = state.orderFees.filter(fee =>
    fee.patientId === patient.id && fee.status === ORDER_FEE_STATUS.PENDENTE_PAGAMENTO)
  if (pendingFees.length > 0) {
    const groups = pendingFees.map(fee => `${fee.orderId} — ${fee.clinicName}`)
    const error = new Error(
      `${groups.length === 1 ? 'Taxa pendente' : 'Taxas pendentes'}: ${groups.join(' · ')}. Quite no seu portal. Sua lista foi mantida.`,
    )
    error.code = 'FEE_PAYMENT_PENDING'
    error.pendingOrderIds = [...new Set(pendingFees.map(fee => fee.orderId))]
    error.pendingGroups = pendingFees.map(({ orderId, clinicId }) => ({ orderId, clinicId }))
    throw error
  }

  const stored = state.appointments
  const pendingAttendanceItems = stored.filter(
    (appointment) =>
      appointment.patientId === patient.id && shouldPromptPatientAttendance(appointment),
  )
  if (pendingAttendanceItems.length > 0) {
    const error = new Error(
      'Confirme no seu portal se compareceu ao agendamento anterior já encerrado antes de concluir um novo pedido.',
    )
    error.code = 'ATTENDANCE_PENDING'
    throw error
  }

  const now = new Date().toISOString()
  const orderId = createReadableOrderId(stored)
  const appointments = items.map((item, index) => {
    const offer = offers[index]
    const insurance = INSURANCES.find((entry) => entry.id === item.selectedInsuranceId)
    const appointmentId = createId('apt')
    const price = item.paymentType === 'PARTICULAR' ? offer.privatePrice : 0
    return {
      id: appointmentId,
      appointmentId,
      orderId,
      patientId: patient.id,
      patientName: patient.fullName,
      ...beneficiarySnapshot(item),
      patientPhone: patient.phone || '(71) 99999-0000',
      clinicId: item.clinicId,
      clinicName: item.clinicName,
      examId: item.examId,
      examName: item.examName,
      serviceName: item.examName,
      serviceCategory: offer.category,
      selectedDate: item.selectedDate,
      date: item.selectedDate,
      selectedTimeSlot: item.selectedTimeSlot,
      time: item.selectedTimeSlot,
      selectedPeriod: item.selectedPeriod || '',
      paymentType: item.paymentType,
      insuranceId: item.paymentType === 'CONVENIO' ? item.selectedInsuranceId : '',
      insurance: item.paymentType === 'CONVENIO' ? insurance?.name || 'Convênio' : 'Particular',
      price,
      paymentMethod:
        item.paymentType === 'CONVENIO'
          ? `Guia Convênio ${insurance?.name || ''}`.trim()
          : 'Pagamento direto na clínica (Particular)',
      descriptionPrep: offer.descriptionPrep,
      prepInstructions: offer.descriptionPrep,
      checkedInAt: null,
      checkInMethod: null,
      patientAttendance: null,
      attendanceDispute: false,
      createdAt: now,
      status: APPOINTMENT_STATUS.SOLICITADO,
    }
  })
  const groups = new Map(appointments.map(item => [item.clinicId, item]))
  const orderFees = Array.from(groups.values(), newOrderFee)
  state.appointments.unshift(...appointments)
  state.orderFees.unshift(...orderFees)
  saveOrders(state)
  return { orderId, appointments, createdAt: now, orderFees, clinicTokens: [] }
}

export async function getAppointmentsForPatient(patientId) {
  await wait()
  requirePatientId(patientId)
  const { appointments, clinicTokens } = readOrders()
  return appointments.filter(item => item.patientId === patientId).map(item => ({
    ...normalizeAppointmentRecord(item),
    checkInToken: clinicTokens.find(entry => sameGroup(entry, item))?.checkInToken ?? null,
  }))
}

export async function getAppointments(expectedId) {
  const { state, clinicId } = await clinicOrders(expectedId)
  return state.appointments.filter(item => item.clinicId === clinicId).map(normalizeAppointmentRecord)
}

export async function saveAppointment(payload) {
  const { state, clinicId } = await clinicOrders()
  if (payload.id) {
    const item = findAppointment(state, payload.id, clinicId)
    for (const key of ['patientName', 'patientPhone', 'notes', 'date', 'time', 'serviceName', 'price']) {
      if (payload[key] !== undefined) item[key] = payload[key]
    }
    Object.assign(item, { selectedDate: item.date, selectedTimeSlot: item.time, examName: item.serviceName,
      updatedAt: new Date().toISOString() })
    saveOrders(state)
    return item
  }
  const appointmentId = `apt-${Date.now()}`
  const targetDate = payload.date || new Date().toISOString().split('T')[0]
  const targetTime = payload.time || '10:00'
  const saved = normalizeAppointmentRecord({
    id: appointmentId,
    appointmentId,
    orderId: createReadableOrderId(state.appointments),
    clinicId,
    clinicName: getRegisteredClinic().tradeName,
    patientId: payload.patientId || 'pat-default',
    patientName: payload.patientName.trim(),
    patientPhone: payload.patientPhone || '(71) 99999-0000',
    patientCpf: payload.patientCpf || '***.***.***-**',
    serviceName: payload.serviceName.trim(),
    examName: payload.serviceName.trim(),
    serviceCategory: payload.serviceCategory || 'outros',
    date: targetDate,
    selectedDate: targetDate,
    time: targetTime,
    selectedTimeSlot: targetTime,
    status: APPOINTMENT_STATUS.SOLICITADO,
    paymentType: payload.insurance && payload.insurance !== 'Particular' ? 'CONVENIO' : 'PARTICULAR',
    insurance: payload.insurance || 'Particular',
    price: parseFloat(payload.price) || 100.0,
    paymentMethod: payload.paymentMethod || 'Pagamento direto na clínica',
    prepInstructions: payload.prepInstructions || 'Trazer documento com foto.',
    descriptionPrep: payload.prepInstructions || 'Trazer documento com foto.',
    notes: payload.notes || '',
    createdAt: new Date().toISOString(),
  })
  state.appointments.unshift(saved)
  state.orderFees.unshift(newOrderFee(saved))
  saveOrders(state)
  return saved
}

export async function updateAppointmentStatus(id, newStatus, reasonOrOptions = '') {
  const options = typeof reasonOrOptions === 'string' ? { reason: reasonOrOptions } : reasonOrOptions || {}
  const { state, clinicId } = await clinicOrders()
  const appointment = findAppointment(state, id, clinicId)
  const { checkedInAt, checkInMethod } = appointment
  if (!canTransition(appointment.status, newStatus, 'CLINIC', { checkedInAt, checkInMethod })) {
    if (appointment.status === APPOINTMENT_STATUS.CONFIRMADO_CLINICA &&
        newStatus === APPOINTMENT_STATUS.REALIZADO && !checkedInAt) {
      throw Object.assign(new Error('Registre primeiro a chegada pelo token ou busca manual.'), {
        code: 'CHECK_IN_REQUIRED',
      })
    }
    throw Object.assign(new Error('Esta alteração não é permitida para o status atual do agendamento.'), {
      code: 'INVALID_TRANSITION',
    })
  }

  const reason = typeof options.reason === 'string' ? options.reason.trim() : ''
  if (newStatus === APPOINTMENT_STATUS.CANCELADO && (!reason || reason.length > 300)) {
    throw Object.assign(new Error('Informe o motivo do cancelamento em até 300 caracteres.'), {
      code: 'VALIDATION_ERROR',
    })
  }

  const now = new Date().toISOString()
  const group = item => sameGroup(appointment, item)
  const fee = state.orderFees.find(group)
  if (newStatus === APPOINTMENT_STATUS.CONFIRMADO_CLINICA && !state.clinicTokens.some(group)) {
    state.clinicTokens.push({
      orderId: appointment.orderId, clinicId, clinicName: appointment.clinicName,
      tokenIssuedAt: now, checkInToken: generateCheckInToken(state.clinicTokens.map(t => t.checkInToken)),
    })
    if (fee.status === ORDER_FEE_STATUS.AGUARDANDO_CONFIRMACAO) {
      Object.assign(fee, { status: ORDER_FEE_STATUS.PENDENTE_PAGAMENTO, updatedAt: now })
    }
  }

  const attendanceDispute =
    (newStatus === APPOINTMENT_STATUS.NAO_COMPARECEU &&
      appointment.patientAttendance === PATIENT_ATTENDANCE.ATTENDED) ||
    (newStatus === APPOINTMENT_STATUS.REALIZADO &&
      appointment.patientAttendance === PATIENT_ATTENDANCE.NOT_ATTENDED) ||
    checkInMethod === CHECK_IN_METHOD.MANUAL_REVERSAL ||
    Boolean(appointment.attendanceDispute)

  const updatedItem = normalizeAppointmentRecord({
    ...appointment,
    status: newStatus,
    checkedInAt:
      newStatus === APPOINTMENT_STATUS.REALIZADO
        ? checkedInAt || now
        : appointment.checkedInAt,
    checkInMethod:
      newStatus === APPOINTMENT_STATUS.REALIZADO
        ? checkInMethod || CHECK_IN_METHOD.TOKEN
        : appointment.checkInMethod,
    attendanceDispute,
    cancelReason: newStatus === APPOINTMENT_STATUS.CANCELADO ? reason : appointment.cancelReason,
    updatedAt: now,
  })
  Object.assign(appointment, updatedItem)
  if (newStatus === APPOINTMENT_STATUS.CANCELADO && fee.status === ORDER_FEE_STATUS.AGUARDANDO_CONFIRMACAO &&
      state.appointments.filter(group).every(item => item.status === APPOINTMENT_STATUS.CANCELADO)) {
    Object.assign(fee, { status: ORDER_FEE_STATUS.ISENTA, updatedAt: now, waivedReason: 'Cancelado antes da confirmação' })
  }
  saveOrders(state)
  return appointment
}

function receptionError(code, message) {
  return Object.assign(new Error(message), { code })
}

const notFound = () => receptionError('TOKEN_NOT_FOUND', 'Token não encontrado.')
const alreadyUsed = () => receptionError('TOKEN_ALREADY_USED', 'Nenhum procedimento disponível para esta chegada.')
const incompatible = () => receptionError('INVALID_TRANSITION', 'A situação mudou. Consulte o token novamente.')

async function resolveReception(request) {
  const { state, clinicId } = await clinicOrders()
  const attempts = readAttempts(clinicId)
  const locked = () => receptionError('TOKEN_LOCKED', 'Validação bloqueada por 15 minutos.')
  if (attempts.locked) throw locked()
  const token = typeof request?.token === 'string' ? request.token.trim().toUpperCase() : ''
  if (!/^[2-9A-HJ-NP-Z]{6}$/.test(token) || 'clinicId' in request) {
    throw receptionError('VALIDATION_ERROR', 'Informe um código válido de 6 caracteres.')
  }
  const entry = state.clinicTokens.find(t => t.clinicId === clinicId && t.checkInToken === token)
  if (!entry) {
    writeAttempts(clinicId, attempts.failures + 1)
    if (attempts.failures + 1 >= 5) throw locked()
    throw notFound()
  }
  if (attempts.failures) writeAttempts(clinicId, 0)
  return { state, entry, clinicId }
}

export async function previewCheckIn(request) {
  const { state, entry } = await resolveReception(request)
  const items = []
  for (const item of state.appointments) {
    if (!sameGroup(item, entry)) continue
    const action = receptionAction(item)
    if (!action) continue
    const row = normalizeAppointmentRecord(item)
    const beneficiaryType = row.beneficiaryType ?? 'SELF'
    items.push({
      appointmentId: row.appointmentId, beneficiaryType,
      beneficiaryName: beneficiaryType === 'SELF' ? row.patientName : row.beneficiaryName,
      examName: row.examName, selectedDate: row.selectedDate, selectedTimeSlot: row.selectedTimeSlot,
      paymentType: row.paymentType, price: row.price, insuranceId: row.insuranceId || null,
      descriptionPrep: row.descriptionPrep, status: row.status, action,
    })
  }
  if (!items.length) throw alreadyUsed()
  return { orderId: entry.orderId, items }
}

export async function checkInByToken(request) {
  const { state, entry, clinicId } = await resolveReception(request)
  const { items } = request
  if (!Array.isArray(items) || !items.length ||
      items.some(i => typeof i?.appointmentId !== 'string' || !i.appointmentId.trim() ||
        !['CHECK_IN', 'REVERSE_NO_SHOW'].includes(i.action) ||
        Object.keys(i).some(key => !['appointmentId', 'action'].includes(key))) ||
      new Set(items.map(i => i.appointmentId)).size !== items.length) {
    throw receptionError('VALIDATION_ERROR', 'Selecione pelo menos um procedimento, sem repetições.')
  }

  // Resolver todo o lote no grupo antes de validar estados ou alterar qualquer item.
  const group = new Map(state.appointments.filter(i => sameGroup(i, entry)).map(i => [i.appointmentId || i.id, i]))
  const selected = items.map(i => group.get(i.appointmentId))
  if (selected.some(item => !item)) throw notFound()
  const now = new Date().toISOString()
  selected.forEach((item, index) => {
    const action = items[index].action
    if (item.status === APPOINTMENT_STATUS.REALIZADO ||
        (item.status === APPOINTMENT_STATUS.CONFIRMADO_CLINICA && item.checkedInAt)) throw alreadyUsed()
    if (receptionAction(item) !== action) throw incompatible()
    if (action === 'REVERSE_NO_SHOW' && !canTransition(item.status, APPOINTMENT_STATUS.REALIZADO,
      'CLINIC', { checkedInAt: now, checkInMethod: CHECK_IN_METHOD.MANUAL_REVERSAL })) throw incompatible()
  })
  if (requireClinicId() !== clinicId) throw notFound()
  for (const item of selected) {
    const reverse = item.status === APPOINTMENT_STATUS.NAO_COMPARECEU
    if (reverse) {
      item.status = APPOINTMENT_STATUS.REALIZADO
      item.attendanceDispute = true
    }
    item.checkedInAt ||= now
    item.checkInMethod = reverse ? CHECK_IN_METHOD.MANUAL_REVERSAL : CHECK_IN_METHOD.TOKEN
    item.updatedAt = now
  }
  saveOrders(state)
  return { orderId: entry.orderId, appointments: selected.map(normalizeAppointmentRecord) }
}

export async function manualCheckIn(appointmentId, reason) {
  const { state, clinicId } = await clinicOrders()
  const item = findAppointment(state, appointmentId, clinicId)
  if (typeof reason !== 'string' || reason.trim().length < 5 || reason.trim().length > 300) {
    throw receptionError('VALIDATION_ERROR', 'Informe um motivo de 5 a 300 caracteres.')
  }
  if (item.status !== APPOINTMENT_STATUS.CONFIRMADO_CLINICA || item.checkedInAt) {
    throw new Error('O check-in manual exige uma vaga confirmada sem chegada registrada.')
  }
  const now = new Date().toISOString()
  Object.assign(item, { checkedInAt: now, checkInMethod: CHECK_IN_METHOD.MANUAL,
    manualCheckInReason: reason.trim(), updatedAt: now })
  saveOrders(state)
  return item
}

export async function submitPatientAttendance(appointmentId, attendance) {
  await wait()
  const state = readOrders()
  const target = state.appointments.find(item => item.id === appointmentId)
  requirePatientId(target?.patientId)
  if (!target || !shouldPromptPatientAttendance(target) || !Object.values(PATIENT_ATTENDANCE).includes(attendance)) {
    throw new Error('Este agendamento não está elegível para declaração do paciente.')
  }
  const now = new Date().toISOString()
  Object.assign(target, { patientAttendance: attendance, patientAttendanceAt: now, updatedAt: now })
  saveOrders(state)
  return target
}

export async function deleteAppointment(id) {
  const { state, clinicId } = await clinicOrders()
  const target = findAppointment(state, id, clinicId)
  state.appointments = state.appointments.filter(item => item !== target)
  if (!state.appointments.some(item => sameGroup(item, target))) {
    state.orderFees = state.orderFees.filter(item => !sameGroup(item, target))
    state.clinicTokens = state.clinicTokens.filter(item => !sameGroup(item, target))
  }
  saveOrders(state)
  return true
}
