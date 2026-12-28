import { test, expect } from '@playwright/test'
import { pattern, presets, prefix } from '../src/timing'
import { initial } from '../src/setup'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
test('lab confirmation, escape, focus loss, full run and reload', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const lab = page.getByRole('button', { name: 'Performance Lab' })
  await lab.click()
  const check = page.getByRole('checkbox')
  const start = page.getByRole('button', { name: /Start run/ })
  await expect(start).toBeDisabled()
  await page.screenshot({ path: 'test-results/lab.png' })
  await check.check()
  await page.getByLabel('pitch °').fill('9')
  const guide = page.getByRole('button', { name: 'What it does & how it works' })
  await guide.click()
  await expect(page.getByText(/Set your real keyboard to 9°/)).toBeVisible()
  await page.screenshot({ path: 'test-results/lab-guide.png' })
  await expect(check).not.toBeChecked()
  await check.check()
  await start.click()
  await page.keyboard.press('Escape')
  await expect(check).not.toBeChecked()
  await check.check()
  await start.click()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('interrupted')
  const sessions = () =>
    page.evaluate(
      (p) =>
        Object.keys(localStorage)
          .filter((k) => k.startsWith(p))
          .map((k) => JSON.parse(localStorage.getItem(k)!)),
      prefix,
    )
  expect(await sessions()).toHaveLength(0)
  await page.getByLabel('Duration (s)').fill('5')
  await page.getByLabel('Cues').fill('8')
  await check.check()
  await start.click()
  await expect(page.locator('.running')).toBeVisible()
  const cues = pattern({ ...presets.Standard, seconds: 5, count: 8 })
  await page.waitForTimeout(2250)
  await page.screenshot({ path: 'test-results/track.png' })
  await page.waitForFunction(
    () =>
      document.querySelector('.note')?.getAttribute('style')?.includes('top') &&
      parseFloat((document.querySelector('.note') as HTMLElement).style.top) > 76,
    null,
    { timeout: 3000 },
  )
  await page.keyboard.press(initial.four[cues[0].lane])
  await expect(page.getByText('Last completed run')).toBeVisible({ timeout: 8000 })
  const records = await sessions()
  expect(records).toHaveLength(1)
  expect(records[0].cues[0].actual).not.toBeNull()
  expect(records[0].physical.pitch).toBe(9)
  expect(records[0].profile.angles.pitch).toBe(17)
  await page.reload()
  await lab.click()
  await expect(page.getByText('Last completed run')).toBeVisible()
  await page.getByRole('button', { name: 'Reuse last pattern' }).click()
  await expect(page.getByLabel('Duration (s)')).toHaveValue('5')
  await expect(page.getByLabel('Cues')).toHaveValue('8')
  await expect(start).toBeDisabled()
  expect(errors).toEqual([])
})
test('offline lab opens at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(pathToFileURL(resolve('offline/index.html')).href)
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('button', { name: 'Performance Lab' }).click()
  const lab = page.getByRole('dialog')
  await expect(lab).toBeVisible()
  const guide = lab.getByRole('button', { name: 'What it does & how it works' })
  await guide.click()
  await expect(lab.getByText(/Tilt17 can’t detect/)).toBeVisible()
  await expect(lab.getByText(/close the Lab/)).toBeVisible()
  expect(await lab.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await guide.click()
  await expect(lab.getByText(/Adjust your real keyboard/)).toBeVisible()
  expect(await lab.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})
