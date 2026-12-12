import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { app, BrowserWindow, ipcMain, net, protocol, shell } from 'electron'
import log from 'electron-log/main'
import windowStateKeeper from 'electron-window-state'
import { join } from 'path'
import { baseDBManager, runDatabaseMigrations } from '~/core/database'
import { startSync } from '~/features/database'
import {
  getAppRootPath,
  getDataPath,
  getLogsPath,
  setupScreenshotService,
  setupTempDirectory
} from '~/features/system'
import icon from '../../resources/icon.png?asset'
import { ipcManager, setupIPC } from './core/ipc'
import { nativeCleanup, setupNativeModule } from './core/native'
import { AuthManager, handleAuthCallback } from './features/account'
import { GameScannerManager } from './features/adder'
import { setupProcessMonitor, stopProcessMonitor } from './features/monitor'
import { setupScraper } from './features/scraper'
import { primeGoogleImageSearchSession } from './features/scraper/providers/google/common'
import {
  checkPortableMode,
  initI18n,
  portableStore,
  setupContextMenu,
  setupOpenAtLogin,
  setupProtocols,
  setupProxy,
  setupTray,
  TrayManager
} from './features/system'
import { setupAutoUpdater } from './features/updater'
import { pluginService } from './plugins'
import {
  checkAdminPermissions,
  checkIfDirectoryNeedsAdminRights,
  cleanupPowerShell,
  parseGameIdFromUrl,
  restartAppAsAdmin
} from './utils'

export let mainWindow: BrowserWindow

export let trayManager: TrayManager

// Track whether game data has been loaded
let gamesLoaded = false

// Export function to check if games are loaded
export function isGamesLoaded(): boolean {
  return gamesLoaded
}

log.initialize()

global.fetch = net.fetch as typeof global.fetch

const pendingGameLaunchIds: string[] = []

function drainPendingGameLaunches(): void {
  if (
    !gamesLoaded ||
    !mainWindow ||
    mainWindow.isDestroyed() ||
    pendingGameLaunchIds.length === 0
  ) {
    return
  }

  const gameIds = pendingGameLaunchIds.splice(0)
  gameIds.forEach((gameId) => {
    ipcManager.sendTo(mainWindow.webContents, 'game:start-from-url', gameId)
  })
}

function findGameId(commandLine: string[]): string | null {
  for (const arg of commandLine) {
    const gameId = parseGameIdFromUrl(arg)
    if (gameId) {
      return gameId
    }
  }

  return null
}

function enqueueGameLaunch(gameId: string): void {
  if (!pendingGameLaunchIds.includes(gameId)) {
    log.info('[Protocol] Queuing game launch with ID:', gameId)
    pendingGameLaunchIds.push(gameId)
  }

  drainPendingGameLaunches()
}

const initialGameId = findGameId(process.argv)
if (initialGameId) {
  enqueueGameLaunch(initialGameId)
}

