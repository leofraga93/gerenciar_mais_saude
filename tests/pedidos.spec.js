import { test, expect } from '@playwright/test'

for (const first of ['cli-3', 'cli-4']) {
  test(`REG-004 · A1+A2+B1, primeira confirmação em ${first}`, async ({ page }) => {
    // Quarta à tarde, com apenas uma vaga restante na clínica 3 no dia da consulta.
    await page.clock.setFixedTime(new Date('2026-12-23T15:30:00-03:00'))
    await page.goto('/')
    const states = await page.evaluate(async firstClinic => {
      const api = await import('/src/services/appointmentService.js')
      const { loginClinic } = await import('/src/services/clinicService.js')
      const fees = await import('/src/services/orderFeeService.js')
      const { STANDARD_PROCEDURES_CATALOG } = await import('/src/data/standardCatalog.js')
      const { resolveOffer, CART_CATEGORY_BY_CATALOG_CATEGORY } = await import('/src/data/catalogOffers.js')
      const { getAvailableClinicSlots } = await import('/src/data/clinicAvailability.js')
      const items = STANDARD_PROCEDURES_CATALOG.flatMap(({ id }) => {
        const offer = resolveOffer(id)
        if (!['srv-3', 'srv-7', 'srv-5'].includes(offer?.id)) return []
        const day = getAvailableClinicSlots(offer.clinic.id).find(d => d.timeSlots.length >= 2)
        return [{
          examId: id, examName: offer.name, serviceId: offer.id,
          category: CART_CATEGORY_BY_CATALOG_CATEGORY[offer.category],
          clinicId: offer.clinic.id, clinicName: offer.clinic.name,
          privatePrice: offer.privatePrice, descriptionPrep: offer.descriptionPrep,
          insuranceIds: offer.insuranceIds, paymentType: 'PARTICULAR',
          selectedDate: day.date, selectedTimeSlot: day.timeSlots[offer.id === 'srv-7' ? 1 : 0],
        }]
      })
      const patient = { id: 'teste-reg004', fullName: 'Teste isolado' }
      sessionStorage.gms_patient_authenticated = 'true'
      sessionStorage.gms_patient_session = JSON.stringify(patient)
      const [third, self] = items.filter(i => i.clinicId === 'cli-3')
      Object.assign(third, {
        beneficiaryType: 'THIRD_PARTY', beneficiaryName: 'Pessoa Teste',
        beneficiaryBirthDate: '1990-01-01', beneficiaryAuthorized: true,
        paymentType: 'CONVENIO', selectedInsuranceId: 'ins-unimed',
      })
      const other = await api.createAppointmentOrder({ items: [self], patient })
      const { appointments, orderId } = await api.createAppointmentOrder({ items, patient })
      async function snapshot() {
        const rows = (await api.getAppointmentsForPatient(patient.id)).filter(x => x.orderId === orderId)
        const charges = (await fees.getOrderFeesForPatient(patient.id)).filter(x => x.orderId === orderId)
        return {
          fees: charges.length,
          pending: charges.filter(x => x.status === 'PENDENTE_PAGAMENTO').length,
          codes: new Set(rows.map(x => x.checkInToken).filter(Boolean)).size,
          clinics: [...new Set(rows.filter(x => x.checkInToken).map(x => x.clinicId))].sort(),
        }
      }
      const results = [await snapshot()]
      const initial = JSON.parse(localStorage.gerenciar_saude_orders_v2)
      const waiting = initial.orderFees.filter(f => f.orderId === orderId)
      const issued = new Map()
      const sequence = [...appointments.filter(x => x.clinicId === firstClinic),
        ...appointments.filter(x => x.clinicId !== firstClinic)]
      for (const item of sequence) {
        loginClinic(item.clinicId + '@example.test')
        await api.updateAppointmentStatus(item.id, 'CONFIRMADO_CLINICA')
        const state = JSON.parse(localStorage.gerenciar_saude_orders_v2)
        const entry = state.clinicTokens.find(t => t.orderId === orderId && t.clinicId === item.clinicId)
        if (issued.has(item.clinicId) && issued.get(item.clinicId) !== JSON.stringify(entry)) {
          throw new Error('A segunda confirmação substituiu a credencial do grupo.')
        }
        issued.set(item.clinicId, JSON.stringify(entry))
        results.push(await snapshot())
      }
      loginClinic('cli-3@example.test')
      await api.updateAppointmentStatus(other.appointments[0].id, 'CONFIRMADO_CLINICA')
      const stored = JSON.parse(localStorage.gerenciar_saude_orders_v2)
      const codes = stored.clinicTokens.filter(t => [orderId, other.orderId].includes(t.orderId))
      sessionStorage.expectedGroups = JSON.stringify(codes)
      const beneficiary = appointments.find(x => x.paymentType === 'CONVENIO')
      return { results, initialOk: waiting.length === 2 &&
        waiting.every(f => f.status === 'AGUARDANDO_CONFIRMACAO' && f.feeAmount === 5) &&
        appointments.every(a => a.status === 'SOLICITADO') &&
        !initial.clinicTokens.some(t => t.orderId === orderId), distinct: new Set(codes.map(t => t.checkInToken)).size,
        name: beneficiary.beneficiaryName, type: beneficiary.beneficiaryType,
        holder: other.appointments[0].beneficiaryType, orders: [orderId, other.orderId] }
    }, first)
    await page.reload()
    expect(await page.evaluate(async ids => {
      const { readOrders } = await import('/src/services/orderStore.js')
      const state = readOrders()
      const codes = state.clinicTokens.filter(t => ids.includes(t.orderId))
      const fees = state.orderFees.filter(t => ids.includes(t.orderId))
      return JSON.stringify(codes) === sessionStorage.expectedGroups && fees.length === 3 &&
        fees.every(f => f.feeAmount === 5 && f.status === 'PENDENTE_PAGAMENTO')
    }, states.orders)).toBe(true)
    expect(states).toMatchObject({ initialOk: true, distinct: 3, name: 'Pessoa Teste', type: 'THIRD_PARTY', holder: 'SELF' })
    const solo = { fees: 2, pending: 1, codes: 1, clinics: [first] }
    const both = { fees: 2, pending: 2, codes: 2, clinics: ['cli-3', 'cli-4'] }
    expect(states.results).toEqual([
      { fees: 2, pending: 0, codes: 0, clinics: [] },
      solo, first === 'cli-3' ? solo : both, both,
    ])
  })
}

