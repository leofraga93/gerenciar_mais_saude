import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    const { createDemoOrders, newOrderFee } = await import('/src/data/orderFixtures.js')
    const { loginClinic } = await import('/src/services/clinicService.js')
    const { saveOrders } = await import('/src/services/orderStore.js')
    const api = await import('/src/services/appointmentService.js')
    const { appointments } = createDemoOrders()
    const orderId = 'ORD-2026-999987'
    sessionStorage.gms_patient_authenticated = 'true'
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'teste', fullName: 'Paciente Teste' })
    const rows = ['cli-3', 'cli-3', 'cli-4'].map((clinicId, i) => ({
      ...appointments.find(a => a.clinicId === clinicId),
      id: 'item-' + i, appointmentId: 'item-' + i, orderId, patientId: 'teste',
      patientName: 'Paciente Teste', clinicId, checkedInAt: null, checkInMethod: null,
      status: 'SOLICITADO',
    }))
    saveOrders({ version: 2, appointments: rows, orderFees: [rows[0], rows[2]].map(newOrderFee), clinicTokens: [] })
    loginClinic('cli-4@example.test')
    await api.updateAppointmentStatus('item-2', 'CONFIRMADO_CLINICA')
    loginClinic('cli-3@example.test')
  })
})

for (const mode of ['antes', 'pendente', 'paga', 'isenta']) {
  test('REG-004 · cancelamento parcial e total · ' + mode, async ({ page }) => {
    const result = await page.evaluate(async mode => {
      const { updateAppointmentStatus: move } = await import('/src/services/appointmentService.js')
      const { payOrderFee, waiveOrderFee } = await import('/src/services/orderFeeService.js')
      const { readOrders } = await import('/src/services/orderStore.js')
      const { ADMIN_SESSION_STORAGE_KEY } = await import('/src/constants/adminAccess.js')
      const group = id => Object.fromEntries(['appointments', 'orderFees', 'clinicTokens'].map(k =>
        [k, readOrders()[k].filter(row => row.clinicId === id)]))
      const b = JSON.stringify(group('cli-4'))
      const a = () => group('cli-3')
      if (mode !== 'antes') await move('item-0', 'CONFIRMADO_CLINICA')
      const fee = a().orderFees[0]
      if (mode === 'paga') await payOrderFee(fee)
      if (mode === 'isenta') {
        sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, 'true')
        await waiveOrderFee(fee, '  Ajuste autorizado  ')
      }
      const before = a()
      if (mode === 'isenta') {
        try {
          await waiveOrderFee(fee, 'Repetição indevida')
          throw new Error('Aceitou isenção em duplicidade')
        } catch (error) {
          if (!error.message.includes('não está disponível')) throw error
        }
      }
      if (mode !== 'antes') await move('item-1', 'CONFIRMADO_CLINICA')
      await move('item-0', 'CANCELADO', 'Sem disponibilidade')
      const partial = a()
      await move('item-1', 'CANCELADO', 'Sem disponibilidade')
      const end = a()
      return {
        partial: partial.orderFees[0].status, end: end.orderFees[0].status,
        same: JSON.stringify(before.orderFees) === JSON.stringify(end.orderFees),
        stable: JSON.stringify(before.clinicTokens) === JSON.stringify(end.clinicTokens),
        reason: end.orderFees[0].waivedReason,
        isolated: b === JSON.stringify(group('cli-4')),
        cancelled: end.appointments.every(i => i.status === 'CANCELADO' && i.cancelReason === 'Sem disponibilidade'),
      }
    }, mode)
    const status = { antes: 'AGUARDANDO_CONFIRMACAO', pendente: 'PENDENTE_PAGAMENTO', paga: 'PAGA', isenta: 'ISENTA' }[mode]
    expect(result).toMatchObject({ partial: status, end: mode === 'antes' ? 'ISENTA' : status,
      same: mode !== 'antes', stable: true, isolated: true, cancelled: true })
    if (mode === 'isenta') expect(result.reason).toBe('Ajuste autorizado')
    if (mode === 'antes') expect(result.reason).toBeTruthy()
  })
}

