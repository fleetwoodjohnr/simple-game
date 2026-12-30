import { chromium } from 'playwright'
import { serve } from '../server/index.js'
import { saves } from '../server/saves.js'
import { create } from '../server/harbor.js'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir = mkdtempSync(join(tmpdir(), 'sg-trades-'))
const room = {
  id: 'harbor',
  seats: [
    { kind: 'local', name: 'Mira', token: 2 },
    { kind: 'guest', name: 'Lina', token: 1 }
  ]
}
room.game = create(room)
const s = room.game.state
for (const i of [1, 3, 5]) s.lots[i].owner = 0
s.lots[15].owner = 1
s.phase = 'buy'
s.dice = [2, 3]
s.rollId = 1
s.players[0].pos = 6
s.round = 6
s.pot = 325
saves(dir).save(room)
const server = await serve(dir)
const browser = await chromium.launch()
const host = await browser.newPage()
const guest = await browser.newPage()
const errors = []
for (const page of [host, guest]) {
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
}
const hit = (name, page = host) => page.getByRole('button', { name, exact: true }).click()
try {
  await host.goto(server.url)
  await hit('Resume')
  await guest.goto(server.url)
  await hit('Join table', guest)
  await hit('Resume game')
  await hit('Pass')
  // Anyone can look at any captain's properties, whoever's turn it is.
  await hit('Properties', guest)
  await guest.getByRole('dialog').getByRole('button', { name: 'Mira' }).click()
  await guest.getByRole('dialog').getByText('Net Loft').waitFor()
  await hit('Done', guest)
  await hit('Properties')
  await host.getByText('Build house · $50').first().click()
  await host.getByText('Sell house · +$25').click()
  await host.getByText('Mortgage · +$30').first().click()
  await hit('Redeem · $33')
  await hit('Done')
  await hit('Trade')
  await host.getByLabel('Reef Line', { exact: true }).check()
  await host.getByLabel('Bay Line', { exact: true }).check()
  await host.locator('[name=giveCash]').fill('10')
  await hit('Send offer')
  await hit('Accept', guest)
  await host
    .getByText(/Lina accepted/)
    .first()
    .waitFor()
  for (const page of [host, guest]) {
    const slip = await page.locator('.slip').innerText()
    assert.match(slip.replace(/\s+/g, ' '), /Mira Lina \$10 trade/)
    assert.equal(await page.locator('.captain .loss').innerText(), '−$10')
    assert.equal(await page.locator('.captain .gain').innerText(), '+$10')
  }
  await hit('End turn')
  await guest.getByRole('button', { name: 'Roll dice' }).waitFor()
  const data = JSON.parse(readFileSync(join(dir, 'harbor.json'))).state
  assert.equal(data.players[1].cash, 1510)
  assert.equal(data.players[0].cash, 1462)
  assert.deepEqual([data.lots[5].owner, data.lots[15].owner, data.lots[6].owner], [1, 0, -1])
  assert.deepEqual(errors, [])
  console.log(
    'Two browser sessions verified resume, passing on a site, viewing properties, building, sale, mortgage, redemption, a cash + ferry trade and the next turn.'
  )
} finally {
  await browser.close()
  server.close()
  rmSync(dir, { recursive: true })
}
