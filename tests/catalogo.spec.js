import { test, expect } from '@playwright/test'
import { STANDARD_PROCEDURES_CATALOG as exams } from '../src/data/standardCatalog.js'
import { MOCK_SERVICES_CATALOG as offers } from '../src/data/catalogData.js'
import { SERVICE_CATEGORIES } from '../src/constants/catalogConstants.js'
import { INSURANCES } from '../src/data/insurances.js'

const names = entries => entries.map(entry => entry.name)
const ultrasound = 'Ultrassonografia Abdominal Total'
const resonance = 'Ressonância Magnética de Crânio'
const blood = 'Hemograma Completo'
const glucose = 'Glicemia em Jejum'

async function openCatalog(page, internal = false) {
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    return url.hostname === '127.0.0.1' ? route.continue() : route.abort()
  })
  if (internal) {
    await page.addInitScript(() => {
      sessionStorage.gms_patient_authenticated = 'true'
      sessionStorage.gms_patient_session = JSON.stringify({ id: 'teste-pac12', fullName: 'Teste Catálogo' })
    })
  }
  const path = internal ? '/paciente/catalogo' : '/?nicho=paciente'
  await page.goto(path)
  const catalog = page.locator('#catalogo-paciente')
  const cards = catalog.locator('article h3')
  await expect(cards).toHaveCount(9)
  await expect(page).toHaveURL(path)
  const search = catalog.getByPlaceholder(/código TUSS/)
  const region = catalog.getByRole('combobox')
  const select = label => catalog.getByRole('button', {
    name: new RegExp(`^${RegExp.escape(label)}(?:\\s*\\(\\d+\\))?$`),
  }).click()
  async function price(bound, value) {
    const input = catalog.getByRole('spinbutton').nth(bound === 'min' ? 0 : 1)
    await input.fill(String(value))
    await input.press('Tab')
  }
  async function check(expected) {
    await expect(catalog.getByText(`Exibindo ${expected.length} de ${expected.length} itens`)).toBeVisible()
    await expect.poll(async () => (await cards.allTextContents()).sort()).toEqual([...expected].sort())
    if (!expected.length) await expect(catalog.getByText('Nenhum exame encontrado.')).toBeVisible()
  }
  async function vilas() {
    await region.fill('Vilas')
    await catalog.getByRole('option', { name: /Vilas/ }).click()
  }
  return { catalog, cards, search, region, select, price, check, vilas }
}

test('Nome parcial, caixa, TUSS único e compartilhado, preparo e resultado vazio', async ({ page }) => {
  const { search, check } = await openCatalog(page)
  for (const [term, expected] of [
    ['  HEMOGRA  ', [blood]],
    ['Ressonância Magnética', [resonance]],
    ['40901124', [ultrasound]],
    ['10101012', names(exams.filter(e => e.tussCode === '10101012'))],
    ['jejum', [blood, glucose, ultrasound, resonance, 'Consulta em Ginecologia e Obstetrícia', 'Ecocardiograma Transtorácico']],
    ['exame-inexistente-xyz', []],
  ]) {
    await test.step(term, async () => {
      await search.fill(term)
      await check(expected)
    })
  }
})

test('Categorias incluem procedimentos sem oferta. Planos exigem cobertura do serviço', async ({ page }) => {
  const { select, check } = await openCatalog(page)
  for (const category of SERVICE_CATEGORIES) {
    await select(category.label)
    await check(names(exams.filter(e => e.category === category.id)))
  }
  await select('Todos')
  for (const plan of INSURANCES) {
    await select(plan.name)
    await check(names(offers.filter(o => o.insurances.includes(plan.id.slice(4)))))
  }
})

test('Períodos respeitam as grades e preço mínimo é inclusivo', async ({ page }) => {
  const { select, price, check } = await openCatalog(page)
  await select('Manhã')
  await check(names(offers))
  await select('Tarde')
  await check(names(offers.filter(o => o.clinic.id !== 'cli-2')))
  await select('Noite')
  await check(names(offers.filter(o => ['cli-1', 'cli-2', 'cli-3'].includes(o.clinic.id))))
  await select('Todos os períodos')
  await price('min', 180)
  await check(names(offers.filter(o => o.privatePrice >= 180)))
})

test('Paginação, ordenação por proximidade e restauração do catálogo', async ({ page }) => {
  const { select, cards, region, vilas, check } = await openCatalog(page, true)
  const initial = await cards.allTextContents()
  for (const count of [15, 21, 25]) {
    await select('Carregar mais')
    await expect(cards).toHaveCount(count)
  }
  await check(names(exams))
  await select('Unimed')
  const covered = names(offers.filter(o => o.insurances.includes('unimed')))
  await check(covered)
  await vilas()
  await check(covered)
  await expect(cards.first()).toHaveText(ultrasound)
  await select('Limpar filtros')
  await expect(region).toHaveValue('Centro - Lauro de Freitas')
  await expect(cards).toHaveText(initial)
})

test('Imagem, plano, período, preparo, região e limite máximo', async ({ page }) => {
  const { select, search, check, price, vilas, catalog } = await openCatalog(page, true)
  await select('Diagnóstico por Imagem')
  await select('Bradesco Saúde')
  await check([ultrasound, resonance])
  await select('Manhã')
  await search.fill('jejum')
  await vilas()
  await check([ultrasound, resonance])
  await price('max', 180)
  await check([ultrasound])
  await catalog.getByRole('slider').last().press('ArrowLeft')
  await check([])
  await price('max', 650)
  await check([ultrasound, resonance])
  await select('Unimed')
  await check([ultrasound])
  await select('Hapvida')
  await check([])
})

test('Laboratório combina Unimed, preparo, faixa e horário sem perder filtros', async ({ page }) => {
  const { select, search, price, check, cards } = await openCatalog(page, true)
  await select('Análises Clínicas (Laboratório)')
  await select('Unimed')
  await search.fill('jejum')
  await check([blood, glucose])
  await price('min', 35)
  await price('max', 35)
  await check([blood])
  await select('Tarde')
  await check([])
  await select('Noite')
  await check([blood])
  await price('min', 25)
  await check([blood, glucose])
  await select('Limpar filtros')
  await expect(search).toHaveValue('')
  await expect(cards).toHaveCount(9)
})

test('REG-001 · PAC-12 · busca sem acentos aguarda PostgreSQL', async ({ page }) => {
  const { search, check, cards } = await openCatalog(page)
  await search.fill('Ressonância Magnética')
  await check([resonance])
  await search.fill('Ressonancia Magnetica')
  await expect(search).toHaveValue('Ressonancia Magnetica')
  const results = await cards.allTextContents()
  // Só a ausência conhecida é tolerada. Outros resultados continuam falhando.
  if (results.length === 0) await check([])
  else expect(results).toEqual([resonance])
  test.fail(true, 'REG-001: retirar a marca após validar a busca no PostgreSQL')
  expect(results).toEqual([resonance])
})
