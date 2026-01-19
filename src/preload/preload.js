const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    getAudioFiles: (folderPath) => ipcRenderer.invoke('get-audio-files', folderPath),
    readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
    analyzeAudioMetadata: (filePath) => ipcRenderer.invoke('analyze-audio-metadata', filePath),
    saveExport: (data, format) => ipcRenderer.invoke('save-export', { data, format }),
});
