import fs from 'node:fs'
import path from 'node:path'

export const releases = 'https://github.com/fleetwoodjohnr/simple-game/releases/latest'
const day = 24 * 60 * 60 * 1000

// Keep updates in the desktop process. Guest browsers have no update IPC.
export function updates({
  updater,
  dir,
  version,
  manualOnly = false,
  notify = () => {},
  now = Date.now
}) {
  const file = path.join(dir, 'updates.json')
  let prefs = { enabled: true, checked: 0 }
  if (fs.existsSync(file)) {
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
      prefs = { enabled: saved.enabled !== false, checked: Number(saved.checked) || 0 }
    } catch {
      prefs.enabled = false
    }
  }
  let status = { state: updater ? 'idle' : 'development', version, manualOnly }
  const view = () => ({ ...status, ...prefs })
  function change(state, values = {}) {
    status = { state, version, manualOnly, ...values }
    notify(view())
  }
  function save() {
    try {
      fs.writeFileSync(file + '.tmp', JSON.stringify(prefs))
      fs.renameSync(file + '.tmp', file)
    } catch {
      change('error')
      return false
    }
    return true
  }
  let busy = false
  if (updater) {
    updater.autoDownload = false
    updater.allowPrerelease = false
    updater.allowDowngrade = false
    updater.autoInstallOnAppQuit = !manualOnly
    updater.on('error', () => change('error'))
    updater.on('download-progress', ({ percent }) =>
      change('downloading', { percent: Math.round(percent), next: status.next })
    )
  }
  async function check(manual = false) {
    if (!updater || busy || status.state === 'ready') return view()
    if (!manual && (!prefs.enabled || (prefs.checked && now() - prefs.checked < day))) return view()
    busy = true
    try {
      change('checking')
      const result = await updater.checkForUpdates()
      if (!result) {
        change('unsupported')
        return view()
      }
      if (!result.isUpdateAvailable) {
        change('current')
      } else {
        const next = result.updateInfo.version
        if (!/^\d+\.\d+\.\d+$/.test(next)) throw Error('Stable versions only')
        if (manualOnly) change('available', { next })
        else {
          change('downloading', { next, percent: 0 })
          await updater.downloadUpdate()
          change('ready', { next })
        }
      }
      prefs.checked = now()
      save()
    } catch {
      // Never show HTTP headers, local paths or raw updater diagnostics in the renderer.
      change('error')
    } finally {
      busy = false
      notify(view())
    }
    return view()
  }
  function setEnabled(enabled) {
    if (typeof enabled === 'boolean' && !busy) {
      prefs.enabled = enabled
      save()
      notify(view())
    }
    return view()
  }
  return { check, setEnabled, view }
}
