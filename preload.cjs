const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('updates', {
  view: () => ipcRenderer.invoke('updates', 'view'),
  check: () => ipcRenderer.invoke('updates', 'check'),
  setEnabled: (enabled) => ipcRenderer.invoke('updates', 'set', enabled),
  downloads: () => ipcRenderer.invoke('updates', 'downloads'),
  listen: (callback) => {
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('update-status', listener)
    return () => ipcRenderer.removeListener('update-status', listener)
  }
})
