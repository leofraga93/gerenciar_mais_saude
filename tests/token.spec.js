import { test, expect } from '@playwright/test'

for (const width of [360, 1280]) {
  test(`REG-002 · posição e cópia do token em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.addInitScript(() => {
      sessionStorage.gms_patient_authenticated = 'true'
      sessionStorage.gms_patient_session = JSON.stringify({ id: 'pat-default', fullName: 'Teste Responsivo' })
      // Capturar a chamada sem modificar a área de transferência da máquina.
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async value => { window.copiedToken = value } },
      })
    })
    await page.goto('/paciente/inicio')
    const panel = page.getByRole('region', { name: 'Ações prioritárias do paciente' })
    const button = panel.getByTitle('Copiar token').filter({ hasText: 'GM8K4P' })
    const order = button.locator('..').getByText('Pedido ORD-2026-000102', { exact: true })
    await expect(button).toHaveText('GM8K4P')
    await expect(order).toBeVisible()
    const size = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }))
    expect(size.content).toBeLessThanOrEqual(size.viewport)
    const details = await order.locator('..').boundingBox()
    const copy = await button.boundingBox()
    if (width === 360) expect(copy.y).toBeGreaterThanOrEqual(details.y + details.height)
    else expect(copy.x).toBeGreaterThanOrEqual(details.x + details.width)
    await button.click()
    expect(await page.evaluate(() => window.copiedToken)).toBe('GM8K4P')
  })
}
