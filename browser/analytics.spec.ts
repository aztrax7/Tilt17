import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { Run, presets, prefix } from '../src/timing'
import { defaults } from '../src/setup'

// Isolated test context only. All fixtures are synthetic.
function fixture(i: number) {
  const pitch = [0, 9, 17, 24][i % 4]
  const run = new Run(
    { settings: presets.Standard, profile: defaults, physical: { pitch, yaw: 0, roll: 0 } },
    3000,
  )
  run.cues.forEach((c, j) => {
    if ((i + j) % 13 === 0) return
    const code = defaults.setup.four[c.lane]
    run.press(
      code,
      3000 + c.expected + Math.round(Math.sin((i + 2) * (j + 7)) * ((j % 6) + 1) * (4 + (i % 4))),
    )
    run.release(code)
  })
  return { ...run.finish(23000)!, timestamp: new Date(2026, 11, i + 1, 14).toISOString() }
}
test('review, filter, compare and export isolated sessions', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const open = () => page.getByRole('button', { name: 'Analytics' }).click()
  await open()
  await page.getByRole('button', { name: 'Open Performance Lab' }).click()
  await expect(page.getByRole('dialog', { name: 'Performance Lab' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.evaluate(
    ({ prefix, data }) => {
      data.forEach((s, i) => localStorage.setItem(prefix + i, JSON.stringify(s)))
      localStorage.setItem(prefix + 'broken', 'oops')
    },
    { prefix, data: Array.from({ length: 12 }, (_, i) => fixture(i)) },
  )
  await open()
  const lab = page.getByRole('dialog', { name: 'Analytics' })
  await expect(lab.getByRole('status')).toContainText('1 unreadable')
  await expect(lab.getByText(/Lowest observed/)).toBeVisible()
  await expect(lab.locator('.recharts-line-dot')).toHaveCount(4)
  await page.evaluate((p) => localStorage.removeItem(p + 'broken'), prefix)
  await lab.getByRole('button', { name: 'Close' }).click()
  await open()
  await expect(lab.locator('.recharts-line-dot')).toHaveCount(4)
  await page.screenshot({
    path: 'test-results/analytics.png',
    style:
      "body:after{content:'Synthetic test data';position:fixed;top:0;left:0;background:#121822;color:#ffc777;padding:4px;z-index:99999} .a-head:after{content:'Synthetic test data';color:#ffc777;order:-1;}",
  })
  await lab.getByLabel('Pitch metric').selectOption('accuracy')
  await lab.getByRole('button', { name: 'Each run' }).click()
  await lab.getByLabel('Pitch metric').selectOption('sd')
  await expect(lab.locator('.recharts-scatter-symbol')).toHaveCount(12)
  await lab.getByText('Compare', { exact: true }).click()
  await lab.getByLabel('Run A', { exact: false }).first().selectOption('2')
  await expect(
    lab.getByText('Mean signed error', { exact: false }).or(lab.getByText('Signed mean')),
  ).toBeVisible()
  await lab.getByText('History', { exact: true }).click()
  await expect(lab.locator('tbody tr')).toHaveCount(12)
  await lab.locator('summary').click()
  await lab.getByLabel('Pitch', { exact: true }).selectOption('17°')
  await expect(lab.locator('tbody tr')).toHaveCount(3)
  for (const format of ['json', 'summary', 'raw']) {
    await lab.getByLabel('Export format').selectOption(format)
    const download = page.waitForEvent('download')
    await lab.getByRole('button', { name: 'Export' }).click()
    const body = readFileSync(await (await download).path(), 'utf8')
    if (format === 'json') expect(JSON.parse(body).sessions).toHaveLength(3)
    else expect(body.split('\r\n')).toHaveLength(format === 'raw' ? 109 : 4)
  }
  await lab.getByLabel('From').fill('2027-01-01')
  await expect(lab.getByText('No matching runs')).toBeVisible()
  await lab.getByText('Show all runs').click()
  await lab.getByText('Overview', { exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await lab.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(errors).toEqual([])
})
test('offline analytics opens without fixtures', async ({ page }) => {
  await page.goto(pathToFileURL(resolve('offline/index.html')).href)
  await page.getByRole('button', { name: 'Analytics' }).click()
  await expect(page.getByText('Your first run starts here')).toBeVisible()
})
