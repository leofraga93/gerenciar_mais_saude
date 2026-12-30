import { test, expect } from '@playwright/test'

async function start(page, id) {
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
    ? route.continue() : route.fulfill({ status: 204 }))
  await page.goto('/')
  await page.evaluate(patientId => {
    sessionStorage.gms_patient_authenticated = 'true'
    sessionStorage.gms_patient_session = JSON.stringify({ id: patientId, fullName: 'Teste Rascunho' })
  }, id)
  await page.goto('/paciente/catalogo')
}

async function add(page, index) {
  await page.getByText('Solicitar agendamento', { exact: true }).nth(index).click()
  const dialog = page.getByRole('dialog')
  for (const select of [0, 1]) await dialog.locator('select').nth(select).selectOption({ index: 1 })
  await dialog.getByText('Adicionar exame', { exact: true }).click()
  await expect(dialog).toBeHidden()
}

const draft = page => page.getByRole('region', { name: 'Minha lista de exames' })
const cart = page => page.evaluate(() => JSON.parse(sessionStorage.gms_exam_cart || '[]'))

async function checkDraft(page, count) {
  const items = await cart(page)
  expect(items).toHaveLength(count)
  const card = draft(page)
  const edit = card.getByRole('button', { name: 'Editar', exact: true })
  await expect(edit.locator('svg')).toBeVisible()
  const profile = page.getByRole('button', { name: 'Alterar cadastro' })
  const editStyle = button => button.evaluate(el => {
    const { fontSize, borderColor, padding } = getComputedStyle(el)
    return [fontSize, borderColor, padding]
  })
  expect(await editStyle(edit)).toEqual(await editStyle(profile))
  const toggle = card.getByRole('button', { name: 'Ver detalhes' })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(card.getByText('Não enviada')).toBeVisible()
  await expect(card.getByRole('listitem')).toHaveCount(0)
  await toggle.press('Enter')
  await expect(card.getByRole('listitem')).toHaveCount(count)
  for (const [i, item] of items.entries()) {
    const row = card.getByRole('listitem').nth(i)
    for (const value of [item.examName, item.clinicName, item.selectedTimeSlot, 'Pagamento particular']) {
      await expect(row).toContainText(value)
    }
  }
  expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await card.getByRole('button', { name: 'Ocultar detalhes' }).press('Space')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
}

test('REG-005 · lista única, edição e envio pelo perfil', async ({ page }) => {
  test.setTimeout(60000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await start(page, 'rascunho-a')
  await add(page, 0)
  await add(page, 1)
  await page.getByText('Meu perfil', { exact: true }).click()
  await checkDraft(page, 2)
  await page.getByText('Buscar exames', { exact: true }).first().click()
  await add(page, 2)
  await page.getByText('Meu perfil', { exact: true }).click()
  await checkDraft(page, 3)
  await page.reload()
  await checkDraft(page, 3)
  await draft(page).getByText('Editar', { exact: true }).click()
  await expect(page).toHaveURL('/paciente/catalogo')
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Editar /).first().click()
  // O dia atual pode ter só uma vaga. Exercitar a edição em um dia completo.
  await dialog.locator('select').first().selectOption({ index: 2 })
  const time = dialog.locator('select').nth(1)
  const [slot] = await time.selectOption({ index: 2 })
  await dialog.getByText('Salvar alterações').click()
  await dialog.getByLabel(/^Remover .* da lista/).last().click()
  await expect(dialog.getByLabel(/^Editar /)).toHaveCount(2)
  await dialog.getByLabel('Fechar lista de exames').click()
  await page.getByText('Meu perfil', { exact: true }).click()
  await checkDraft(page, 2)
  expect((await cart(page))[0].selectedTimeSlot).toBe(slot)
  await draft(page).getByText('Revisar').click()
  await expect(dialog).toContainText(slot)
  await dialog.getByText('Voltar à lista').click()
  await dialog.getByLabel('Fechar lista de exames').click()
  await checkDraft(page, 2)
  await draft(page).getByText('Revisar').click()
  await dialog.getByText('Enviar solicitação').click()
  await expect(page.getByText(/Pedido .* enviado com sucesso/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Ocultar|Recolher/ })).toBeVisible()
  await expect(draft(page)).toHaveCount(0)
  expect(await cart(page)).toEqual([])
  const saved = await page.evaluate(() => JSON.parse(localStorage.gerenciar_saude_orders_v2).appointments
    .filter(item => item.patientId === 'rascunho-a'))
  expect(saved).toHaveLength(2)
  expect(new Set(saved.map(item => item.orderId)).size).toBe(1)
  expect(errors).toEqual([])
})