function createWindow(): void {
  const mainWindowState = windowStateKeeper({
    defaultWidth: 1400,
    defaultHeight: 900,
    maximize: false,
    fullScreen: false
  })

  // Create the browser window.
  mainWindow = new BrowserWindow({
    x: mainWindowState.x,
    y: mainWindowState.y,
    width: mainWindowState.width,
    height: mainWindowState.height,
    minWidth: 770,
    minHeight: 420,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' || is.dev ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      webSecurity: false
    }
  })

  mainWindowState.manage(mainWindow)

  mainWindow.on('maximize', () => {
    ipcManager.send('window:maximized')
  })

  mainWindow.on('unmaximize', () => {
    ipcManager.send('window:unmaximized')
  })

  mainWindow.once('ready-to-show', () => {
    const isHidden = process.argv.includes('--hidden')
    if (!isHidden) {
      mainWindow.show()
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// Chromium 135 enables the fix for double decoding of downscaled images by default.
// Our pinned Electron version bundles Chromium 134, so we enable the fix manually.
// https://crbug.com/376304003
const enabledFeatures = new Set(app.commandLine.getSwitchValue('enable-features').split(','))
enabledFeatures.add('PreserveDiscardableImageMapQuality')
app.commandLine.appendSwitch('enable-features', [...enabledFeatures].filter(Boolean).join(','))

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'attachment',
    privileges: {
      standard: true,
      supportFetchAPI: true,
      corsEnabled: true,
      bypassCSP: true
    }
  }
])

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('vnite')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  // Set the userData directory to a different location in development
  if (!app.isPackaged) {
    app.setPath('userData', join(getAppRootPath(), 'dev'))
  }

  log.transports.file.resolvePathFn = (): string => getLogsPath()

  log.info('[App] App is starting...')
  log.info(`[App] System: ${process.platform} ${process.arch}`)

  await checkPortableMode()

  // Check if the app is running in portable mode
  if (portableStore.isPortableMode) {
    if (await checkAdminPermissions()) {
      log.info('[App] Running in portable mode with admin permissions')
    } else {
      if (await checkIfDirectoryNeedsAdminRights(getDataPath())) {
        log.info(
          '[App] Running in portable mode without admin permissions, but needs admin permissions, restarting as admin'
        )
        restartAppAsAdmin()
        return
      } else {
        log.info('[App] Running in portable mode without admin permissions')
      }
    }
  } else {
    if (await checkAdminPermissions()) {
      log.info('[App] Running in normal mode with admin permissions')
    } else {
      log.info('[App] Running in normal mode without admin permissions')
    }
  }

  const gotTheLock = app.requestSingleInstanceLock()

  if (!gotTheLock) {
    // If it's not the first instance, just exit
    app.quit()
    return
  }

  // Handling the startup of the second instance
  app.on('second-instance', (_event, commandLine) => {
    // If the main window exists, activate it
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore()
      }
      mainWindow.focus()

      if (!mainWindow.isVisible()) {
        mainWindow.show()
      }

      // Temporary placement to draw attention to
      mainWindow.setAlwaysOnTop(true)
      setTimeout(() => {
        mainWindow.setAlwaysOnTop(false)
      }, 300)
    }

    // Check for protocol URLs
    const gameId = findGameId(commandLine)
    if (gameId) {
      // Processing Protocol URL
      enqueueGameLaunch(gameId)
    }
    // Check for auth callback URLs specifically
    const authUrl = commandLine.find((arg) => arg.startsWith('vnite://auth/callback'))
    if (authUrl) {
      // Processing auth callback URL
      handleAuthCallback(authUrl)
    }
  })

  setupProtocols()

  // Setup scraper providers
  setupScraper()

  baseDBManager.initAllDatabases()
  await runDatabaseMigrations(app.getVersion())

  // Setup proxy config
  await setupProxy()

  setupIPC()

  ipcManager.on('db:games-loaded', (event) => {
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return
    }

    const isFirstLoad = !gamesLoaded
    gamesLoaded = true
    drainPendingGameLaunches()

    if (!isFirstLoad) {
      return
    }

    log.info('[App] Games DB loaded, starting scanner...')
    GameScannerManager.startScan().catch((err) => {
      log.error('[Scanner] Startup scan failed:', err)
    })
    GameScannerManager.startPeriodicScan()
  })

  createWindow()

  try {
    AuthManager.init()
  } catch (error) {
    log.error('[Account] Failed to initialize AuthManager:', error)
  }

  try {
    AuthManager.updateUserInfo()
  } catch (_error) {
    ipcManager.send('account:update-user-info-error')
  }

  await initI18n()

  // Setup context menu
  await setupContextMenu()

  // Setup tray
  trayManager = await setupTray(mainWindow)

  // Setup temporary directory
  await setupTempDirectory()

  // Setup open at login
  setupOpenAtLogin()

  // Sync all databases with remote
  startSync()

  // Setup auto updater
  setupAutoUpdater()

  // Note: Scanner will be started after games are loaded (see db:games-loaded handler above)

  pluginService.initialize()

  // Setup screenshot service
  setupScreenshotService()

  // Setup native module
  await setupNativeModule()

  // Setup the independent collector and TypeScript monitoring business.
  try {
    await setupProcessMonitor()
  } catch (error) {
    log.error('[Monitor] Failed to initialize monitoring', error)
  }

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  void primeGoogleImageSearchSession()
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // trayManager.destroy()
    app.quit()
  }
})

// Add cleanup logic before application exit
app.on('before-quit', async () => {
  // Clean up PowerShell instance
  cleanupPowerShell()
  await stopProcessMonitor()
  await nativeCleanup()

  // Clean up tray
  if (trayManager) {
    trayManager.destroy()
  }
})

// Add cleanup on process exit
process.on('exit', () => {
  cleanupPowerShell()
})

// Handle unexpected exits
process.on('SIGINT', async () => {
  cleanupPowerShell()
  await stopProcessMonitor()
  await nativeCleanup()
  app.quit()
})

process.on('SIGTERM', async () => {
  cleanupPowerShell()
  await stopProcessMonitor()
  await nativeCleanup()
  app.quit()
})

// In this file you can include the rest of your app"s specific main process
// code. You can also put them in separate files and require them here.
