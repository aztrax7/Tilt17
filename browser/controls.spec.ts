import { test, expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

async function ready(page: Page, url = '/') {
  await page.goto(url)
  await page.waitForSelector('svg.compass line[x2]', { state: 'attached' })
  await page.locator('canvas').waitFor()
}
const axes = (p: Page) =>
  p
    .locator('.compass line')
    .evaluateAll((lines) =>
      lines.map((l) => [Number(l.getAttribute('x2')), Number(l.getAttribute('y2'))]),
    )
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const snap = async (p: Page) => {
  await p.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  )
  return p.locator('canvas').screenshot()
}
test('switch projections, inspect six angles and reset', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await ready(page)
  await button(page, 'Camera').click()
  const start = await axes(page)
  await button(page, 'Top').click()
  const top = await axes(page)
  expect(top[1][1]).toBeCloseTo(0, 2)
  expect(top[0][0]).toBeCloseTo(25)
  const before = await snap(page)
  await button(page, 'Orthographic').click()
  await expect(button(page, 'Orthographic')).toHaveAttribute('aria-pressed', 'true')
  expect(before.equals(await snap(page))).toBe(false)
  await page.screenshot({ path: 'test-results/top.png' })
  for (const [v, axis, sign] of [
    ['Front', 0, 1],
    ['Rear', 0, -1],
    ['Left', 2, 1],
    ['Right', 2, -1],
  ] as const) {
    await button(page, v).click()
    await expect(button(page, v)).toHaveAttribute('aria-pressed', 'true')
    expect((await axes(page))[axis][0]).toBeCloseTo(25 * sign)
    if (v === 'Front')
      await page.screenshot({ path: 'test-results/front.png', animations: 'disabled' })
  }
  await button(page, 'Free').click()
  const normal = await snap(page)
  await button(page, 'Zoom in').click()
  await expect(page.getByRole('slider')).toHaveValue('110')
  expect(normal.equals(await snap(page))).toBe(false)
  await button(page, 'Perspective').click()
  await expect(page.getByRole('slider')).toHaveValue('110')
  await button(page, 'Orthographic').click()
  await expect(page.getByRole('slider')).toHaveValue('110')
  await button(page, 'Reset camera').click()
  await expect(button(page, 'Perspective')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('slider')).toHaveValue('100')
  expect((await axes(page))[0][1]).toBeCloseTo(start[0][1])
  expect(errors).toEqual([])
})

test('drag, pan, fit, scroll, slider, shortcuts and scene switches', async ({ page }) => {
  await ready(page)
  await button(page, 'Camera').click()
  const first = await axes(page)
  const drag = async () => {
    await page.mouse.move(445, 440)
    await page.mouse.down()
    await page.mouse.move(518, 482, { steps: 5 })
    await page.mouse.up()
  }
  await drag()
  const rotated = await axes(page)
  expect(rotated).not.toEqual(first)
  await button(page, 'Pan').click()
  const before = await snap(page)
  await drag()
  const panned = await snap(page)
  expect(panned.equals(before)).toBe(false)
  expect((await axes(page))[0][0]).toBeCloseTo(rotated[0][0])
  await button(page, 'Fit to view').click()
  expect((await axes(page))[0][0]).toBeCloseTo(rotated[0][0])
  expect((await snap(page)).equals(panned)).toBe(false)
  await page.mouse.move(440, 440)
  await page.mouse.wheel(0, -130)
  const slider = page.getByRole('slider')
  await expect(slider).not.toHaveValue('100')
  await slider.press('End')
  await expect(slider).toHaveValue('200')
  await button(page, 'Zoom out').click()
  await expect(slider).toHaveValue('190')
  await page.keyboard.press('r')
  await expect(slider).toHaveValue('100')
  await page.keyboard.press('f')
  await expect(button(page, 'Restore viewport')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Expand viewport')).toBeVisible()
  for (const sw of await page.getByRole('switch').all()) {
    const a = await page.locator('.viewport').screenshot()
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    expect(a.equals(await page.locator('.viewport').screenshot())).toBe(false)
    await sw.click()
  }
})

test('offline build opens with no network and exposes mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith('http')) requests.push(r.url())
  })
  await page.context().setOffline(true)
  await ready(page, pathToFileURL(resolve('offline/index.html')).href)
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', /^data:image/)
  await expect(page.locator('.brand img')).toHaveJSProperty('complete', true)
  expect(
    await page.locator('.brand img').evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(0)
  await button(page, 'Menu').click()
  await button(page, 'Methodology').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button(page, 'Shortcuts').click()
  await button(page, 'Close').click()
  await button(page, 'Camera').click()
  await button(page, 'Top').click()
  await expect(button(page, 'Top')).toHaveAttribute('aria-pressed', 'true')
  expect(requests).toEqual([])
})
