import { app, BrowserWindow } from 'electron'
import path from 'path'
import { settings } from './settings'
import { initCache } from './cache'
import { scanner } from './scanner'
import { registerIpcHandlers } from './ipc-handlers'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#1E1E1E',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  registerIpcHandlers(mainWindow)

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('ready-to-show', () => {
    const s = settings.get()
    const configured = s.apiConfigured
    mainWindow?.webContents.send('app:ready', { apiConfigured: configured })

    if (configured && s.autoScan) {
      setImmediate(() => scanner.scanAll(mainWindow!))
    }
  })
}

app.whenReady().then(() => {
  const s = settings.get()
  initCache(s.cacheDays)
  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
