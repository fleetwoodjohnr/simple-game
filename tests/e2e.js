import { chromium } from 'playwright'
import { serve } from '../server/index.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dir = mkdtempSync(join(tmpdir(), 'simple-games-test-'))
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
const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } })
// Generous: software-rendered WebGL is slow on busy CI machines.
ctx.setDefaultTimeout(20000)
const errors = []
ctx.on('page', (page) => {
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    if (!req.url().startsWith(server.url)) errors.push(req.url())
  })
})
const host = await ctx.newPage()
const button = (name, page = host) => page.getByRole('button', { name, exact: true })
const hit = (name, page) => button(name, page).click()
async function exit() {
  await hit('Save & exit')
  await host.getByRole('dialog').getByText('Save & exit').click()
  await host.getByText('Choose a game').waitFor()
}
try {
  await host.goto(server.url)
  await host.getByText('Choose a game').waitFor()
  for (const width of [320, 768, 1024, 1440]) {
    await host.setViewportSize({ width, height: 820 })
    assert.ok(await host.evaluate(() => document.body.scrollWidth <= innerWidth))
  }
  await hit('How to play Hearts')
  await host.keyboard.press('Escape')
  await hit('Play Hearts')
  await host.getByLabel('Seat 2 type').selectOption('local')
  await host.getByLabel('Player 2 name').fill('Alice')
  await host.getByLabel('Player 2 name').press('Tab')
  await host.locator('[aria-label$=" difficulty"]').first().selectOption('hard')
  await hit('Start game')
  for (const who of ['Player 1', 'Alice']) {
    await host.getByText('Pass to ' + who).waitFor()
    assert.equal(await host.locator('.hand').count(), 0)
    await hit('Reveal hand')
    const cards = host.locator('.hand button')
    await cards.first().waitFor()
    assert.equal(await cards.count(), 13)
    for (const i of [0, 2, 4]) await cards.nth(i).press('Enter')
    await hit('Pass 3/3')
  }
  await exit()
  await hit('Resume')
  await hit('Resume game')
  await host.locator('.match').waitFor()
  await exit()
  console.log('Hearts pass-and-play and saved game passed')
  await hit('Play Spite & Malice')
  const guest = await ctx.newPage()
  await guest.goto(server.url)
  await hit('Player 1 · Change player name', guest)
  await guest.getByRole('textbox', { name: 'Player name' }).fill('Lina')
  await hit('Save name', guest)
  await hit('Join table', guest)
  await host.getByText('Lina').waitFor()
  await hit('Start game')
  await host.locator('.hand button').first().press('Enter')
  await host.locator('.personal .piles button').first().press('Enter')
  await guest.getByText(/Your turn/).waitFor()
  await guest.reload()
  await guest.getByText(/Your turn/).waitFor()
  await guest.locator('.hand button').first().press('Enter')
  await guest.locator('.personal .piles button').first().press('Enter')
  await host.getByText(/Your turn/).waitFor()
  await guest.close()
  await hit('Use CPU')
  await exit()
  console.log('Spite & Malice independent tabs, rejoin and CPU substitution passed')
  await hit('Play Harbor Exchange')
  await host.getByText('Choose boats').click()
  const boat = host.getByLabel('Player 1 boat')
  await boat.selectOption('4')
  await hit('Start game')
  await host.locator('.stage canvas').waitFor()
  assert.equal(await host.locator('.dock').count(), 40)
  await hit('Zoom in')
  await hit('Zoom out')
  await hit('Top view')
  await hit('Tilted view')
  for (const width of [320, 768, 1024, 1440]) {
    await host.setViewportSize({ width, height: 740 })
    // The canvas follows the window a frame later.
    await host.waitForFunction(() => document.body.scrollWidth <= innerWidth)
  }
  await host.getByText('All spaces').click()
  await host.locator('.dock').first().press('Enter')
  await host.getByRole('dialog').getByText('Player 1 · Cruiser').waitFor()
  await hit('Close dialog')
  // The space bar plays the main button.
  await host.locator('body').click({ position: { x: 5, y: 400 } })
  await host.keyboard.press('Space')
  await host
    .getByText(/Rolled/)
    .first()
    .waitFor()
  const action = host
    .locator('.playarea')
    .getByRole('button', { name: /^(Buy for \$\d+|Continue|End turn|Take extra roll)$/ })
  while (true) {
    const name = (await action.first().innerText()).trim()
    await hit(name)
    if (name === 'End turn' || name === 'Take extra roll') break
    await button(name).waitFor({ state: 'hidden' })
  }
  await exit()
  await host.locator('.tile').filter({ hasText: 'Harbor Exchange' }).getByText('Resume').click()
  await hit('Resume game')
  await host.locator('.stage canvas').waitFor()
  await exit()
  console.log('Harbor Exchange passed')

  await hit('Play Chess')
  await hit('Start game')
  await host.locator('.stage canvas').waitFor()
  await hit('2D board')
  await hit('e2 white pawn')
  await hit('e4 empty, can move here')
  // White's move and the CPU's reply.
  await host.waitForFunction(() => document.querySelectorAll('.moves span:not(:empty)').length === 2)
  await host.getByText('Your move').waitFor()
  await hit('3D board')
  await host.locator('.stage canvas').waitFor()
  await hit('Resign')
  await host.getByRole('dialog').getByRole('button', { name: 'Resign' }).click()
  await host.getByRole('heading', { name: / wins!$/ }).waitFor()
  await host.locator('.stage canvas').waitFor()
  await hit('Library')
  console.log('Chess against the CPU passed')

  await hit('Play Chess')
  await host.locator('[aria-label$=" difficulty"]').selectOption({ label: 'Very easy' })
  await host.getByLabel('Assist mode').selectOption({ label: 'Moves and strategy' })
  await hit('Start game')
  const ideas = host.locator('.coach button')
  await ideas.first().waitFor()
  await hit('2D board')
  await button('e2 white pawn, suggested').waitFor()
  await ideas.nth(1).click()
  await hit('d2 white pawn, suggested')
  await hit('d4 empty, can move here, suggested')
  // New advice follows the CPU's reply.
  await host.waitForFunction(() => document.querySelectorAll('.moves span:not(:empty)').length === 2)
  await ideas.first().waitFor()
  assert.equal(await host.locator('.flatboard .hint').count(), 2)
  assert.ok(await host.locator('.coach li').count())
  for (const width of [320, 768, 1280]) {
    await host.setViewportSize({ width, height: 820 })
    await host.waitForFunction(() => document.body.scrollWidth <= innerWidth)
  }
  await hit('3D board')
  await host.locator('.stage canvas').waitFor()
  await exit()
  await host.locator('.tile').filter({ hasText: 'Chess' }).getByText('Resume').click()
  await hit('Resume game')
  await ideas.first().waitFor()
  await exit()
  console.log('Chess assist mode passed')

  await hit('Learn chess')
  await host.getByRole('button', { name: 'Knight', exact: true }).click()
  await hit('2D board')
  await hit('d3 white knight')
  await hit('c5 black pawn, can move here')
  await host.getByText('Well jumped').waitFor()
  await host.getByRole('button', { name: 'Italian Game' }).click()
  await hit('Next move')
  await host.getByText('King’s pawn.').waitFor()
  await host.getByRole('button', { name: 'Promotion', exact: true }).click()
  await hit('e7 white pawn')
  await hit('e8 empty, can move here')
  await host.getByRole('dialog').getByRole('button', { name: 'queen' }).click()
  await host.getByText('A new queen').waitFor()
  for (const width of [320, 768, 1440]) {
    await host.setViewportSize({ width, height: 740 })
    await host.waitForFunction(() => document.body.scrollWidth <= innerWidth)
  }
  assert.deepEqual(errors, [])
  console.log('Learn chess and offline assets passed')

  await host.goto(server.url)
  await hit('Local multiplayer')
  await host.getByLabel('Let phones join').click()
  const address = await host.locator('.url code').textContent()
  assert.match(address, /^http:\/\/simple-games\.local:\d+$/)
  await hit('Close dialog')
  const pocket = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const phone = await pocket.newPage()
  phone.setDefaultTimeout(20000)
  phone.on('pageerror', (err) => errors.push(err.message))
  await phone.goto(address)
  await phone.getByText('Waiting for the host').waitFor()
  assert.equal(await phone.locator('.tile').count(), 0)
  await hit('New Hearts game')
  await hit('Set up new game')
  await hit('Join table', phone)
  await phone.getByText('You’re seated').waitFor()
  await hit('Start game')
  for (const i of [0, 1, 2]) await phone.locator('.hand button').nth(i).tap()
  await button('Pass 3/3', phone).tap()
  await phone.getByText('Waiting for passes').waitFor()
  assert.ok(await phone.evaluate(() => document.body.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Phone joining by name passed')
} finally {
  await browser.close()
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
