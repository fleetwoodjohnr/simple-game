import { chromium } from 'playwright'
import { serve } from '../server/index.js'
import { mkdtempSync, rmSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'sg-chess-'))
const server = await serve(dir, 0, { pace: 100 })
const browser = await chromium.launch()
const errors = []
const page = await (await browser.newContext({ viewport: { width: 1280, height: 820 } })).newPage()
// Generous: software-rendered WebGL is slow on busy CI machines.
page.setDefaultTimeout(20000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
const button = (name) => page.getByRole('button', { name, exact: true })
const hit = (name) => button(name).click()
const verdict = page.locator('.verdict')
const played = (n) =>
  page.waitForFunction((n) => document.querySelectorAll('.moves span:not(:empty)').length === n, n)
async function move(from, to) {
  await page.getByRole('button', { name: new RegExp('^' + from + ' (black|white) ') }).press('Enter')
  await page.getByRole('button', { name: new RegExp('^' + to + ' .*can move here') }).press('Enter')
}
async function fits() {
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 820 })
    await page.waitForFunction(() => document.body.scrollWidth <= innerWidth)
  }
}
try {
  await page.goto(server.url)
  await hit('Play the coach')
  assert.equal(await page.getByLabel('Assist mode').inputValue(), '2')
  await page.locator('[aria-label$=" difficulty"]').selectOption({ label: 'Very easy' })
  await hit('Start game')
  await hit('2D board')
  await verdict.getByText('Make a move').waitFor()
  assert.ok(await button('Take back').isDisabled())
  // Nothing is suggested until you ask.
  assert.equal(await page.locator('.coach, .flatboard .hint').count(), 0)
  await hit('Show hint')
  await page.locator('.coach button').first().waitFor()
  assert.equal(await page.locator('.flatboard .hint').count(), 2)
  await move('e2', 'e4')
  await verdict.getByText('e4 · Book move').waitFor()
  await played(2)
  // The grade stays up once the CPU has replied, and the hint is gone.
  await page.getByText('Your move', { exact: true }).waitFor()
  await verdict.getByText('e4 · Book move').waitFor()
  assert.equal(await page.locator('.coach').count(), 0)
  await fits()
  await hit('Take back')
  await verdict.getByText('Make a move').waitFor()
  await played(0)
  await button('e2 white pawn').waitFor()
  await move('d2', 'd4')
  await verdict.getByText('d4 · Book move').waitFor()
  await played(2)
  await hit('Save & exit')
  await page.getByRole('dialog').getByText('Save & exit').click()
  // The saved game is protected, and the coach still comes along once you confirm.
  await hit('Play the coach')
  await hit('Set up new game')
  assert.equal(await page.getByLabel('Assist mode').inputValue(), '2')
  console.log('Chess coach passed')

  await page.getByLabel('Seat 2 type').selectOption('local')
  await hit('Start game')
  const line = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7']
  for (const [i, m] of line.entries()) {
    await move(m.slice(0, 2), m.slice(2))
    await played(i + 1)
    if (m === 'g8f6') {
      await verdict.getByText('Nf6 · Blunder').waitFor()
      await verdict.getByText('It allows Qxf7#. Checkmate!').waitFor()
      // Between people, moves stand.
      assert.equal(await button('Take back').count(), 0)
    }
  }
  await hit('Game recap')
  await page.locator('.gradecount').waitFor()
  await verdict.getByText('Qxf7# · Best move').waitFor()
  assert.equal(await page.locator('.recap .moves button .mark').count(), 7)
  await hit('Next mistake')
  await verdict.getByText('Nf6 · Blunder').waitFor()
  await button('f6 black knight').waitFor()
  await hit('Show better')
  // Back to the position before the blunder, with the better move framed.
  await button('g8 black knight').waitFor()
  assert.equal(await page.locator('.flatboard .hint').count(), 2)
  await hit('Show played')
  await button('Back one').click()
  await verdict.getByText(/Qh5 · /).waitFor()
  await page.getByText(/You allowed a forced checkmate once/).waitFor()
  await hit('See 3… Nf6')
  await verdict.getByText('Nf6 · Blunder').waitFor()
  for (let i = 0; i < 6; i++) await hit('Back one')
  await verdict.getByText('The starting position.').waitFor()
  assert.ok(await button('Back one').isDisabled())
  await hit('3D board')
  await page.locator('.stage canvas').waitFor()
  await fits()
  await hit('Back')
  await hit('Game recap')
  await hit('Library')
  await button('Play the coach').waitFor()
  assert.deepEqual(errors, [])
  console.log('Chess recap passed')
} finally {
  await browser.close()
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