async function login(page, email) {
  await page.goto('/?nicho=clinica')
  await page.getByRole('button', { name: 'Acessar Portal' }).first().click()
  const modal = page.getByRole('dialog')
  await modal.locator('#auth-email').fill(email)
  await modal.locator('#auth-password').fill('Teste-local')
  await modal.getByRole('button', { name: 'Entrar', exact: true }).click()
}

test('D01-A · trocar contas pela interface e recarregar sem misturar agendas', async ({ page }) => {
  test.setTimeout(65000)
  await page.goto('/dashboard/agenda')
  await expect(page.getByRole('alert')).toContainText('clínica vinculada')
  await login(page, 'inexistente@example.test')
  await expect(page.getByRole('dialog')).toContainText('clínica vinculada')
  for (const [number, exam] of [
    [1, 'Ultrassonografia Abdominal Total'], [2, 'Hemograma Completo'],
    [3, 'Eletrocardiograma (ECG)'], [4, 'Exame Preventivo (Papanicolau)'],
    [5, 'Consulta em Ortopedia e Traumatologia'],
  ]) {
    await login(page, `CLI-${number}@example.test`)
    await expect(page).toHaveURL('/dashboard')
    if (page.viewportSize().width < 1024) {
      await page.getByRole('button', { name: 'Abrir menu de navegação' }).click()
    }
    await page.getByRole('link', { name: 'Agenda', exact: true }).first().click()
    await expect(page.getByRole('heading', { name: 'Agenda', exact: true, level: 1 })).toBeVisible()
    await expect(page.getByText(exam, { exact: true })).toHaveCount(number === 3 ? 2 : 1)
    const expectedOrders = await page.evaluate(id =>
      JSON.parse(localStorage.gerenciar_saude_orders_v2).appointments
        .filter(item => item.clinicId === id).map(item => 'Pedido ' + item.orderId).sort(), 'cli-' + number)
    await expect.poll(async () => (await page.getByText(/^Pedido ORD-/).allTextContents()).sort()).toEqual(expectedOrders)
    await expect(page.getByText(number === 1 ? 'Hemograma Completo' : 'Ultrassonografia Abdominal Total', { exact: true })).toHaveCount(0)
    await expect(page.getByText('GM8K4P')).toHaveCount(0)
    if (number === 2) {
      await page.reload()
      await expect(page.getByText(exam, { exact: true })).toBeVisible()
    }
    await page.getByRole('button', { name: 'Sair', exact: true }).click()
    await expect(page).toHaveURL(/\/(\?nicho=clinica)?$/)
    expect(await page.evaluate(() => sessionStorage.getItem('gms:clinic:registered'))).toBeNull()
  }
})

