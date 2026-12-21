import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { EventEmitter } from 'node:events'
import { updates } from '../updates.js'

function setup(t, manualOnly = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-prefs-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const updater = new EventEmitter()
  let calls = 0,
    downloads = 0,
    time = 86400000
  updater.checkForUpdates = async () => {
    calls++
    return { isUpdateAvailable: false }
  }
  updater.downloadUpdate = async () => {
    downloads++
    updater.emit('download-progress', { percent: 48.99 })
  }
  const states = []
  const options = {
    dir,
    updater,
    version: '0.2.0',
    now: () => time,
    manualOnly,
    notify: (s) => states.push(s)
  }
  const api = updates(options)
  return {
    api,
    updater,
    states,
    options,
    advance: () => (time += 86400000),
    calls: () => calls,
    downloads: () => downloads
  }
}
test('automatic checks are daily, coalesced and respect user preferences across launches', async (t) => {
  const { api, calls, options, advance } = setup(t)
  await Promise.all([api.check(), api.check()])
  await updates(options).check()
  assert.equal(calls(), 1)
  advance()
  await api.check()
  assert.equal(calls(), 2)
  api.setEnabled(false)
  advance()
  const next = updates(options)
  await next.check()
  assert.equal(calls(), 2)
  await next.check(true)
  assert.equal(calls(), 3)
})
test('release checks download once, report progress and only install on exit', async (t) => {
  const { api, updater, downloads, states } = setup(t)
  updater.checkForUpdates = async () => ({ isUpdateAvailable: true, updateInfo: { version: '0.3.0' } })
  assert.equal((await api.check()).state, 'ready')
  assert.equal(updater.autoInstallOnAppQuit, true)
  assert.equal(updater.allowDowngrade, false)
  assert.equal(updater.allowPrerelease, false)
  assert.ok(states.some((s) => s.percent === 49))
  await api.check(true)
  assert.equal(downloads(), 1)
})
test('macOS reports an available DMG without downloading or installing', async (t) => {
  const { api, updater, downloads } = setup(t, true)
  updater.checkForUpdates = async () => ({ isUpdateAvailable: true, updateInfo: { version: '0.3.0' } })
  assert.equal((await api.check()).state, 'available')
  assert.equal(downloads(), 0)
  assert.equal(updater.autoInstallOnAppQuit, false)
})
test('offline, prerelease and integrity failures can be retried', async (t) => {
  const { api, updater, downloads } = setup(t)
  updater.checkForUpdates = async () => {
    throw Error('offline')
  }
  assert.equal((await api.check()).state, 'error')
  updater.checkForUpdates = async () => ({
    isUpdateAvailable: true,
    updateInfo: { version: '0.4.0-beta.3' }
  })
  assert.equal((await api.check()).state, 'error')
  assert.equal(downloads(), 0)
  updater.checkForUpdates = async () => ({ isUpdateAvailable: true, updateInfo: { version: '0.3.0' } })
  updater.downloadUpdate = async () => {
    throw Error('checksum')
  }
  assert.equal((await api.check()).state, 'error')
  assert.equal(api.view().checked, 0)
})
