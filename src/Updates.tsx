import { useEffect, useState } from 'react'
import { Download, Settings, ExternalLink } from 'lucide-react'
import { Modal } from './Common'
type Status = {
  state: string
  version: string
  manualOnly: boolean
  enabled: boolean
  checked: number
  next?: string
  percent?: number
}
declare global {
  interface Window {
    updates?: {
      view: () => Promise<Status>
      check: () => Promise<Status>
      setEnabled: (on: boolean) => Promise<Status>
      downloads: () => Promise<void>
      listen: (cb: (s: Status) => void) => () => void
    }
  }
}
export function UpdateSettings() {
  const api = window.updates!
  const [s, set] = useState<Status>()
  const [open, show] = useState(false)
  useEffect(() => {
    const stop = api.listen(set)
    void api.view().then(set)
    return stop
  }, [api])
  if (!s) return null
  const busy = ['checking', 'downloading'].includes(s.state)
  const available = ['ready', 'available'].includes(s.state)
  const message: Record<string, string> = {
    current: 'Simple Games is up to date.',
    checking: 'Checking GitHub Releases…',
    downloading: 'Downloading ' + s.next + ' · ' + s.percent + '%',
    ready: 'Version ' + s.next + ' will install when you quit Simple Games.',
    available: 'Version ' + s.next + ' is available. Open Downloads to install it.',
    unsupported: 'Open Downloads to update this installation.',
    development: 'Automatic updates are available in installed builds.',
    error: 'Update failed. Check your connection or try again later.'
  }
  return (
    <>
      <button className="icon" aria-label="Updates" title="Updates" onClick={() => show(true)}>
        {available ? <Download color="#ffdb86" /> : <Settings size={21} />}
      </button>
      {open && (
        <Modal title="Updates" close={() => show(false)}>
          <h3>Simple Games {s.version}</h3>
          <p>
            {s.manualOnly
              ? 'On macOS, check for new releases daily and install the new DMG manually.'
              : 'Check GitHub daily, download stable releases automatically and install on exit. Your game stays open until you quit.'}
          </p>
          <label className="row">
            <input
              style={{ width: 18, height: 18 }}
              type="checkbox"
              checked={s.enabled}
              disabled={busy || s.state === 'development'}
              onChange={(e) => {
                const enabled = e.target.checked
                set({ ...s, enabled })
                void api.setEnabled(enabled).then(set)
              }}
            />
            Automatic updates
          </label>
          <p role="status">{message[s.state] || 'Ready to check for updates.'}</p>
          {s.state === 'downloading' && (
            <progress max={100} value={s.percent} aria-label="Update progress" />
          )}
          {!!s.checked && <small>Last checked {new Date(s.checked).toLocaleString()}</small>}
          <button
            className="btn primary"
            disabled={busy || s.state === 'ready' || s.state === 'development'}
            onClick={() => void api.check().then(set)}
          >
            Check for updates
          </button>
          <button className="btn" onClick={() => void api.downloads()}>
            <ExternalLink size={16} />
            Downloads
          </button>
        </Modal>
      )}
    </>
  )
}
