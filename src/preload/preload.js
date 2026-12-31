const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
    saveExport: (data, format) => ipcRenderer.invoke('save-export', { data, format }),
    scanFolder: (folderPath) => ipcRenderer.invoke('scan-folder', folderPath),
    onScanProgress: (callback) => {
        const listener = (event, batch) => callback(batch);
        ipcRenderer.on('scan-progress', listener);
        return () => ipcRenderer.removeListener('scan-progress', listener);
    },
    minimize: () => ipcRenderer.send('window-min'),
    maximize: () => ipcRenderer.send('window-max'),
    close: () => ipcRenderer.send('window-close'),
});