test('D01-A · serviço rejeita outro grupo, sessão alterada e clínica não aprovada', async ({ page }) => {
  await page.goto('/')
  const checks = await page.evaluate(async () => {
    const api = await import('/src/services/appointmentService.js')
    const clinics = await import('/src/services/clinicService.js')
    const rejected = promise => promise.then(() => false, () => true)
    clinics.loginClinic('cli-1@example.test')
    const [own] = await api.getAppointments()
    const before = localStorage.gerenciar_saude_orders_v2
    const pending = api.updateAppointmentStatus(own.id, 'CONFIRMADO_CLINICA')
    clinics.loginClinic('cli-2@example.test')
    const results = await Promise.all([
      pending, api.updateAppointmentStatus(own.id, 'CANCELADO'),
      api.manualCheckIn(own.id), api.deleteAppointment(own.id),
      api.saveAppointment({ id: own.id, notes: 'outra clínica' }),
      api.previewCheckIn({ token: 'HY3B7N' }),
    ].map(rejected))
    results.push(before === localStorage.gerenciar_saude_orders_v2)
    results.push(api.getTokenCheckInAttemptState().failures === 1)
    clinics.loginClinic('cli-1@example.test')
    results.push(api.getTokenCheckInAttemptState().failures === 0)
    const clinic = await clinics.registerClinic({
      email: 'novaclinica@example.test', legalName: 'Local', tradeName: 'Local', managerName: 'Teste',
    })
    results.push(await rejected(api.getAppointments()))
    clinics.updateClinicApprovalStatus(clinic.id, 'APROVADO')
    clinics.clearRegisteredClinic()
    results.push(clinics.loginClinic(clinic.email).id === clinic.id)
    results.push((await api.getAppointments()).length === 0)
    return results
  })
  expect(checks).not.toContain(false)
})

test('D03-A · v1 intacta, snapshot persistente e nenhuma gravação parcial', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const keys = ['appointments', 'order_fees', 'token_attempts'].map(k => 'gerenciar_saude_' + k + '_v1')
    keys.forEach(k => localStorage.setItem(k, 'legado:' + k))
    const { loginClinic } = await import('/src/services/clinicService.js')
    const api = await import('/src/services/appointmentService.js')
    loginClinic('cli-1@example.test')
    const [item] = await api.getAppointments()
    const key = 'gerenciar_saude_orders_v2'
    const before = localStorage.getItem(key)
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, value) {
      if (k === key) throw new Error('quota')
      return set.call(this, k, value)
    }
    const error = await api.updateAppointmentStatus(item.id, 'CONFIRMADO_CLINICA').catch(e => e.message)
    Storage.prototype.setItem = set
    const unchanged = before === localStorage.getItem(key)
    await api.updateAppointmentStatus(item.id, 'CONFIRMADO_CLINICA')
    await api.previewCheckIn({ token: 'ZZZZZZ' }).catch(() => {})
    return { error, unchanged, keys, id: item.id, saved: localStorage.getItem(key) }
  })
  expect(result.error).toContain('Não foi possível salvar')
  expect(result.unchanged).toBe(true)
  await page.goto('/dashboard/agenda')
  await page.reload()
  await expect(page.getByText('Ultrassonografia Abdominal Total', { exact: true })).toBeVisible()
  const raw = await page.evaluate(() => localStorage.gerenciar_saude_orders_v2)
  expect(raw).toBe(result.saved)
  const db = JSON.parse(raw)
  expect(db.version).toBe(2)
  expect(db.appointments.find(a => a.id === result.id).status).toBe('CONFIRMADO_CLINICA')
  expect(db.appointments.some(a => 'checkInToken' in a)).toBe(false)
  expect(db.orderFees.every(f => f.feeAmount === 5 && f.clinicId)).toBe(true)
  for (const key of result.keys) {
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe('legado:' + key)
  }
})

test('D03-A · não reinicializar dados corrompidos ou de outra versão', async ({ page }) => {
  await page.goto('/')
  const results = await page.evaluate(async () => {
    const { readOrders } = await import('/src/services/orderStore.js')
    return ['{', 'null', '{"version":3}', '{"version":2,"appointments":[]}'].map(raw => {
      localStorage.gerenciar_saude_orders_v2 = raw
      try {
        readOrders()
        return false
      } catch (error) {
        return error.message.includes('Não foi possível carregar') && localStorage.gerenciar_saude_orders_v2 === raw
      }
    })
  })
  expect(results).toEqual([true, true, true, true])
})