test('REG-004 · isenção exige admin, pendência e motivo de 5 a 300 caracteres', async ({ page }) => {
  const checks = await page.evaluate(async () => {
    const { waiveOrderFee, payOrderFee } = await import('/src/services/orderFeeService.js')
    const { readOrders } = await import('/src/services/orderStore.js')
    const { ADMIN_SESSION_STORAGE_KEY } = await import('/src/constants/adminAccess.js')
    const [a, b] = readOrders().orderFees
    const reject = async (fee, reason) => {
      const before = JSON.stringify(readOrders())
      try { await waiveOrderFee(fee, reason) } catch {
        return before === JSON.stringify(readOrders())
      }
      return false
    }
    const denied = await reject(b, 'Sem permissão')
    sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, 'true')
    const waiting = await reject(a, 'Não confirmada')
    const invalid = await Promise.all(['    ', ' 1234 ', 'a'.repeat(301), 12345].map(r => reject(b, r)))
    if (!denied) return { denied }
    await payOrderFee(b)
    return { denied, waiting, invalid, paid: await reject(b, 'Após pagamento') }
  })
  expect(checks).toEqual({ denied: true, waiting: true, invalid: [true, true, true, true], paid: true })
})

test('REG-004 · transições inválidas não gravam dados', async ({ page }) => {
  const results = await page.evaluate(async () => {
    const { updateAppointmentStatus: move } = await import('/src/services/appointmentService.js')
    const { readOrders, saveOrders } = await import('/src/services/orderStore.js')
    const reject = async (status, reason) => {
      const before = readOrders()
      try { await move('item-0', status, reason) } catch (e) {
        return JSON.stringify(before) === JSON.stringify(readOrders()) ? e.code : 'alterado'
      }
      saveOrders(before)
      return 'aceito'
    }
    const invalid = [await reject('CANCELADO', '  '), await reject('CANCELADO', 'a'.repeat(301))]
    await move('item-0', 'CONFIRMADO_CLINICA')
    invalid.push(await reject('CONFIRMADO_CLINICA'), await reject('REALIZADO'))
    await move('item-0', 'CANCELADO', 'a'.repeat(300))
    invalid.push(await reject('CONFIRMADO_CLINICA'), await reject('REALIZADO'))
    return invalid
  })
  expect(results).toEqual(['VALIDATION_ERROR', 'VALIDATION_ERROR', 'INVALID_TRANSITION',
    'CHECK_IN_REQUIRED', 'INVALID_TRANSITION', 'INVALID_TRANSITION'])
})

for (const width of [360, 1280]) {
  test('REG-004 · agenda pede motivo antes da recusa · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/dashboard/agenda')
    await page.getByRole('button', { name: 'Recusar', exact: true }).first().click()
    const input = page.getByLabel(/Motivo do cancelamento/)
    await expect(input).toBeVisible()
    const confirm = page.getByRole('button', { name: 'Confirmar cancelamento' })
    await confirm.click()
    await expect(input).toBeFocused()
    await input.fill('  Equipamento indisponível  ')
    await confirm.click()
    await expect(input).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Recusar', exact: true })).toHaveCount(1)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Recusar', exact: true })).toHaveCount(1)
    expect(await page.evaluate(() => JSON.parse(localStorage.gerenciar_saude_orders_v2)
      .appointments.some(a => a.cancelReason === 'Equipamento indisponível'))).toBe(true)
  })
}

test('REG-004 · desistir e depois cancelar na agenda preserva a taxa confirmada', async ({ page }) => {
  await page.goto('/dashboard/agenda')
  await page.getByRole('button', { name: 'Confirmar vaga' }).first().click()
  const cancel = page.getByRole('button', { name: 'Cancelar agendamento' })
  await cancel.click()
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  await cancel.click()
  await page.getByLabel(/Motivo do cancelamento/).fill('Clínica indisponível')
  await page.getByRole('button', { name: 'Confirmar cancelamento' }).click()
  await expect(page.getByLabel(/Motivo do cancelamento/)).toHaveCount(0)
  expect(await page.evaluate(() => {
    const state = JSON.parse(localStorage.gerenciar_saude_orders_v2)
    return state.orderFees.every(f => f.status === 'PENDENTE_PAGAMENTO') &&
      state.appointments.filter(i => i.status === 'CANCELADO').length === 1
  })).toBe(true)
})
