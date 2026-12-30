import { test, expect } from '@playwright/test'

const orderId = 'ORD-2026-999991'
const clinicA = 'Instituto de Cardiologia e Diagnóstico do Litoral Norte'
const clinicB = 'Policlínica da Família'

async function openPortal(page, width = page.viewportSize().width) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/')
  await page.evaluate(async ({ orderId, clinicA, clinicB }) => {
    const { createDemoOrders, newOrderFee } = await import('/src/data/orderFixtures.js')
    const { saveOrders } = await import('/src/services/orderStore.js')
    sessionStorage.gms_patient_authenticated = 'true'
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'titular', fullName: 'Ana Teste' })
    const base = createDemoOrders().appointments[0]
    const appointments = [
      ['cli-3', clinicA, 'Exame concluído', 'REALIZADO'],
      ['cli-3', clinicA, 'Exame na recepção', 'CONFIRMADO_CLINICA', true],
      ['cli-3', clinicA, 'Exame futuro', 'CONFIRMADO_CLINICA'],
      ['cli-4', clinicB, 'Exame ausente', 'NAO_COMPARECEU'],
      ['cli-1', 'Imagem', 'Exame solicitado', 'SOLICITADO'],
      ['cli-2', 'Hospital', 'Exame cancelado', 'CANCELADO'],
      ['cli-5', 'Ortopedia', 'Exame encerrado', 'REALIZADO'],
      ['cli-3', clinicA, 'Exame anterior', 'CONFIRMADO_CLINICA', true],
    ].map(([clinicId, clinicName, examName, status, past], i) => ({
      ...base, id: 'item-' + i, appointmentId: 'item-' + i, patientId: 'titular', patientName: 'Ana Teste',
      orderId: i === 7 ? 'ORD-2026-999992' : orderId, status, clinicId, clinicName, examName,
      selectedDate: past ? '2020-01-02' : '2099-12-24', selectedTimeSlot: '09:00',
      descriptionPrep: 'Trazer documento', patientAttendance: null,
      beneficiaryType: i === 2 || i === 7 ? 'THIRD_PARTY' : 'SELF',
      beneficiaryName: i === 2 || i === 7 ? 'Bia Teste' : null,
      checkedInAt: past || status === 'REALIZADO' ? '2020-01-02T12:00:00Z' : null,
    }))
    const groups = [appointments[0], ...appointments.slice(3)]
    const codes = ['ABCD23', 'BCDE34', null, 'CDEF45', 'DEFG56', 'EFGH67']
    saveOrders({ version: 2, appointments,
      orderFees: groups.map((a,i) => ({ ...newOrderFee(a), status: i === 2 ? 'AGUARDANDO_CONFIRMACAO' : i < 2 ? 'PENDENTE_PAGAMENTO' : 'PAGA' })),
      clinicTokens: groups.flatMap(({ orderId, clinicId }, i) => codes[i] ? [{
        orderId, clinicId, checkInToken: codes[i], tokenIssuedAt: '2020-01-02T12:00:00Z',
      }] : []),
    })
  }, { orderId, clinicA, clinicB })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text } } })
  })
  await page.goto('/paciente/inicio')
  const top = page.getByRole('region', { name: 'Ações prioritárias do paciente' })
  const history = page.getByRole('region', { name: 'Meus agendamentos' })
  await expect(history.getByText('Exame futuro', { exact: true })).toBeVisible()
  return { top, history }
}

