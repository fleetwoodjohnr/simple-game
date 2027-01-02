import { chromium } from 'playwright'
import { serve } from '../server/index.js'
import { mkdtempSync, rmSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'sg-checkers-'))
// Stands in for the firewall and mDNS, so this never prompts or announces anything.
const network = {
  ports: [0],
  announce: () => () => {},
  addressFor: async () => '127.0.0.1',
  firewall: async () => null,
  allow: async () => {},
  disallow: async () => {}
}
const server = await serve(dir, 0, { pace: 100, network })
const browser = await chromium.launch({
  args: ['--host-resolver-rules=MAP simple-games.local 127.0.0.1']
})
const errors = []
async function visit(url, options) {
  const page = await (await browser.newContext(options)).newPage()
  // Generous: software-rendered WebGL is slow on busy CI machines.
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
  await page.goto(url)
  return page
}
const host = await visit(server.url, { viewport: { width: 1280, height: 820 } })
const button = (name, page = host) => page.getByRole('button', { name, exact: true })
const hit = (name, page) => button(name, page).click()
const fits = (page) => page.waitForFunction(() => document.body.scrollWidth <= innerWidth)
const ideas = (page) => page.locator('.coach button')
const turn = (page) => page.getByText('Your move', { exact: true }).waitFor()
// Select a piece, unless it is already held for another jump, and then its square.
async function move(page, from, to) {
  if (!(await page.locator('.flatboard .selected').count()))
    await page.getByRole('button', { name: new RegExp('^' + from + ' (black|white) ') }).press('Enter')
  await page.getByRole('button', { name: new RegExp('^' + to + ' empty, can move here') }).press('Enter')
}
async function exit() {
  await hit('Save & exit')
  await host.getByRole('dialog').getByText('Save & exit').click()
  await host.getByText('Choose a game').waitFor()
}
try {
  for (const width of [320, 768, 1024, 1100, 1280, 1440]) {
    await host.setViewportSize({ width, height: 820 })
    await fits(host)
  }
  await host.setViewportSize({ width: 1280, height: 820 })
  await hit('Play Checkers')
  await host.locator('[aria-label$=" difficulty"]').selectOption({ label: 'Very easy' })
  await host.getByLabel('Assist mode').selectOption({ label: 'Moves and strategy' })
  await hit('Start game')
  await host.locator('.stage canvas').waitFor()
  await hit('2D board')
  // Follow the coach's first idea each time until the CPU has lost a piece.
  for (let n = 0; n < 40 && !(await host.locator('.taken svg').count()); n++) {
    await ideas(host).first().waitFor()
    assert.equal(await host.locator('.flatboard .hint').count(), 2)
    const [from, to] = (await ideas(host).first().locator('b').innerText()).split(/[-x]/)
    await move(host, from, to)
    await host.locator('.flatboard .hint').first().waitFor({ state: 'detached' })
  }
  assert.ok(await host.locator('.taken svg').count())
  await ideas(host).first().waitFor()
  assert.ok(await host.locator('.coach li').count())
  for (const width of [320, 768, 1280]) {
    await host.setViewportSize({ width, height: 820 })
    await fits(host)
  }
  await hit('3D board')
  await host.locator('.stage canvas').waitFor()
  const moves = await host.locator('.moves').innerText()
  await exit()
  await hit('Resume')
  await hit('Resume game')
  await ideas(host).first().waitFor()
  assert.equal(await host.locator('.moves').innerText(), moves)
  await exit()
  console.log('Checkers against the CPU with assist mode, resumed and on both boards passed')

  await hit('Local multiplayer')
  await host.getByLabel('Let phones join').click()
  const address = await host.locator('.url code').textContent()
  assert.match(address, /^http:\/\/simple-games\.local:\d+$/)
  await hit('Close dialog')
  const phone = await visit(address, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  })
  await phone.getByText('Waiting for the host').waitFor()
  await hit('New Checkers game')
  await hit('Set up new game')
  await host.getByLabel('Assist mode').selectOption({ label: 'Moves and strategy' })
  await host.getByLabel('Jumps are optional').click()
  await button('Join table', phone).tap()
  await phone.getByText('You’re seated').waitFor()
  await hit('Start game')
  await hit('2D board')
  // The phone starts on the flat board and gets its own advice.
  for (const [page, from, to] of [
    [host, 'b6', 'a5'],
    [phone, 'a3', 'b4'],
    [host, 'c7', 'b6'],
    [phone, 'b4', 'c5'],
    [host, 'b6', 'd4']
  ]) {
    await turn(page)
    await move(page, from, to)
  }
  await turn(phone)
  assert.equal(await phone.locator('.stage').count(), 0)
  await ideas(phone).first().waitFor()
  await fits(phone)
  await phone.getByRole('button', { name: /^c3 white checker/ }).tap()
  await phone.getByRole('button', { name: /^e5 empty, can move here/ }).tap()
  // Its piece stays selected for the next jump, which it may decline under this rule.
  await phone.getByText('Jump again or end your turn').waitFor()
  await phone.locator('.flatboard .selected').waitFor()
  // Locking a phone or losing Wi-Fi drops the page; it returns to the same seat, mid-jump.
  await phone.reload()
  await button('End turn', phone).tap()
  await turn(host)
  await phone.getByText('Player 1 is thinking…').waitFor()
  assert.equal(await phone.locator('.moves span:not(:empty)').last().innerText(), 'c3xe5')
  await button('3D board', phone).tap()
  await phone.locator('.stage canvas').waitFor()
  await fits(phone)
  await hit('Resign')
  await host.getByRole('dialog').getByRole('button', { name: 'Resign' }).click()
  await phone.getByRole('heading', { name: 'Player 2 wins!' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Checkers with a phone at simple-games.local passed')
} finally {
  await browser.close()
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
