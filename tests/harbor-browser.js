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
for (const i of [1, 2, 4, 5]) s.lots[i].owner = 0
s.lots[15].owner = 1
s.phase = 'manage'
s.dice = [2, 3]
s.rollId = 1
s.players[0].pos = 5
s.round = 6
s.pot = 325
saves(dir).save(room)
const server = await serve(dir)
const browser = await chromium.launch()
const host = await browser.newPage()
const guest = await browser.newPage()
const errors = []
for (const page of [host, guest]) {
  page.setDefaultTimeout(3000)
  page.on('pageerror', (e) => errors.push(e.message))
}
const hit = (name, page = host) => page.getByRole('button', { name, exact: true }).click()
try {
  await host.goto(server.url)
  await hit('Resume')
  await guest.goto(server.url)
  await hit('Join table', guest)
  await hit('Resume game')
  await hit('Manage')
  await host.getByText('Build · $50').first().click()
  await host.getByText('Sell level · $25').click()
  await hit('Mortgage · $50')
  await hit('Redeem · $55')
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
  await hit('End turn')
  await guest.getByRole('button', { name: 'Roll dice' }).waitFor()
  const data = JSON.parse(readFileSync(join(dir, 'harbor.json'))).state
  assert.equal(data.players[1].cash, 910)
  assert.equal(data.players[0].cash, 836)
  assert.deepEqual([data.lots[5].owner, data.lots[15].owner], [1, 0])
  assert.deepEqual(errors, [])
  console.log(
    'Two browser sessions verified resume, building, sale, mortgage, redemption, a cash + ferry trade and the next turn.'
  )
} finally {
  await browser.close()
  server.close()
  rmSync(dir, { recursive: true })
}
