const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Define persistent data path in User's Documents folder
// This ensures data survives app uninstallation/updates
const DATA_DIR = path.join(app.getPath('documents'), 'Cashier_Data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

// Ensure directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false, // Allowed for this local offline-first app architecture
      enableRemoteModule: true
    },
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'public/icon.png') // Optional: assumes icon exists
  });

  // In production, load the build index.html
  mainWindow.loadFile('index.html');
  // For dev: mainWindow.loadURL('http://localhost:3000');
}

// IPC Handlers for Persistent Storage

// 1. Save Data (Async)
ipcMain.on('save-data', (event, data) => {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    // console.log('Data saved to:', DB_FILE);
  } catch (err) {
    console.error('Failed to save data:', err);
  }
});

// 2. Load Data (Sync - needed for app initialization)
ipcMain.on('get-data-sync', (event) => {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      event.returnValue = JSON.parse(data);
    } else {
      event.returnValue = null; // No previous data found
    }
  } catch (err) {
    console.error('Failed to load data:', err);
    event.returnValue = null;
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});