for (const width of [360, 1280]) {
  test('REG-005 · taxa pendente mantém itens até sair · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await start(page, 'pat-default')
    await add(page, 0)
    await page.getByText('Meu perfil', { exact: true }).click()
    await checkDraft(page, 1)
    await draft(page).getByText('Revisar').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByText('Enviar solicitação').click()
    await expect(dialog).toContainText('Quite no seu portal')
    await dialog.getByLabel('Fechar lista de exames').click()
    await checkDraft(page, 1)
    await page.getByText('Sair', { exact: true }).click()
    await expect(page).toHaveURL('/')
    expect(await cart(page)).toEqual([])
    await start(page, 'rascunho-b')
    await expect(page.getByLabel('Abrir lista de exames: 0 exames')).toBeVisible()
  })
}

for (const width of [360, 1280]) {
  test('SPEC-24 · resumo compacto em lista mista e somente convênio · ' + width, async ({ page }) => {
    await start(page, 'rascunho-c')
    await page.setViewportSize({ width, height: 800 })
    const card = draft(page)
    for (const insured of [4, 6]) {
      await page.evaluate(count => {
        sessionStorage.gms_exam_cart = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({
          cartItemId: String(i), clinicId: String(i % 2), clinicName: 'Clínica de exames',
          examName: 'Ultrassonografia Abdominal Total', selectedDate: '2027-01-12', selectedTimeSlot: '08:00',
          paymentType: i < count ? 'CONVENIO' : 'PARTICULAR', selectedInsuranceId: 'ins-unimed', privatePrice: 45,
        })))
      }, insured)
      await page.goto('/paciente/inicio')
      await expect(card).toContainText('6 procedimentos · 2 clínicas')
      await expect(card).toContainText(`${insured} via convênio`)
      if (insured === 4) await expect(card).toContainText('R$ 90,00')
      else await expect(card).not.toContainText('R$')
      // O banner assíncrono acima da lista desloca os dois botões ao terminar a consulta.
      await expect(page.getByRole('heading', { name: 'Você está em dia' })).toBeVisible()
      const edit = await card.getByText('Editar').boundingBox()
      const review = await card.getByText('Revisar').boundingBox()
      expect(edit.y + edit.height / 2).toBe(review.y + review.height / 2)
      await card.getByText('Ver detalhes').click()
      await expect(card.getByText('Unimed')).toHaveCount(insured)
      expect((await card.getByText('Revisar').boundingBox()).y).toBe(review.y)
      expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    }
  })
}

// Mesmo pedido com dois grupos confirmados. A agenda passada é opcional.
async function paymentScenario(page, attendance = false) {
  await start(page, 'titular')
  await page.evaluate(async past => {
    const { createDemoOrders, newOrderFee } = await import('/src/data/orderFixtures.js')
    const { saveOrders } = await import('/src/services/orderStore.js')
    const demo = createDemoOrders()
    const appointments = ['cli-3', 'cli-4'].map((clinicId, i) => ({
      ...demo.appointments.find(item => item.clinicId === clinicId),
      patientId: 'titular', patientName: 'Teste Rascunho', orderId: 'ORD-2026-999987',
      selectedDate: past && !i ? '2020-01-01' : '2099-01-01', selectedTimeSlot: '09:00',
      checkedInAt: null, patientAttendance: null, status: 'CONFIRMADO_CLINICA',
    }))
    saveOrders({ version: 2, appointments,
      orderFees: appointments.map(item => ({ ...newOrderFee(item), status: 'PENDENTE_PAGAMENTO' })),
      clinicTokens: appointments.map(({ orderId, clinicId, clinicName }, i) => ({
        orderId, clinicId, clinicName, tokenIssuedAt: new Date().toISOString(), checkInToken: i ? 'BBBBBB' : 'AAAAAA',
      })),
    })
  }, attendance)
}

test('REG-004 · pagamento exige sessão do titular inclusive na repetição', async ({ page }) => {
  await paymentScenario(page)
  const result = await page.evaluate(async () => {
    const { payOrderFee } = await import('/src/services/orderFeeService.js')
    const { readOrders } = await import('/src/services/orderStore.js')
    const [fee] = readOrders().orderFees
    const stored = sessionStorage.gms_patient_session
    async function denied() {
      const before = JSON.stringify(readOrders())
      try { await payOrderFee(fee) } catch {
        return before === JSON.stringify(readOrders())
      }
      return false
    }
    sessionStorage.removeItem('gms_patient_authenticated')
    const anonymous = await denied()
    sessionStorage.gms_patient_authenticated = 'true'
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'outro' })
    const foreign = await denied()
    sessionStorage.gms_patient_session = stored
    const paid = await payOrderFee(fee)
    const before = JSON.stringify(readOrders())
    const again = await payOrderFee(fee)
    const stable = before === JSON.stringify(readOrders()) && paid.paidAt === again.paidAt && !!paid.paidAt
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'outro' })
    return { anonymous, foreign, stable, repeated: await denied() }
  })
  expect(result).toEqual({ anonymous: true, foreign: true, stable: true, repeated: true })
})

