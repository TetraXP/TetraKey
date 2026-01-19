const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    getAudioFiles: (folderPath) => ipcRenderer.invoke('get-audio-files', folderPath),
    readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
    analyzeAudioMetadata: (filePath) => ipcRenderer.invoke('analyze-audio-metadata', filePath),
    saveExport: (data, format) => ipcRenderer.invoke('save-export', { data, format }),
    scanFolder: (folderPath) => ipcRenderer.invoke('scan-folder', folderPath),
    onScanProgress: (callback) => ipcRenderer.on('scan-progress', (event, data) => callback(data)),
    removeScanListener: () => ipcRenderer.removeAllListeners('scan-progress'),
    minimize: () => ipcRenderer.send('window-min'),
    maximize: () => ipcRenderer.send('window-max'),
    close: () => ipcRenderer.send('window-close'),
    saveIcon: (data) => ipcRenderer.send('save-icon', data),
});
