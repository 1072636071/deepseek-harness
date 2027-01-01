/**
 * Task fix regression: on a touch (coarse-pointer) device, one continuous
 * gesture over the sidebar list must reach the last Session row instead of
 * latching on the outer sidebar viewport and stopping there.
 */
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { expect, it } from 'vitest'
import { launchWebScaffold, seedSession, watchConsole } from './scaffold.ts'

const SEED = new URL('../../../snapshots/web/seeded-history/session.v3.jsonl', import.meta.url)

/** CDP touch input so the gesture runs through the browser's real touch pipeline. */
async function touchSwipe(page: import('playwright').Page, fromY: number, toY: number, steps = 40): Promise<void> {
  const client = await page.context().newCDPSession(page)
  try {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: fromY }] })
    for (let i = 1; i <= steps; i++) {
      const y = fromY + (toY - fromY) * (i / steps)
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y }] })
      await new Promise(resolve => setTimeout(resolve, 8))
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } finally {
    await client.detach()
  }
}

it('reaches the last Session row in one touch gesture on a phone viewport', async () => {
  const scaffold = await launchWebScaffold({})
  try {
    const workspace = await scaffold.ctx.workspaceRegistry.create(scaffold.workspaceCwd)
    const seed = await readFile(SEED, 'utf8')
    for (let i = 0; i < 40; i++) {
      const sessionId = await seedSession(scaffold, seed, `session-${String(i).padStart(8, '0')}-5555-4555-8555-555555555555`)
      await workspace.attachSession(sessionId)
      await scaffold.ctx.sessionController.rename({ sessionId, title: `Touch scroll ${i}` })
    }
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'en-US' })
      const consoleTripwire = watchConsole(page)
      await page.goto(scaffold.authenticatedUrl)
      const opener = page.getByRole('button', { name: 'Open sidebar', exact: true })
      await opener.waitFor()
      await opener.tap()
      await page.getByRole('dialog', { name: 'Navigation', exact: true }).waitFor()
      for (let i = 0; i < 12; i++) {
        const more = page.locator('[data-sidebar-list-area] [data-row-key^="overflow:"]')
        if (await more.count() === 0) break
        await more.first().tap()
        await new Promise(resolve => setTimeout(resolve, 250))
      }
      // A coarse pointer keeps the seat scrollable even while the sidebar viewport can scroll.
      expect(await page.locator('[data-sidebar-list-area]').evaluate(el => getComputedStyle(el).overflowY)).toBe('auto')
      const geometry = async () => page.evaluate(() => {
        const viewport = document.querySelector<HTMLElement>('[data-sidebar-scrollport]')!
        const seat = document.querySelector<HTMLElement>('[data-sidebar-list-area]')!
        const rows = seat.querySelectorAll<HTMLElement>('[data-row-key^="session"]')
        const last = rows[rows.length - 1]!
        const lastRect = last.getBoundingClientRect()
        return {
          rows: rows.length,
          seatOverflow: Math.round(seat.scrollHeight - seat.clientHeight),
          seatTop: Math.round(seat.scrollTop),
          lastRowBottom: lastRect.bottom,
          seatBottom: seat.getBoundingClientRect().bottom,
          visibleHeight: window.innerHeight,
          viewportMax: viewport.scrollHeight - viewport.clientHeight,
        }
      })
      const before = await geometry()
      expect(before.seatOverflow, 'the seeded rows must overflow the seat').toBeGreaterThan(0)
      await touchSwipe(page, 760, 240)
      await new Promise(resolve => setTimeout(resolve, 700))
      const after = await geometry()
      expect(after.rows).toBe(before.rows)
      expect(after.seatTop, 'one gesture scrolls the seat to its own end').toBe(before.seatOverflow)
      expect(after.lastRowBottom, 'the last row is inside the seat').toBeLessThanOrEqual(after.seatBottom + 1)
      expect(after.lastRowBottom, 'the last row is inside the visible viewport').toBeLessThanOrEqual(after.visibleHeight)
      expect(consoleTripwire.warnings).toEqual([])
      expect(consoleTripwire.pageErrors).toEqual([])
    } finally {
      await browser.close()
    }
  } finally {
    await scaffold.close()
  }
}, 180_000)