for (const width of [360, 1280]) {
  test('REG-004 · tokens por clínica e cópia em ' + width, async ({ page }) => {
    const { top, history } = await openPortal(page, width)
    for (const section of [top, history]) {
      const buttons = section.getByTitle('Copiar token')
      await expect(buttons).toHaveCount(2)
      for (const [clinic, code] of [[clinicA, 'ABCD23'], [clinicB, 'BCDE34']]) {
        const button = buttons.filter({ hasText: code })
        await expect(button).toHaveAccessibleName(new RegExp(clinic))
        await button.click()
        expect(await page.evaluate(() => window.copied)).toBe(code)
      }
      await expect(section).not.toContainText(/CDEF45|DEFG56|EFGH67/)
    }
    await expect(top).toContainText('Exame futuro')
    await expect(top).toContainText('Bia Teste')
    await expect(top).toContainText(/ausência/i)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('REG-004 · um pedido, detalhes independentes e estados parciais', async ({ page }) => {
  const { history } = await openPortal(page)
  await expect(history.getByText('Pedido ' + orderId, { exact: true })).toHaveCount(1)
  await expect(history.getByRole('button', { name: /^Pagar taxa/ })).toHaveCount(2)
  await expect(history).toContainText('Chegada registrada')
  await expect(history).toContainText('Bia Teste')
  await expect(history).toContainText('Taxa aguardando confirmação')
  const toggles = history.getByRole('button', { name: 'Ver detalhes' })
  await toggles.first().click()
  await toggles.first().click()
  await expect(history.getByRole('button', { name: 'Ocultar detalhes' })).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('REG-004 · declarações independentes e titularidade', async ({ page }) => {
  const { top } = await openPortal(page)
  const buttons = top.getByRole('button', { name: /Confirmar comparecimento/ })
  await expect(buttons).toHaveCount(2)
  await top.getByRole('button', { name: /Confirmar comparecimento.*Exame anterior/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Bia Teste')
  await expect(dialog).toContainText('ORD-2026-999992')
  await dialog.getByRole('button', { name: 'Sim, compareceu' }).click()
  await expect(buttons).toHaveCount(1)
  await expect(buttons).toHaveAccessibleName(/Exame na recepção/)
  await page.reload()
  await expect(buttons).toHaveCount(1)
})

test('REG-004 · outra sessão não consulta o histórico nem declara presença', async ({ page }) => {
  await openPortal(page)
  const checks = await page.evaluate(async () => {
    const api = await import('/src/services/appointmentService.js')
    const fees = await import('/src/services/orderFeeService.js')
    const before = localStorage.gerenciar_saude_orders_v2
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'outra' })
    const results = await Promise.allSettled([api.getAppointmentsForPatient('titular'),
      fees.getOrderFeesForPatient('titular'), api.submitPatientAttendance('item-1', 'ATTENDED')])
    return [results.every(r => r.status === 'rejected'), localStorage.gerenciar_saude_orders_v2 === before]
  })
  expect(checks).toEqual([true, true])
})

test('REG-004 · falha de cópia orienta seleção manual e mantém a outra clínica', async ({ page }) => {
  const { top } = await openPortal(page)
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new Error('NotAllowedError') }
  })
  await top.getByTitle('Copiar token').filter({ hasText: 'ABCD23' }).click()
  await expect(top.getByText(/copie manualmente/)).toBeVisible()
  await expect(top.getByTitle('Copiar token').filter({ hasText: 'BCDE34' })).toBeEnabled()
})

test('REG-004 · portal vazio, primeira solicitação aguardando e saída', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    sessionStorage.gms_patient_authenticated = 'true'
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'novo', fullName: 'Novo Teste' })
  })
  await page.goto('/paciente/inicio')
  await expect(page.getByText('Você está em dia')).toBeVisible()
  await expect(page.getByText('Suas solicitações de agendamento aparecerão aqui.')).toBeVisible()
  await page.evaluate(async () => {
    const { readOrders, saveOrders } = await import('/src/services/orderStore.js')
    const data = readOrders()
    const item = data.appointments.find(a => a.status === 'SOLICITADO')
    item.patientId = 'novo'
    data.orderFees.find(f => f.orderId === item.orderId && f.clinicId === item.clinicId).patientId = 'novo'
    saveOrders(data)
  })
  await page.reload()
  await expect(page.getByText('Taxa aguardando confirmação')).toBeVisible()
  await expect(page.getByTitle('Copiar token')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Pagar/ })).toHaveCount(0)
  await page.getByText('Sair', { exact: true }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/paciente/inicio')
  await expect(page).toHaveURL('/')
})
