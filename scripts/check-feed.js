// Verify the actual installer names and bytes that the GitHub provider will request.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { load } from 'js-yaml'
import pkg from '../package.json' with { type: 'json' }

const [platform, dir = 'release'] = process.argv.slice(2)
const targets = {
  Linux: ['latest-linux.yml', 'x86_64.AppImage', 'amd64.deb', 'x86_64.rpm'],
  Windows: ['latest.yml', 'Setup-x64.exe'],
  macOS: ['latest-mac.yml', 'mac-arm64.dmg', 'mac-x64.dmg']
}
assert.ok(Object.hasOwn(targets, platform))
const [manifest, ...suffixes] = targets[platform]
const names = suffixes.map((suffix) => 'Simple-Games-' + pkg.version + '-' + suffix)
const feed = load(readFileSync(join(dir, manifest), 'utf8'))
assert.equal(feed.version, pkg.version)
assert.deepEqual(feed.files.map((f) => f.url).sort(), names.sort())
for (const { url, size, sha512 } of feed.files) {
  const file = join(dir, url)
  assert.equal(statSync(file).size, size, url)
  const hash = createHash('sha512')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  assert.equal(hash.digest('base64'), sha512, url)
  if (/\.(exe|dmg)$/.test(url)) assert.ok(statSync(file + '.blockmap').size > 0)
  console.log('Verified', manifest, url)
}
