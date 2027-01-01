import { chromium } from 'playwright'
import { serve } from '../server/index.js'
import { covers, squareName } from '../server/seabattle.js'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'sg-sea-'))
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
const saved = () => JSON.parse(readFileSync(join(dir, 'seabattle.json'), 'utf8')).state
const ready = (page) => page.getByText(/^Your turn to fire/).waitFor()
const squares = (page) => page.locator('.chart .seagrid button')
const fits = (page) => page.waitForFunction(() => document.body.scrollWidth <= innerWidth)
// Squares of one side's fleet, or the open water around it.
const ships = (seat) => saved().fleets[seat].flatMap((ship, k) => covers(k, ship))
const water = (seat) =>
  Array.from({ length: 100 }, (_, at) => at).filter((at) => !ships(seat).includes(at))
try {
  await hit('Play Sea Battle')
  await host.getByLabel('Firing').selectOption({ label: 'Fire again after a hit' })
  await hit('Start game')
  await host.locator('.stage canvas').waitFor()
  await hit('2D board')
  // Move the destroyer by keyboard, then turn it. It always ends up somewhere legal.
  await host.getByRole('button', { name: 'Destroyer 2' }).press('Enter')
  const goal = (
    await host
      .locator('.chart')
      .getByRole('button', { name: 'open water' })
      .nth(40)
      .getAttribute('aria-label')
  ).split(' ')[0]
  await button(goal + ' open water').press('Enter')
  await button(goal + ' Destroyer').waitFor()
  await hit('Rotate')
  assert.equal(await host.getByRole('button', { name: /^[A-J]\d+ Destroyer$/ }).count(), 2)
  await hit('Shuffle')
  assert.equal(await host.locator('.chart').getByRole('button', { name: 'open water' }).count(), 83)
  await hit('Ready')
  await ready(host)
  assert.equal(saved().fleets.length, 2)
  // A hit keeps the turn under this rule, then a miss passes it on.
  const [first, second] = ships(1)
  await squares(host).nth(first).press('Enter')
  await host.getByText(`You hit a ship at ${squareName(first)}.`).waitFor()
  await ready(host)
  for (const width of [320, 768, 1024, 1440]) {
    await host.setViewportSize({ width, height: 820 })
    await fits(host)
  }
  await hit('Save & exit')
  await host.getByRole('dialog').getByText('Save & exit').click()
  for (const width of [1100, 1280]) {
    await host.setViewportSize({ width, height: 820 })
    // The saved-game buttons keep their labels inside a narrow tile.
    assert.ok(await button('Resume').evaluate((b) => b.scrollWidth <= b.clientWidth), 'at ' + width)
  }
  await hit('Resume')
  await hit('Resume game')
  await ready(host)
  await hit('3D board')
  await host.locator('.stage canvas').waitFor()
  await fits(host)
  await hit('2D board')
  await squares(host).nth(second).click()
  await host.getByText(`You hit a ship at ${squareName(second)}.`).waitFor()
  await squares(host)
    .nth(water(1).find((at) => !saved().shots[0].includes(at)))
    .click()
  await host.getByRole('heading', { name: 'Your waters' }).waitFor()
  await ready(host)
  await hit('Save & exit')
  await host.getByRole('dialog').getByText('Save & exit').click()
  console.log('Sea Battle against the CPU, by keyboard, resumed and on both boards passed')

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
  await hit('New Sea Battle game')
  await hit('Set up new game')
  await button('Join table', phone).tap()
  await phone.getByText('You’re seated').waitFor()
  await hit('Start game')
  // Phones start on the flat board.
  await phone.getByText('Place your ships').waitFor()
  assert.equal(await phone.locator('.stage').count(), 0)
  await button('Shuffle', phone).tap()
  await button('Ready', phone).tap()
  await phone.getByText('Waiting for Player 1 to place ships…').waitFor()
  await hit('Ready')
  await host.getByText(/^(Your turn to fire|.* is taking aim…)$/).waitFor()
  if (saved().turn === 0) {
    await ready(host)
    await squares(host).nth(water(1)[0]).click()
  }
  await ready(phone)
  await fits(phone)
  // The phone sees none of the host's ships.
  assert.equal(await phone.locator('.chart .ship').count(), 0)
  assert.equal(await phone.locator('figure .ship').count(), 5)
  // The first tap only aims. Another square moves the aim, and the button fires.
  const target = ships(0)[0]
  await squares(phone).nth(water(0)[0]).tap()
  await squares(phone).nth(target).tap()
  assert.deepEqual(saved().shots[1], [])
  await button('Fire at ' + squareName(target), phone).tap()
  await phone.getByText(`You hit a ship at ${squareName(target)}.`).waitFor()
  await host.getByText(`Player 2 hit a ship at ${squareName(target)}.`).waitFor()
  await host.locator('.seagrid .hit').waitFor()
  await ready(host)
  await squares(host).nth(water(1)[1]).click()
  await ready(phone)
  // Locking a phone or losing Wi-Fi drops the page; it returns to the same seat and fleet.
  await phone.reload()
  await ready(phone)
  assert.equal(await phone.locator('figure .ship').count(), 5)
  const next = water(0)[0]
  await squares(phone).nth(next).tap()
  await squares(phone).nth(next).tap()
  await host.getByText(`Player 2 missed at ${squareName(next)}.`).waitFor()
  await button('3D board', phone).tap()
  await phone.locator('.stage canvas').waitFor()
  await fits(phone)
  assert.deepEqual(errors, [])
  console.log('Sea Battle with a phone at simple-games.local passed')
} finally {
  await browser.close()
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