test('D01-A · duas abas compartilham a v2, com sessões e catálogos distintos', async ({ page, context }) => {
  const second = await context.newPage()
  await login(page, 'cli-1@example.test')
  await expect(page).toHaveURL('/dashboard')
  await login(second, 'cli-2@example.test')
  await expect(second).toHaveURL('/dashboard')
  const inspect = tab => tab.evaluate(async () => {
    const { getRegisteredClinic } = await import('/src/services/clinicService.js')
    const { getAppointments } = await import('/src/services/appointmentService.js')
    const { getClinicServices } = await import('/src/services/serviceCatalogService.js')
    const appointments = await getAppointments()
    const services = await getClinicServices()
    return {
      id: getRegisteredClinic().id,
      ids: [...new Set(appointments.map(item => item.clinicId))],
      codes: appointments.some(item => 'checkInToken' in item),
      services: services.map(item => item.id),
      raw: localStorage.gerenciar_saude_orders_v2,
    }
  })
  const a = await inspect(page)
  const b = await inspect(second)
  expect(a).toMatchObject({ id: 'cli-1', ids: ['cli-1'], codes: false, services: ['srv-1', 'srv-4'] })
  expect(b).toMatchObject({ id: 'cli-2', ids: ['cli-2'], codes: false, services: ['srv-2', 'srv-6'] })
  expect(a.raw).toBe(b.raw)
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  expect((await inspect(second)).id).toBe('cli-2')
})

for (const [width, count] of [[360, 3], [768, 2], [1280, 5]]) {
  test(`REG-006 · ${count} taxas em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.evaluate(async n => {
      const { createDemoOrders } = await import('/src/data/orderFixtures.js')
      const state = createDemoOrders()
      sessionStorage.gms_patient_authenticated = 'true'
      sessionStorage.gms_patient_session = JSON.stringify({ id: 'teste-taxas', fullName: 'Teste Taxas' })
      const fee = state.orderFees.find(f => f.status === 'PENDENTE_PAGAMENTO')
      const apt = state.appointments.find(a => a.orderId === fee.orderId)
      for (let i = 1; i <= n; i++) {
        const group = { orderId: 'ORD-2026-999999', clinicId: 'cli-' + i, patientId: 'teste-taxas',
          clinicName: 'Clínica de Especialidades Médicas e Diagnóstico ' + i }
        state.orderFees.push({ ...fee, ...group })
        state.appointments.push({ ...apt, ...group, id: 'teste-' + i, appointmentId: 'teste-' + i })
        state.clinicTokens.push({ ...group, checkInToken: 'ABCDE' + (i + 1), tokenIssuedAt: apt.createdAt })
      }
      localStorage.gerenciar_saude_orders_v2 = JSON.stringify(state)
    }, count)
    await page.goto('/paciente/inicio')
    const alert = page.getByRole('region', { name: 'Ações prioritárias do paciente' }).getByRole('alert').filter({ hasText: 'PIX' })
    const buttons = alert.getByRole('button')
    await expect(buttons).toHaveCount(count)
    await expect(alert.getByRole('heading')).toHaveText(new RegExp(count + ' taxas pendentes .*' + (count * 5) + ',00'))
    const text = await alert.locator('p').first().boundingBox()
    expect(text.width).toBeGreaterThan((await alert.boundingBox()).width * 0.6)
    let bottom = text.y + text.height
    for (const button of await buttons.all()) {
      const box = await button.boundingBox()
      expect(box.y).toBeGreaterThanOrEqual(bottom)
      bottom = box.y + box.height
    }
    await expect(alert.getByRole('listitem')).toHaveCount(count)
    expect(await alert.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  })
}

test('REG-004 · colisões repetidas preservam o alfabeto e a unicidade', async ({ page }) => {
  await page.goto('/')
  expect(await page.evaluate(async () => {
    const { generateCheckInToken } = await import('/src/constants/billingConstants.js')
    const random = Math.random
    const now = Date.now
    try {
      Math.random = () => 0
      Date.now = () => 0
      const used = ['222222', '0GM9K']
      const token = generateCheckInToken(used)
      return !used.includes(token) && /^[2-9A-HJ-NP-Z]{6}$/.test(token)
    } finally {
      Math.random = random
      Date.now = now
    }
  })).toBe(true)
})
