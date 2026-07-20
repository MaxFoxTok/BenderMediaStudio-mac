const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('api', {
  process: (job) => ipcRenderer.invoke('process', job),
  pathForFile: (file) => webUtils.getPathForFile(file),
  onProgress: (cb) => ipcRenderer.on('progress', (e, d) => cb(d)),
  openFolder: (p) => ipcRenderer.invoke('open-folder', p),
  openFile: (p) => ipcRenderer.invoke('open-file', p),
  ffmpegExists: () => ipcRenderer.invoke('ffmpeg-exists'),
  licenseStatus: () => ipcRenderer.invoke('license-status'),
  licenseActivate: (key) => ipcRenderer.invoke('license-activate', key),
  winMin: () => ipcRenderer.send('win-min'),
  winMax: () => ipcRenderer.send('win-max'),
  winClose: () => ipcRenderer.send('win-close')
});
