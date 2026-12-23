import { contextBridge, ipcRenderer } from 'electron';
// The whole surface the game page can reach. Nothing here accepts a path or a channel name.
contextBridge.exposeInMainWorld('overbite', {
  test: process.argv.includes('--overbite-test'),
  info: () => ipcRenderer.invoke('app:info'),
  loadSave: () => ipcRenderer.invoke('save:load'),
  writeSave: (json: string) => ipcRenderer.invoke('save:write', json),
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  writeSettings: (json: string) => ipcRenderer.invoke('settings:write', json),
  quit: () => ipcRenderer.invoke('app:quit'),
  setFullscreen: (on: boolean) => ipcRenderer.invoke('app:fullscreen', on),
  keepAwake: (on: boolean) => ipcRenderer.invoke('app:awake', on),
  onFullscreen: (cb: (on: boolean) => void) => { ipcRenderer.on('app:fullscreen-changed', (_e, on) => cb(on === true)); },
});
