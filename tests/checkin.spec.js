import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    const { loginClinic } = await import('/src/services/clinicService.js')
    const { createDemoOrders, newOrderFee } = await import('/src/data/orderFixtures.js')
    const { saveOrders } = await import('/src/services/orderStore.js')
    loginClinic('cli-3@example.test')
    const base = createDemoOrders().appointments.find(a => a.clinicId === 'cli-3')
    const appointments = ['Exame Alfa', 'Exame Beta', 'Exame Gama', 'Exame Delta', 'Exame Externo'].map((examName, i) => ({
      ...base, id: 'item-' + i, appointmentId: 'item-' + i, orderId: 'ORD-2026-999123',
      clinicId: i === 4 ? 'cli-4' : 'cli-3', clinicName: i === 4 ? 'Externa' : 'Local',
      patientName: 'Ana Teste', beneficiaryType: i === 1 ? 'THIRD_PARTY' : 'SELF',
      beneficiaryName: i === 1 ? 'Bia Teste' : null, examName, serviceName: examName,
      selectedDate: i === 2 ? '2099-11-22' : '2026-01-11', selectedTimeSlot: '09:30',
      descriptionPrep: 'Trazer documento', paymentType: i === 1 ? 'CONVENIO' : 'PARTICULAR',
      insuranceId: i === 1 ? 'ins-unimed' : '', price: i === 1 ? 0 : 88,
      checkedInAt: null, checkInMethod: null, attendanceDispute: false,
      status: i === 3 ? 'NAO_COMPARECEU' : 'CONFIRMADO_CLINICA',
    }))
    const groups = [appointments[0], appointments[4]]
    saveOrders({ version: 2, appointments,
      orderFees: groups.map(a => ({ ...newOrderFee(a), status: 'PENDENTE_PAGAMENTO' })),
      clinicTokens: groups.map(({ clinicId, orderId }, i) => ({
        clinicId, orderId, checkInToken: i ? 'BCDE34' : 'ABCD23', tokenIssuedAt: new Date().toISOString(),
      })),
    })
  })
})

const state = page => page.evaluate(() => JSON.parse(localStorage.gerenciar_saude_orders_v2))

for (const width of [360, 1280]) {
  test('D02-C · prévia cancelável e chegada seletiva em ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    const before = await state(page)
    await page.goto('/dashboard/agenda')
    const panel = page.getByRole('region', { name: 'Check-in presencial por token' })
    const input = panel.getByLabel('Código do pedido')
    const lookup = async () => {
      await input.fill('ABCD23')
      await panel.getByRole('button', { name: /Validar token|Consultar token/ }).click()
    }
    await lookup()
    const boxes = panel.getByRole('checkbox')
    await expect(boxes).toHaveCount(4)
    expect(await state(page)).toEqual(before)
    await expect(panel.locator('input:checked')).toHaveCount(0)
    for (const text of ['Ana Teste', 'Bia Teste', '22/11/2099', 'Unimed', 'Trazer documento', '09:30']) {
      await expect(panel).toContainText(text)
    }
    await expect(panel).not.toContainText('ABCD23')
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    const confirm = panel.getByRole('button', { name: 'Confirmar seleção' })
    await expect(confirm).toBeDisabled()
    await panel.getByRole('checkbox', { name: /Exame Alfa/ }).check()
    await panel.getByRole('button', { name: 'Cancelar' }).click()
    await expect(input).toHaveValue('')
    expect(await state(page)).toEqual(before)
    await lookup()
    await expect(panel.locator('input:checked')).toHaveCount(0)
    await panel.getByRole('checkbox', { name: /Exame Alfa/ }).check()
    await confirm.click()
    await expect(input).toBeVisible()
    const after = await state(page)
    expect(after.appointments[0]).toMatchObject({ status: 'CONFIRMADO_CLINICA', checkInMethod: 'TOKEN' })
    expect(after.appointments.slice(1)).toEqual(before.appointments.slice(1))
    await lookup()
    await expect(boxes).toHaveCount(3)
    await panel.getByRole('checkbox', { name: /Exame Delta/ }).check()
    await expect(confirm).toBeDisabled()
    await panel.getByRole('checkbox', { name: /Confirmo a reversão/ }).check()
    await confirm.click()
    await expect(input).toBeVisible()
    const end = await state(page)
    expect(end.appointments[3]).toMatchObject({ status: 'REALIZADO', checkInMethod: 'MANUAL_REVERSAL', attendanceDispute: true })
    expect(end.appointments[0]).toEqual(after.appointments[0])
    expect(end.orderFees).toEqual(before.orderFees)
    expect(end.clinicTokens).toEqual(before.clinicTokens)
  })
}

