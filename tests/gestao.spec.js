import { test, expect } from '@playwright/test'

const secret = /ABC234|DEF567/

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
  expect((await page.consoleMessages()).filter(message => message.type() === 'error').map(message => message.text())).toEqual([])
})

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    const { loginClinic } = await import('/src/services/clinicService.js')
    const { createDemoOrders, newOrderFee } = await import('/src/data/orderFixtures.js')
    const { saveOrders } = await import('/src/services/orderStore.js')
    loginClinic('cli-3@example.test')
    const base = createDemoOrders().appointments[0]
    const appointments = [
      ['cli-3', 'Exame realizado A', 'REALIZADO', 157],
      ['cli-3', 'Exame confirmado A', 'CONFIRMADO_CLINICA', 82],
      ['cli-3', 'Exame convênio A', 'REALIZADO', 0],
      ['cli-3', 'Exame solicitado A', 'SOLICITADO', 236],
      ['cli-4', 'Exame realizado B', 'REALIZADO', 943],
      ['cli-4', 'Exame confirmado B', 'CONFIRMADO_CLINICA', 231],
    ].map(([clinicId, examName, status, price], i) => {
      const date = i === 2 ? '2026-02-03' : '2026-01-10'
      return {
        ...base, id: 'item-' + i, appointmentId: 'item-' + i, orderId: 'ORD-2026-999876',
        patientId: 'p-9', patientName: 'Ana Titular', beneficiaryType: i === 0 ? 'THIRD_PARTY' : 'SELF',
        beneficiaryName: i === 0 ? 'Bia Atendida' : null, clinicId, clinicName: clinicId,
        date, selectedDate: date, time: '09:00', selectedTimeSlot: '09:00',
        serviceName: examName, examName, status, price, paymentType: i === 2 ? 'CONVENIO' : 'PARTICULAR',
        checkedInAt: status === 'REALIZADO' ? date + 'T12:00:00Z' : null,
        checkInMethod: status === 'REALIZADO' ? 'TOKEN' : null,
      }
    })
    const groups = [appointments[0], appointments[4]]
    saveOrders({ version: 2, appointments,
      orderFees: groups.map(item => ({ ...newOrderFee(item), status: 'PENDENTE_PAGAMENTO' })),
      clinicTokens: groups.map(({ orderId, clinicId }, i) => ({
        orderId, clinicId, checkInToken: i ? 'DEF567' : 'ABC234', tokenIssuedAt: '2026-01-09T12:00:00Z',
      })),
    })
  })
})

async function card(page, label, value) {
  const title = page.getByText(label, { exact: true })
  await expect(title.locator('..').locator('p').nth(1)).toHaveText(value)
}

async function finance(page, pending, revenue, count) {
  await page.goto('/dashboard/financeiro')
  await card(page, 'Receita pendente de validação', pending)
  await card(page, 'Receita confirmada', revenue)
  await card(page, 'Exame realizado', count)
  await expect(page.locator('main p').filter({ hasText: /^(Receita pendente de validação|Receita confirmada|Exame realizado)$/ }))
    .toHaveText(['Receita pendente de validação', 'Receita confirmada', 'Exame realizado'])
  await expect(page.locator('body')).not.toContainText(secret)
}

test('SPEC-26 · indicadores, gráfico e troca de unidade sem taxa na receita', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/dashboard')
  await card(page, 'Receita Confirmada', 'R$ 157,00')
  await card(page, 'Solicitações Pendentes', '1')
  await card(page, 'Exames Realizados', '2')
  await expect(page.getByText('Exame solicitado A')).toBeVisible()
  await expect(page.locator('body')).not.toContainText(/Exame realizado B|ABC234|DEF567/)
  await finance(page, 'R$ 82,00', 'R$ 157,00', '2')
  const total = page.getByText(/Receita realizada no filtro/).locator('strong')
  await expect(total).toHaveText('R$ 157,00')
  await page.getByRole('button', { name: 'Valores (R$)' }).click()
  await page.getByRole('combobox', { name: 'Mês' }).selectOption('02')
  await expect(total).toHaveText('R$ 0,00')
  await expect(page.getByText(/Convênio:/).locator('strong')).toHaveText('1')
  await page.getByRole('combobox', { name: 'Ano' }).selectOption('2025')
  await expect(page.getByText(/Convênio:/).locator('strong')).toHaveText('0')
  await card(page, 'Receita confirmada', 'R$ 157,00')
  await page.evaluate(async () => {
    const { loginClinic } = await import('/src/services/clinicService.js')
    loginClinic('cli-4@example.test')
  })
  await finance(page, 'R$ 231,00', 'R$ 943,00', '1')
  await expect(page.getByText('Exame realizado B', { exact: false })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Exame realizado A')
  await page.goto('/dashboard')
  await card(page, 'Receita Confirmada', 'R$ 943,00')
  await expect(page.locator('body')).not.toContainText('Exame solicitado A')
})

