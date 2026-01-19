const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
    // Set branding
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
        // titleBarOverlay removed for custom controls
        frame: false, // Frameless
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, '../preload/preload.js'),
        },
    });

    // Remove the menu bar completely
    mainWindow.setMenu(null);

    // Window Controls IPC
    ipcMain.on('window-min', () => mainWindow?.minimize());
    ipcMain.on('window-max', () => {
        if (mainWindow?.isMaximized()) {
            mainWindow.unmaximize();
        } else {
            mainWindow?.maximize();
        }
    });
    ipcMain.on('window-close', () => mainWindow?.close());

    // Icon generation helper
    ipcMain.on('save-icon', (event, base64Data) => {
        const data = base64Data.replace(/^data:image\/png;base64,/, "");
        try {
            fs.writeFileSync(path.join(__dirname, '../../assets/icon.png'), data, 'base64');
            console.log('Icon saved to assets/icon.png');
        } catch (err) {
            console.error('Failed to save icon:', err);
        }
    });

    // Load the Vite dev server in development, or the built files in production
    if (process.env.NODE_ENV !== 'production') {
        mainWindow.loadURL('http://localhost:5173');
        // Don't auto-open DevTools to reduce crashes
        // mainWindow.webContents.openDevTools();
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

// IPC Handlers

// Open folder dialog for batch analysis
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

// Scan folder and stream audio files to renderer
ipcMain.handle('scan-folder', async (event, folderPath) => {
    const audioExtensions = ['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.aiff', '.aif'];

    // Read directory asynchronously
    fs.readdir(folderPath, { withFileTypes: true }, (err, dirents) => {
        if (err) {
            console.error('Error reading folder:', err);
            return;
        }

        const BATCH_SIZE = 50;
        let batch = [];

        // Stream files in batches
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

        // Send remaining files
        if (batch.length > 0) {
            mainWindow.webContents.send('scan-progress', batch);
        }

        // Signal completion (send empty batch)
        mainWindow.webContents.send('scan-progress', []);
    });

    return true; // Scan started
});

// Read file as buffer for audio processing
ipcMain.handle('read-file', async (event, filePath) => {
    try {
        const buffer = fs.readFileSync(filePath);
        // Return buffer directly - Electron handles serialization
        return buffer;
    } catch (error) {
        console.error('Error reading file:', error);
        return null;
    }
});

// Analyze audio file in main process using music-metadata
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

// Save export file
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