for (const last of ['PIX', 'isenção', 'presença']) {
  test('REG-004 · bloqueio residual e envio após ' + last, async ({ page }) => {
    await paymentScenario(page, last === 'presença')
    await add(page, 0)
    const result = await page.evaluate(async last => {
      const api = await import('/src/services/appointmentService.js')
      const fees = await import('/src/services/orderFeeService.js')
      const { readOrders } = await import('/src/services/orderStore.js')
      const before = readOrders()
      const [a, b] = before.orderFees
      const request = { items: JSON.parse(sessionStorage.gms_exam_cart), patient: JSON.parse(sessionStorage.gms_patient_session) }
      async function send() {
        try { await api.createAppointmentOrder(request); return 'enviado' } catch (error) {
          return error.code === 'FEE_PAYMENT_PENDING'
            ? [error.code, error.message.includes(b.orderId), error.message.includes(b.clinicName), error.message.includes(a.clinicName)]
            : error.code
        }
      }
      await fees.payOrderFee(a)
      const blocked = await send()
      const partial = readOrders()
      const unchanged = JSON.stringify(partial.appointments) === JSON.stringify(before.appointments) &&
        JSON.stringify(partial.clinicTokens) === JSON.stringify(before.clinicTokens) &&
        JSON.stringify(partial.orderFees[1]) === JSON.stringify(b) && partial.orderFees[0].status === 'PAGA'
      if (last === 'isenção') {
        sessionStorage.gms_admin_authenticated = 'true'
        await fees.waiveOrderFee(b, 'Isenção autorizada')
        sessionStorage.removeItem('gms_admin_authenticated')
      } else await fees.payOrderFee(b)
      let attendance
      if (last === 'presença') {
        attendance = await send()
        await api.submitPatientAttendance(before.appointments[0].id, 'ATTENDED')
      }
      return { blocked, unchanged, attendance, final: await send() }
    }, last)
    expect(result).toEqual({ blocked: ['FEE_PAYMENT_PENDING', true, true, false], unchanged: true,
      attendance: last === 'presença' ? 'ATTENDANCE_PENDING' : undefined, final: 'enviado' })
  })
}

test('REG-004 · PIX parcial no perfil preserva rascunho e informa saldo', async ({ page }) => {
  await paymentScenario(page, true)
  await add(page, 0)
  const items = await cart(page)
  await page.goto('/paciente/inicio')
  const panel = page.getByRole('region', { name: 'Ações prioritárias do paciente' })
  const buttons = panel.getByRole('button', { name: /^Pagar/ })
  await expect(buttons).toHaveCount(2)
  const names = await page.evaluate(() => JSON.parse(localStorage.gerenciar_saude_orders_v2).orderFees.map(f => f.clinicName))
  await buttons.first().click()
  await expect(buttons).toHaveCount(1)
  await expect(buttons).toHaveAccessibleName(new RegExp(names[1]))
  await expect(page.getByText(/Ainda há 1 taxa pendente/)).toContainText(names[0])
  await draft(page).getByText('Revisar').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Enviar solicitação').click()
  await expect(dialog).toContainText(names[1])
  await expect(dialog).toContainText('ORD-2026-999987')
  await dialog.getByLabel('Fechar lista de exames').click()
  await page.reload()
  await expect(buttons).toHaveCount(1)
  const history = page.getByRole('region', { name: 'Meus agendamentos' })
  const lastFee = history.getByRole('button', { name: /^Pagar taxa/ })
  await expect(lastFee).toHaveAccessibleName(new RegExp(names[1]))
  await lastFee.click()
  await expect(buttons).toHaveCount(0)
  await expect(lastFee).toHaveCount(0)
  await expect(page.getByText(/PIX.*Informe se compareceu/)).toBeVisible()
  await draft(page).getByText('Revisar').click()
  await dialog.getByText('Enviar solicitação').click()
  await expect(dialog).toContainText('compareceu')
  expect(await cart(page)).toEqual(items)
})

test('REG-004 · troca de sessão e falha de gravação preservam a taxa', async ({ page }) => {
  await paymentScenario(page)
  const result = await page.evaluate(async () => {
    const { payOrderFee } = await import('/src/services/orderFeeService.js')
    const before = localStorage.gerenciar_saude_orders_v2
    const [fee] = JSON.parse(before).orderFees
    const session = sessionStorage.gms_patient_session
    const pending = payOrderFee(fee)
    sessionStorage.gms_patient_session = JSON.stringify({ id: 'outra-conta' })
    const [switched] = await Promise.allSettled([pending])
    sessionStorage.gms_patient_session = session
    const write = Storage.prototype.setItem
    try {
      Storage.prototype.setItem = () => { throw new Error('QuotaExceededError') }
      const [failed] = await Promise.allSettled([payOrderFee(fee)])
      return [switched.status, failed.status, before === localStorage.gerenciar_saude_orders_v2]
    } finally {
      Storage.prototype.setItem = write
    }
  })
  expect(result).toEqual(['rejected', 'rejected', true])
})