test('SPEC-26 · painel e financeiro identificam o beneficiário da agenda', async ({ page }) => {
  for (const path of ['/dashboard/agenda', '/dashboard', '/dashboard/financeiro']) {
    await page.goto(path)
    await expect(page.getByText('Bia Atendida', { exact: true })).toBeVisible()
    await expect(page.locator('body')).not.toContainText(secret)
  }
})

for (const path of ['/dashboard', '/dashboard/financeiro']) {
  test('SPEC-26 · dados inválidos não simulam receita zero em ' + path, async ({ page }) => {
    const original = await page.evaluate(() => {
      const value = localStorage.gerenciar_saude_orders_v2
      localStorage.gerenciar_saude_orders_v2 = '{'
      return value
    })
    await page.goto(path)
    await expect(page.getByRole('alert')).toContainText('Não foi possível carregar')
    await expect(page.getByText('R$ 0,00', { exact: true })).toHaveCount(0)
    await page.evaluate(value => {
      if (localStorage.gerenciar_saude_orders_v2 !== '{') throw new Error('Base alterada')
      localStorage.gerenciar_saude_orders_v2 = value
    }, original)
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await card(page, path === '/dashboard' ? 'Receita Confirmada' : 'Receita confirmada', 'R$ 157,00')
  })
}

test('SPEC-26 · confirmação e pagamento mantêm a taxa fora da receita', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/dashboard/agenda')
  await page.getByRole('button', { name: 'Confirmar vaga' }).click()
  await expect(page.getByText(/Status atualizado para/)).toBeVisible()
  await expect(page.locator('body')).not.toContainText(secret)
  await finance(page, 'R$ 318,00', 'R$ 157,00', '2')
  const status = await page.evaluate(async () => {
    sessionStorage.gms_patient_authenticated = 'true'
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'p-9', fullName: 'Ana Titular' })
    const { payOrderFee } = await import('/src/services/orderFeeService.js')
    const fee = await payOrderFee({ orderId: 'ORD-2026-999876', clinicId: 'cli-3' })
    sessionStorage.removeItem('gms_patient_authenticated')
    sessionStorage.removeItem('gms_patient_session')
    return fee.status
  })
  expect(status).toBe('PAGA')
  await finance(page, 'R$ 318,00', 'R$ 157,00', '2')
})

test('SPEC-26 · acesso administrativo, isenção por par e receita preservada', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/admin/clinicas')
  await expect(page).toHaveURL('/')
  const result = await page.evaluate(async () => {
    const fees = await import('/src/services/orderFeeService.js')
    const api = await import('/src/services/appointmentService.js')
    const { readOrders } = await import('/src/services/orderStore.js')
    const { ADMIN_SESSION_STORAGE_KEY } = await import('/src/constants/adminAccess.js')
    const before = readOrders()
    const [a, b] = before.orderFees
    const denied = async fn => { try { await fn(); return false } catch (e) { return e.code === 'FORBIDDEN_ROLE' } }
    const blocked = await denied(() => fees.getOrderFeesSync())
    const refused = await denied(() => fees.waiveOrderFee(b, 'Motivo suficiente'))
    const rows = await api.getAppointments()
    sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, 'true')
    const waived = await fees.waiveOrderFee(b, '  Isenção do grupo B  ')
    const all = fees.getOrderFeesSync()
    const after = readOrders()
    return { blocked, refused, isolated: rows.every(r => r.clinicId === 'cli-3'),
      secret: /ABC234|DEF567|checkInToken|clinicTokens/.test(JSON.stringify([rows, waived, all])),
      statuses: all.map(f => f.status), reason: waived.waivedReason,
      stable: JSON.stringify(before) === JSON.stringify({ ...after, orderFees: [a, b] }) &&
        JSON.stringify(a) === JSON.stringify(after.orderFees[0]) }
  })
  await page.goto('/admin/clinicas')
  await expect(page.getByRole('heading', { name: 'Moderação de clínicas' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText(secret)
  await finance(page, 'R$ 82,00', 'R$ 157,00', '2')
  await page.evaluate(async () => {
    const { loginClinic } = await import('/src/services/clinicService.js')
    loginClinic('cli-4@example.test')
  })
  await finance(page, 'R$ 231,00', 'R$ 943,00', '1')
  expect(result).toEqual({ blocked: true, refused: true, isolated: true, secret: false, stable: true,
    statuses: ['PENDENTE_PAGAMENTO', 'ISENTA'], reason: 'Isenção do grupo B' })
})
