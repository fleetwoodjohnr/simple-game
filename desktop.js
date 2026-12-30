import { app, BrowserWindow, dialog, shell, session, ipcMain } from 'electron'
import { serve } from './server/index.js'
import path from 'node:path'

import { updates, releases } from './updates.js'
import electronUpdater from 'electron-updater'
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
      const saves = path.join(app.getPath('userData'), 'saves')
      // Browser storage (sound, board and lesson progress) belongs to the address, so keep
      // the port the same. If something else has it, still open, with settings starting fresh.
      server = await serve(saves, 17647).catch(() => serve(saves))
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
        webPreferences: {
          preload: path.join(app.getAppPath(), 'preload.cjs'),
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false
        }
      })
      win.removeMenu()
      win.webContents.setWindowOpenHandler(({ url }) => {
        if (url === server.url + '/') void shell.openExternal(url)
        return { action: 'deny' }
      })
      win.webContents.on('will-navigate', (e) => e.preventDefault())
      const control = updates({
        updater: app.isPackaged ? electronUpdater.autoUpdater : null,
        version: app.getVersion(),
        dir: app.getPath('userData'),
        manualOnly: process.platform === 'darwin',
        notify: (status) => {
          if (!win.isDestroyed()) win.webContents.send('update-status', status)
        }
      })
      ipcMain.handle('updates', (event, action, arg) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame.url !== server.url + '/'
        )
          return
        if (action === 'view') return control.view()
        if (action === 'check') return control.check(true)
        if (action === 'set') return control.setEnabled(arg)
        if (action === 'downloads') return shell.openExternal(releases)
      })
      await win.loadURL(server.url)
      if (app.isPackaged) {
        setTimeout(() => control.check(), 10000).unref()
        setInterval(() => control.check(), 86400000).unref()
      }
    })
    .catch((e) => {
      dialog.showErrorBox('Simple Games', e.message)
      app.quit()
    })
}
