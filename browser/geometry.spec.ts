import { test, expect, type Page } from '@playwright/test'
import { board } from '../src/geometry/layout'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const number = (page: Page, axis: string) =>
  page.getByRole('spinbutton', { name: axis + ' degrees' })
const slider = (page: Page, axis: string) => page.getByRole('slider', { name: axis, exact: true })
const read = (page: Page, name: string) => page.locator('output[aria-label="' + name + '"]')
async function enter(page: Page, axis: string, n: string) {
  const input = number(page, axis)
  await input.fill(n)
  await input.press('Enter')
}
async function frame(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
  return page.locator('canvas').screenshot()
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('svg.compass line[x2]', { state: 'attached' })
})
test('numeric input, slider bounds, live edge heights and preset restoration', async ({ page }) => {
  const rise = (board.depth * Math.sin((17 * Math.PI) / 180)).toFixed(2) + ' mm'
  await expect(read(page, 'Rear elevation')).toHaveText(rise)
  await expect(read(page, 'Front elevation')).toHaveText('0.00 mm')
  const start = await frame(page)
  await button(page, 'Flat').click()
  await expect(read(page, 'Rear elevation')).toHaveText('0.00 mm')
  expect((await frame(page)).equals(start)).toBe(false)
  await slider(page, 'Pitch').press('End')
  await expect(number(page, 'Pitch')).toHaveValue('30')
  await enter(page, 'Pitch', '17.3')
  await expect(slider(page, 'Pitch')).toHaveValue('17.3')
  await enter(page, 'Pitch', '')
  await expect(number(page, 'Pitch')).toHaveValue('17.3')
  await enter(page, 'Yaw', '-110')
  await expect(number(page, 'Yaw')).toHaveValue('-90')
  await enter(page, 'Roll', '16')
  await expect(slider(page, 'Roll')).toHaveValue('15')
  await expect(read(page, 'Clearance lift')).toHaveText(
    ((board.width / 2) * Math.sin(Math.PI / 12)).toFixed(2) + ' mm',
  )
  await page.screenshot({ path: 'test-results/combined.png' })
  await button(page, '17° Experiment').click()
  for (const axis of ['Pitch', 'Yaw', 'Roll'])
    await expect(number(page, axis)).toHaveValue(axis === 'Pitch' ? '17' : '0')
  await expect(read(page, 'Rear elevation')).toHaveText(rise)
  await expect(read(page, 'Clearance lift')).toHaveText('0.00 mm')
})
test('matrix and point analysis follow keyboard orientation independently of camera', async ({
  page,
}) => {
  await button(page, 'Flat').click()
  await enter(page, 'Yaw', '90')
  await page.locator('.math summary').click()
  await page.getByRole('combobox').selectOption('Front right')
  const cells = page.locator('.matrix span')
  await expect(cells).toHaveText([
    '0.0000',
    '0.0000',
    '1.0000',
    '0.0000',
    '1.0000',
    '0.0000',
    '-1.0000',
    '0.0000',
    '0.0000',
  ])
  await expect(page.locator('.math > .values').last().locator('span')).toHaveText([
    '68.41',
    '0.00',
    '-161.28',
  ])
  await button(page, 'Camera').click()
  await button(page, 'Top').click()
  await button(page, 'Orthographic').click()
  await button(page, 'Geometry').click()
  await expect(number(page, 'Yaw')).toHaveValue('90')
  await button(page, 'Reset orientation').click()
  await expect(number(page, 'Pitch')).toHaveValue('17')
})
test('toggle eight overlays and inspect a pitch from the side', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await button(page, 'Camera').click()
  await button(page, 'Left').click()
  await button(page, 'Orthographic').click()
  await button(page, 'Geometry').click()
  await button(page, 'Overlays').click()
  for (const name of [
    'Coordinate axes',
    'Dimensions',
    'Rotation pivots',
    'Surface normal',
    'Reference points',
    'Projected footprint',
    'Elevations',
    'Angle arcs',
  ]) {
    const option = button(page, name)
    await option.click()
    await expect(option).toHaveAttribute('aria-pressed', 'true')
    if (!['Projected footprint', 'Elevations', 'Angle arcs'].includes(name)) await option.click()
  }
  await page.keyboard.press('Escape')
  await expect(page.getByText('Pitch 17°', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/side.png' })
  const front = page.locator('.measure-tag').filter({ hasText: 'Front 0.00 mm' })
  const pivot = await front.boundingBox()
  await enter(page, 'Pitch', '22')
  await expect(page.getByText('Pitch 22°', { exact: true })).toBeVisible()
  expect(await front.boundingBox()).toEqual(pivot)
  await button(page, 'Overlays').click()
  await button(page, 'Clear overlays').click()
  await expect(page.locator('.measure-tag')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.locator('.math summary').click()
  await expect(page.locator('.matrix')).toBeInViewport()
  await page.screenshot({ path: 'test-results/analysis.png' })
  expect(errors).toEqual([])
})
