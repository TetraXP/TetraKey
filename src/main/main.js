const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
    if (process.platform === 'win32') {
        app.setAppUserModelId('com.tetrakey.app');
    }
    app.setName('TetraKey');

    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        backgroundColor: '#0a0a0f',
        titleBarStyle: 'hidden',
        icon: path.join(__dirname, '../../assets/icon.png'),
        frame: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, '../preload/preload.js'),
        },
    });

    mainWindow.setMenu(null);

    ipcMain.on('window-min', () => mainWindow?.minimize());
    ipcMain.on('window-max', () => {
        if (mainWindow?.isMaximized()) {
            mainWindow.unmaximize();
        } else {
            mainWindow?.maximize();
        }
    });
    ipcMain.on('window-close', () => mainWindow?.close());

    if (process.env.NODE_ENV !== 'production') {
        mainWindow.loadURL('http://localhost:5173');
    } else {
        mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (mainWindow === null) {
        createWindow();
    }
});

ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
        title: 'Select Folder for Batch Analysis',
    });

    if (result.canceled) {
        return null;
    }

    return result.filePaths[0];
});

ipcMain.handle('scan-folder', async (event, folderPath) => {
    const audioExtensions = ['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.aiff', '.aif'];

    fs.readdir(folderPath, { withFileTypes: true }, (err, dirents) => {
        if (err) {
            console.error('Error reading folder:', err);
            return;
        }

        const BATCH_SIZE = 50;
        let batch = [];

        for (const dirent of dirents) {
            if (dirent.isFile()) {
                const ext = path.extname(dirent.name).toLowerCase();
                if (audioExtensions.includes(ext)) {
                    batch.push({
                        name: dirent.name,
                        path: path.join(folderPath, dirent.name)
                    });

                    if (batch.length >= BATCH_SIZE) {
                        mainWindow.webContents.send('scan-progress', batch);
                        batch = [];
                    }
                }
            }
        }

        if (batch.length > 0) {
            mainWindow.webContents.send('scan-progress', batch);
        }

        // An empty batch tells the renderer the scan is complete.
        mainWindow.webContents.send('scan-progress', []);
    });

    return true;
});

ipcMain.handle('read-file', async (event, filePath) => {
    try {
        const buffer = fs.readFileSync(filePath);
        return buffer;
    } catch (error) {
        console.error('Error reading file:', error);
        return null;
    }
});

ipcMain.handle('analyze-audio-metadata', async (event, filePath) => {
    try {
        const mm = require('music-metadata');
        const metadata = await mm.parseFile(filePath);

        return {
            duration: metadata.format.duration,
            sampleRate: metadata.format.sampleRate,
            bitrate: metadata.format.bitrate,
            codec: metadata.format.codec,
            title: metadata.common.title,
            artist: metadata.common.artist,
        };
    } catch (error) {
        console.error('Error analyzing metadata:', error);
        return null;
    }
});

ipcMain.handle('save-export', async (event, { data, format }) => {
    const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Export Results',
        defaultPath: `tetrakey-results.${format}`,
        filters: [
            { name: format.toUpperCase(), extensions: [format] },
        ],
    });

    if (result.canceled) {
        return false;
    }

    try {
        fs.writeFileSync(result.filePath, data);
        return true;
    } catch (error) {
        console.error('Error saving file:', error);
        return false;
    }
});
