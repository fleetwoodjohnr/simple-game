// Run in Electron on Linux with a temporary AppImage stand-in and loopback feed.
// The fixture is never included in the packaged application.
const { app } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sg-feed-'))
app.setPath('userData', dir)
process.env.XDG_CACHE_HOME = dir
process.env.APPIMAGE = path.join(dir, 'fixture.AppImage')
fs.writeFileSync(process.env.APPIMAGE, 'old')
const bytes = Buffer.from('#!/bin/sh\nexit 0\n')
const digest = createHash('sha512').update(bytes).digest('base64')
let corrupt = true
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/latest-linux.yml')) {
    const file = { url: 'fixture.AppImage', sha512: digest, size: bytes.length }
    res.end(JSON.stringify({ version: '100.0.0', files: [file], path: file.url, sha512: digest }))
  } else if (req.url.startsWith('/fixture.AppImage')) {
    const payload = corrupt ? Buffer.alloc(bytes.length) : bytes
    res.writeHead(200, { 'content-length': payload.length })
    res.end(payload)
  } else res.writeHead(404).end()
})
app
  .whenReady()
  .then(async () => {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { updates } = await import('../updates.js')
    const { AppImageUpdater } = require('electron-updater')
    const updater = new AppImageUpdater()
    updater.logger = null
    updater.forceDevUpdateConfig = true
    updater.disableDifferentialDownload = true
    const file = path.join(dir, 'dev.yml')
    fs.writeFileSync(file, 'updaterCacheDirName: simple-games-fixture')
    updater.updateConfigPath = file
    updater.setFeedURL({ provider: 'generic', url: 'http://127.0.0.1:' + server.address().port })
    const api = updates({ updater, dir, version: app.getVersion() })
    assert.equal((await api.check(true)).state, 'error')
    assert.equal(fs.readFileSync(process.env.APPIMAGE, 'utf8'), 'old')
    corrupt = false
    assert.equal((await api.check(true)).state, 'ready')
    assert.equal(fs.readFileSync(process.env.APPIMAGE, 'utf8'), 'old')
    app.once('quit', () => {
      assert.deepEqual(fs.readFileSync(process.env.APPIMAGE), bytes)
      console.log('Rejected corrupt update, installed verified fixture on quit')
    })
    server.close()
    app.quit()
  })
  .catch((e) => {
    console.error(e)
    server.close()
    app.exit(1)
  })
