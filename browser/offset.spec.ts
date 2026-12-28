import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
for (const shift of [40, -40])
  test(`offline audio scores ${shift} ms taps and releases playback`, async ({ page }) => {
    await page.addInitScript((delay: number) => {
      const start = AudioBufferSourceNode.prototype.start
      let i = 0
      AudioBufferSourceNode.prototype.start = function (when = 0) {
        const audio = this.context as AudioContext
        start.call(this, when)
        if (!this.buffer?.getChannelData(0).some((v) => v !== 0)) throw Error('Empty click')
        if (++i <= 24) {
          const timer = setInterval(() => {
            const t = audio.getOutputTimestamp()
            if (audio.state === 'closed') {
              clearInterval(timer)
              return
            }
            if (
              t.contextTime &&
              t.performanceTime &&
              t.contextTime * 1000 + performance.now() - t.performanceTime >= when * 1000 + delay
            ) {
              clearInterval(timer)
              if (delay < 0)
                document
                  .querySelector('.tap-pad')
                  ?.dispatchEvent(
                    new PointerEvent('pointerdown', { isPrimary: true, button: 0, bubbles: true }),
                  )
              else {
                for (let k = 0; k < 2; k++)
                  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
              }
            }
          }, 5)
        }
      }
    }, shift)
    await page.goto(pathToFileURL(resolve('offline/index.html')).href)
    await page.getByRole('button', { name: 'Audio Offset' }).click()
    if (shift > 0) await page.screenshot({ path: 'test-results/offset.png' })
    await page.getByText('Start audio test').click()
    for (const second of [3, 2, 1]) {
      await expect(page.getByText(`Get ready · ${second}`)).toBeVisible()
    }
    await expect(page.getByText(/Warm-up/)).toBeVisible()
    await expect(page.getByText('Median tap offset')).toBeVisible({ timeout: 18000 })
    await expect(page.getByText('20 / 20 matched')).toBeVisible()
    await expect(page.getByText(shift > 0 ? /Late · The click/ : /Early · Your tap/)).toBeVisible()
    await expect(page.getByText(`Total taps · ${shift > 0 ? 40 : 20}`)).toBeVisible()
    await expect(page.getByText(`${shift > 0 ? 20 : 0} unmatched`)).toBeVisible()
    const value = Number((await page.locator('.beat-card strong').innerText()).split(' ')[0])
    expect(value).toBeGreaterThan(shift - 10)
    expect(value).toBeLessThan(shift + 25)
    await page.getByText('Test again').click()
    await expect(page.getByText('Get ready · 3')).toBeVisible()
    await page.getByText('Stop test').click()
    await expect(page.getByText('Test stopped.')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
test('mobile offset interrupts on focus loss', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('button', { name: 'Audio Offset' }).click()
  expect(await page.locator('.offset').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
  await page.getByText('Start audio test').click()
  await expect(page.getByText(/Warm-up/)).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText(/Test interrupted/)).toBeVisible()
})
test('unavailable output clock gives no estimate', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(AudioContext.prototype, 'getOutputTimestamp', { value: undefined }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Audio Offset' }).click()
  await page.getByText('Start audio test').click()
  await expect(page.getByText(/Audio timing unavailable/)).toBeVisible()
  await expect(page.locator('.beat-card strong')).toHaveCount(0)
})
