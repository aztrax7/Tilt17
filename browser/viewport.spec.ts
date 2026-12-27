import { test, expect } from '@playwright/test'

test('render desktop and mobile', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.location().url + ' ' + m.text())
  })
  await page.goto('/')
  await expect(page.locator('canvas')).toBeVisible()
  await page.waitForSelector('svg.compass line[x2]', { state: 'attached' })
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(850)
    await page.screenshot({ path: 'test-results/simulator-' + width + '.png', fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  expect(errors).toEqual([])
})

test('touch navigation and control taps', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.goto('http://127.0.0.1:4173/')
  await page.waitForSelector('svg.compass line[x2]', { state: 'attached' })
  const tap = async (name: string) => page.getByRole('button', { name, exact: true }).tap()
  await tap('Camera')
  await tap('Top')
  await tap('Zoom in')
  await expect(page.getByRole('slider')).toHaveValue('110')
  await tap('Expand viewport')
  await tap('Restore viewport')
  for (const section of ['Performance Lab', 'Analytics', 'About']) {
    await tap('Menu')
    await tap(section)
    await expect(page.getByRole('dialog')).toBeVisible()
    await tap('Close')
  }
  await page.close()
})
