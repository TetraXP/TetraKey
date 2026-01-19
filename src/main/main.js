const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        backgroundColor: '#0a0a0f',
        titleBarStyle: 'hiddenInset',
        frame: true,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, '../preload/preload.js'),
        },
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

// Get audio files from a folder
ipcMain.handle('get-audio-files', async (event, folderPath) => {
    const audioExtensions = ['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.aiff', '.aif'];

    try {
        const files = fs.readdirSync(folderPath);
        const audioFiles = files
            .filter(file => {
                const ext = path.extname(file).toLowerCase();
                return audioExtensions.includes(ext);
            })
            .map(file => ({
                name: file,
                path: path.join(folderPath, file),
            }));

        return audioFiles;
    } catch (error) {
        console.error('Error reading folder:', error);
        return [];
    }
});

// Read file as buffer for audio processing
ipcMain.handle('read-file', async (event, filePath) => {
    try {
        const buffer = fs.readFileSync(filePath);
        // Convert to Uint8Array for transfer
        return Array.from(buffer);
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