test('D02-C · lote inválido, conflito e confirmação concorrente', async ({ page }) => {
  const outcome = await page.evaluate(async () => {
    const api = await import('/src/services/appointmentService.js')
    const token = 'ABCD23'
    const item = (i, action = 'CHECK_IN') => ({ appointmentId: 'item-' + i, action })
    const submit = items => api.checkInByToken({ token, items })
    const reject = async items => {
      const before = localStorage.gerenciar_saude_orders_v2
      try { await submit(items) } catch (e) {
        return before === localStorage.gerenciar_saude_orders_v2 ? e.code : 'partial'
      }
      return 'accepted'
    }
    const result = [await reject([]), await reject([item(0), item(0, 'REVERSE_NO_SHOW')]),
      await reject([item(0), item(4)]), await reject([item(1), item(3)])]
    await api.previewCheckIn({ token })
    await api.updateAppointmentStatus('item-1', 'NAO_COMPARECEU')
    result.push(await reject([item(0), item(1)]))
    const both = await Promise.allSettled([submit([item(0)]), submit([item(0)])])
    result.push(both.filter(r => r.status === 'fulfilled').length, both.find(r => r.reason)?.reason.code)
    await api.updateAppointmentStatus('item-0', 'REALIZADO')
    const done = await submit([item(1, 'REVERSE_NO_SHOW'), item(2), item(3, 'REVERSE_NO_SHOW')])
    result.push(done.appointments.length, JSON.stringify(done).includes(token))
    try { await api.previewCheckIn({ token }) } catch (e) { result.push(e.code) }
    return result
  })
  expect(outcome).toEqual(['VALIDATION_ERROR', 'VALIDATION_ERROR', 'TOKEN_NOT_FOUND', 'INVALID_TRANSITION',
    'INVALID_TRANSITION', 1, 'TOKEN_ALREADY_USED', 3, false, 'TOKEN_ALREADY_USED'])
})

test('D02-C · chegada manual exige justificativa e não reverte ausência', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const api = await import('/src/services/appointmentService.js')
    const manual = (id, reason) => api.manualCheckIn(id, reason).then(a => a.checkInMethod, () => 'rejeitado')
    return [await manual('item-3', 'Ausente'), await manual('item-4', 'Outra clínica'),
      await manual('item-0', 'abc'), await manual('item-1', 'x'.repeat(301)),
      await manual('item-0', 'Documento conferido'), await manual('item-0', 'Repetição')]
  })
  expect(result).toEqual(['rejeitado', 'rejeitado', 'rejeitado', 'rejeitado', 'MANUAL', 'rejeitado'])
})

test('D02-C · tentativas compartilhadas, bloqueio por clínica e expiração', async ({ page }) => {
  const outcome = await page.evaluate(async () => {
    const api = await import('/src/services/appointmentService.js')
    const { loginClinic } = await import('/src/services/clinicService.js')
    const code = promise => promise.then(() => 'ok', e => e.code)
    const preview = token => code(api.previewCheckIn({ token }))
    const confirm = token => code(api.checkInByToken({ token, items: [] }))
    const valid = 'ABCD23'
    const other = 'BCDE34'
    const now = Date.now
    const start = now()
    Date.now = () => start
    try {
      const log = [await preview(other), await confirm('ZZZZZZ'), await confirm(valid),
        api.getTokenCheckInAttemptState().failures]
      for (let i = 0; i < 5; i++) log.push(await (i % 2 ? confirm(other) : preview('ZZZZZZ')))
      log.push(await preview(valid), await confirm(valid))
      loginClinic('cli-4@example.test')
      log.push(await preview(other))
      loginClinic('cli-3@example.test')
      Date.now = () => start + 899999
      log.push(await preview(valid))
      Date.now = () => start + 900000
      log.push(await preview(valid))
      return log
    } finally { Date.now = now }
  })
  const missing = 'TOKEN_NOT_FOUND'
  const locked = 'TOKEN_LOCKED'
  expect(outcome).toEqual([missing, missing, 'VALIDATION_ERROR', 0, missing, missing, missing, missing,
    locked, locked, locked, 'ok', locked, 'ok'])
})

test('D02-C · saída durante a confirmação e falha de gravação não alteram o lote', async ({ page }) => {
  const before = await state(page)
  const result = await page.evaluate(async () => {
    const api = await import('/src/services/appointmentService.js')
    const { loginClinic, clearRegisteredClinic } = await import('/src/services/clinicService.js')
    const token = 'ABCD23'
    const { items } = await api.previewCheckIn({ token })
    const confirm = () => api.checkInByToken({ token, items: items.map(({ appointmentId, action }) => ({ appointmentId, action })) })
      .then(() => 'ok', e => e.message)
    const pending = confirm()
    clearRegisteredClinic()
    const denied = await pending
    loginClinic('cli-3@example.test')
    const write = Storage.prototype.setItem
    try {
      Storage.prototype.setItem = () => { throw new Error('QuotaExceededError') }
      return [denied !== 'ok', await confirm()]
    } finally { Storage.prototype.setItem = write }
  })
  expect(result).toEqual([true, 'Não foi possível salvar. Tente novamente.'])
  expect(await state(page)).toEqual(before)
})

test('D02-C · recepção manual registra justificativa e conclusão separada', async ({ page }) => {
  await page.goto('/dashboard/agenda')
  await page.getByRole('button', { name: 'Registrar chegada (Manual)' }).first().click()
  const reason = page.getByLabel('Motivo da chegada manual')
  await reason.fill('abc')
  const submit = page.getByRole('button', { name: 'Confirmar chegada manual' })
  await submit.click()
  await expect(reason).toBeFocused()
  await reason.fill('Documento conferido no balcão')
  await submit.click()
  const finish = page.getByRole('button', { name: 'Marcar realizado' })
  await expect(finish).toHaveCount(1)
  const arrived = (await state(page)).appointments.find(a => a.checkedInAt)
  expect(arrived).toMatchObject({ status: 'CONFIRMADO_CLINICA', checkInMethod: 'MANUAL',
    manualCheckInReason: 'Documento conferido no balcão' })
  await finish.click()
  await expect(finish).toHaveCount(0)
  expect((await state(page)).appointments.find(a => a.id === arrived.id)).toMatchObject({
    status: 'REALIZADO', checkedInAt: arrived.checkedInAt,
  })
})
