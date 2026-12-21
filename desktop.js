import { app, BrowserWindow, dialog, shell, session } from 'electron'
import { serve } from './server/index.js'
import path from 'node:path'

let server, win
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    win?.restore()
    win?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => server?.close())
  app
    .whenReady()
    .then(async () => {
      server = await serve(path.join(app.getPath('userData'), 'saves'))
      session.defaultSession.setPermissionRequestHandler((_wc, permission, reply) =>
        reply(permission === 'clipboard-sanitized-write')
      )
      win = new BrowserWindow({
        width: 1280,
        height: 860,
        minWidth: 800,
        minHeight: 620,
        autoHideMenuBar: true,
        title: 'Simple Games',
        backgroundColor: '#103e35',
        icon: path.join(app.getAppPath(), 'resources/icon.png'),
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
      })
      win.removeMenu()
      win.webContents.setWindowOpenHandler(({ url }) => {
        if (url === server.url + '/') void shell.openExternal(url)
        return { action: 'deny' }
      })
      win.webContents.on('will-navigate', (e) => e.preventDefault())
      await win.loadURL(server.url)
    })
    .catch((e) => {
      dialog.showErrorBox('Simple Games', e.message)
      app.quit()
    })
}
