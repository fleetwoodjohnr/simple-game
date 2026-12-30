import { _electron as electron } from 'playwright'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = mkdtempSync(join(tmpdir(), 'simple-games-desktop-'))
const launch = () =>
  electron.launch({
    executablePath: process.env.GAMES_EXECUTABLE,
    args: ['--user-data-dir=' + dir, ...(process.env.GAMES_EXECUTABLE ? [] : ['.'])],
    timeout: 18000
  })
let app
try {
  app = await launch()
  const page = await app.firstWindow()
  page.setDefaultTimeout(7000)
  const button = (name, p = page) => p.getByRole('button', { name, exact: true })
  await button('Updates').click()
  const version = await app.evaluate(({ app }) => app.getVersion())
  await page
    .getByRole('dialog')
    .getByText('Simple Games ' + version)
    .waitFor()
  const toggle = page.getByRole('checkbox', { name: 'Automatic updates' })
  assert.equal(await toggle.isChecked(), true)
  if (process.env.GAMES_EXECUTABLE) await toggle.uncheck()
  await button('Close dialog').click()
  await button('Mute sound').click()
  await button('Play Hearts').click()
  assert.match(page.url(), /^http:\/\/127\.0\.0\.1:\d+\/$/)
  await button('Start game').click()
  await page.locator('.hand button').first().waitFor()
  assert.equal(await page.locator('.hand button').count(), 13)
  const readHand = async (p) =>
    Promise.all((await p.locator('.hand button').all()).map((b) => b.getAttribute('aria-label')))
  const savedHand = await readHand(page)
  await app.close()
  app = await launch()
  const next = await app.firstWindow()
  next.setDefaultTimeout(7000)
  // Sound, board and lesson progress live in browser storage, which is lost if the address changes.
  await next.getByText('Choose a game').waitFor()
  assert.equal(
    await button('Enable sound', next).count(),
    1,
    'Settings were lost on restart. Close any other copy of Simple Games and try again.'
  )
  if (process.env.GAMES_EXECUTABLE) {
    await button('Updates', next).click()
    assert.equal(await next.getByRole('checkbox', { name: 'Automatic updates' }).isChecked(), false)
    await button('Close dialog', next).click()
  }
  await button('Resume', next).click()
  await button('Resume game', next).click()
  await next.locator('.hand button').first().waitFor()
  assert.deepEqual(await readHand(next), savedHand)
  console.log('Desktop launch, shutdown and matching restored hand and settings passed')
} finally {
  await app?.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
}
