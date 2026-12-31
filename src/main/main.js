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

    if (app.isPackaged || process.env.NODE_ENV === 'production') {
        mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
    } else {
        mainWindow.loadURL('http://localhost:5173');
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

ipcMain.on('window-min', () => mainWindow?.minimize());
ipcMain.on('window-max', () => {
    if (mainWindow?.isMaximized()) {
        mainWindow.unmaximize();
    } else {
        mainWindow?.maximize();
    }
});
ipcMain.on('window-close', () => mainWindow?.close());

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
        await fs.promises.writeFile(result.filePath, data);
        return true;
    } catch (error) {
        dialog.showErrorBox('Could not save results', error.message);
        return false;
    }
});
