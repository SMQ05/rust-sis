import { app, BrowserWindow, Menu, Tray, ipcMain, dialog, shell, protocol, net } from 'electron';
import { autoUpdater } from 'electron-updater';
import log from 'electron-log';
import path from 'path';
import { DatabaseManager } from './database';
import { SyncEngine } from './sync';
import { HardwareManager } from './hardware';

// Configure logging
log.transports.file.level = 'info';
log.transports.console.level = 'debug';

// Global references to prevent garbage collection
let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let dbManager: DatabaseManager | null = null;
let syncEngine: SyncEngine | null = null;
let hardwareManager: HardwareManager | null = null;

const isDevelopment = process.env.NODE_ENV === 'development';
const isMac = process.platform === 'darwin';

// Deep link protocol
const PROTOCOL = 'sis';

// Window state
let isQuiting = false;

class AppManager {
  constructor() {
    this.initialize();
  }

  private async initialize(): Promise<void> {
    // Set up crash reporting
    this.setupCrashReporting();

    // Register protocol handler
    if (process.defaultApp) {
      if (process.argv.length >= 2) {
        app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
      }
    } else {
      app.setAsDefaultProtocolClient(PROTOCOL);
    }

    // App event handlers
    app.on('ready', this.onReady.bind(this));
    app.on('window-all-closed', this.onWindowAllClosed.bind(this));
    app.on('activate', this.onActivate.bind(this));
    app.on('before-quit', this.onBeforeQuit.bind(this));
    app.on('second-instance', this.onSecondInstance.bind(this));

    // Handle deep links
    app.on('open-url', this.onOpenUrl.bind(this));

    // IPC handlers
    this.setupIpcHandlers();
  }

  private setupCrashReporting(): void {
    // Log unhandled errors
    process.on('uncaughtException', (error) => {
      log.error('Uncaught Exception:', error);
      this.reportCrash(error);
    });

    process.on('unhandledRejection', (reason, promise) => {
      log.error('Unhandled Rejection at:', promise, 'reason:', reason);
      this.reportCrash(reason as Error);
    });
  }

  private reportCrash(error: Error): void {
    log.error('Crash Report:', {
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      version: app.getVersion(),
      platform: process.platform,
    });

    // Could send to crash reporting service here
    // e.g., Sentry, Bugsnag, etc.
  }

  private async onReady(): Promise<void> {
    log.info('App is ready');

    // Initialize database
    dbManager = new DatabaseManager(app.getPath('userData'));
    await dbManager.initialize();

    // Initialize hardware manager
    hardwareManager = new HardwareManager();
    await hardwareManager.initialize();

    // Initialize sync engine
    syncEngine = new SyncEngine(dbManager);
    await syncEngine.initialize();

    // Create main window
    this.createMainWindow();

    // Create system tray
    this.createTray();

    // Set up menu
    this.setupMenu();

    // Check for updates
    if (!isDevelopment) {
      this.setupAutoUpdater();
    }

    // Handle deep links from command line (Windows/Linux)
    this.handleDeepLinkCommandLine();
  }

  private createMainWindow(): void {
    mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1024,
      minHeight: 768,
      title: 'SIS Desktop',
      icon: path.join(__dirname, '../assets/icons/icon.png'),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        preload: path.join(__dirname, 'preload.js'),
        spellcheck: true,
      },
      show: false,
      titleBarStyle: isMac ? 'hiddenInset' : 'default',
    });

    // Load the app
    if (isDevelopment) {
      mainWindow.loadURL('http://localhost:5173');
      mainWindow.webContents.openDevTools();
    } else {
      mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }

    // Window event handlers
    mainWindow.once('ready-to-show', () => {
      mainWindow?.show();
      
      // Check for updates after window is shown
      if (!isDevelopment) {
        autoUpdater.checkForUpdatesAndNotify();
      }
    });

    mainWindow.on('close', (event) => {
      if (!isQuiting && isMac) {
        event.preventDefault();
        mainWindow?.hide();
      }
    });

    mainWindow.on('closed', () => {
      mainWindow = null;
    });

    // Handle new window requests
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: 'deny' };
    });

    // Handle navigation
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith('file://') && !url.startsWith('http://localhost')) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });
  }

  private createTray(): void {
    const trayIconPath = path.join(__dirname, '../assets/icons/tray-icon.png');
    tray = new Tray(trayIconPath);

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Open SIS Desktop',
        click: () => {
          mainWindow?.show();
        },
      },
      { type: 'separator' },
      {
        label: 'Sync Now',
        click: () => {
          syncEngine?.triggerSync();
        },
      },
      {
        label: 'Sync Status',
        submenu: [
          { label: 'Pending Changes: 0', enabled: false },
          { label: 'Last Sync: Never', enabled: false },
        ],
      },
      { type: 'separator' },
      {
        label: 'Check for Updates',
        click: () => {
          autoUpdater.checkForUpdatesAndNotify();
        },
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          isQuiting = true;
          app.quit();
        },
      },
    ]);

    tray.setToolTip('SIS Desktop');
    tray.setContextMenu(contextMenu);

    tray.on('click', () => {
      if (mainWindow) {
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
        }
      }
    });

    // Update tray menu periodically
    setInterval(() => {
      this.updateTrayMenu();
    }, 30000);
  }

  private updateTrayMenu(): void {
    if (!tray || !syncEngine) return;

    const pendingCount = syncEngine.getPendingChangesCount();
    const lastSync = syncEngine.getLastSyncTime();

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Open SIS Desktop',
        click: () => mainWindow?.show(),
      },
      { type: 'separator' },
      {
        label: 'Sync Now',
        click: () => syncEngine?.triggerSync(),
      },
      {
        label: 'Sync Status',
        submenu: [
          { label: `Pending Changes: ${pendingCount}`, enabled: false },
          { label: `Last Sync: ${lastSync || 'Never'}`, enabled: false },
        ],
      },
      { type: 'separator' },
      {
        label: 'Check for Updates',
        click: () => autoUpdater.checkForUpdatesAndNotify(),
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          isQuiting = true;
          app.quit();
        },
      },
    ]);

    tray.setContextMenu(contextMenu);
  }

  private setupMenu(): void {
    const template: Electron.MenuItemConstructorOptions[] = [
      ...(isMac
        ? [
            {
              label: app.getName(),
              submenu: [
                { role: 'about' as const },
                { type: 'separator' as const },
                { role: 'services' as const },
                { type: 'separator' as const },
                { role: 'hide' as const },
                { role: 'hideOthers' as const },
                { role: 'unhide' as const },
                { type: 'separator' as const },
                { role: 'quit' as const },
              ],
            },
          ]
        : []),
      {
        label: 'File',
        submenu: [
          {
            label: 'Export to Excel',
            accelerator: 'CmdOrCtrl+E',
            click: () => {
              mainWindow?.webContents.send('menu:export-excel');
            },
          },
          {
            label: 'Export to PDF',
            accelerator: 'CmdOrCtrl+P',
            click: () => {
              mainWindow?.webContents.send('menu:export-pdf');
            },
          },
          { type: 'separator' },
          isMac ? { role: 'close' as const } : { role: 'quit' as const },
        ],
      },
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' as const },
          { role: 'redo' as const },
          { type: 'separator' as const },
          { role: 'cut' as const },
          { role: 'copy' as const },
          { role: 'paste' as const },
          ...(isMac
            ? [
                { role: 'pasteAndMatchStyle' as const },
                { role: 'delete' as const },
                { role: 'selectAll' as const },
                { type: 'separator' as const },
                {
                  label: 'Speech',
                  submenu: [{ role: 'startSpeaking' as const }, { role: 'stopSpeaking' as const }],
                },
              ]
            : [{ role: 'delete' as const }, { type: 'separator' as const }, { role: 'selectAll' as const }]),
        ],
      },
      {
        label: 'View',
        submenu: [
          { role: 'reload' as const },
          { role: 'forceReload' as const },
          { role: 'toggleDevTools' as const },
          { type: 'separator' as const },
          { role: 'actualSize' as const },
          { role: 'zoomIn' as const },
          { role: 'zoomOut' as const },
          { type: 'separator' as const },
          { role: 'togglefullscreen' as const },
        ],
      },
      {
        label: 'Sync',
        submenu: [
          {
            label: 'Sync Now',
            accelerator: 'CmdOrCtrl+S',
            click: () => {
              syncEngine?.triggerSync();
            },
          },
          {
            label: 'Sync Settings',
            click: () => {
              mainWindow?.webContents.send('menu:sync-settings');
            },
          },
          { type: 'separator' },
          {
            label: 'View Sync Queue',
            click: () => {
              mainWindow?.webContents.send('menu:sync-queue');
            },
          },
        ],
      },
      {
        label: 'Hardware',
        submenu: [
          {
            label: 'NFC Reader',
            submenu: [
              {
                label: 'Start Reading',
                click: () => hardwareManager?.startNFCReading(),
              },
              {
                label: 'Stop Reading',
                click: () => hardwareManager?.stopNFCReading(),
              },
            ],
          },
          {
            label: 'Biometric Scanner',
            submenu: [
              {
                label: 'Enroll Fingerprint',
                click: () => hardwareManager?.startBiometricEnroll(),
              },
              {
                label: 'Verify Fingerprint',
                click: () => hardwareManager?.startBiometricVerify(),
              },
            ],
          },
          {
            label: 'Barcode Scanner',
            click: () => hardwareManager?.startBarcodeScanning(),
          },
        ],
      },
      {
        label: 'Window',
        submenu: [
          { role: 'minimize' as const },
          { role: 'close' as const },
          ...(isMac
            ? [
                { type: 'separator' as const },
                { role: 'front' as const },
                { type: 'separator' as const },
                { role: 'window' as const },
              ]
            : []),
        ],
      },
      {
        label: 'Help',
        submenu: [
          {
            label: 'Documentation',
            click: async () => {
              await shell.openExternal('https://sis-docs.example.com');
            },
          },
          {
            label: 'Keyboard Shortcuts',
            click: () => {
              mainWindow?.webContents.send('menu:shortcuts');
            },
          },
          { type: 'separator' },
          {
            label: 'About SIS Desktop',
            click: () => {
              dialog.showMessageBox(mainWindow!, {
                type: 'info',
                title: 'About SIS Desktop',
                message: `SIS Desktop v${app.getVersion()}`,
                detail: 'School Information System Desktop Client\n\nBuilt with Electron, React, and SQLite.',
              });
            },
          },
        ],
      },
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
  }

  private setupAutoUpdater(): void {
    autoUpdater.logger = log;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      log.info('Checking for update...');
      mainWindow?.webContents.send('update:checking');
    });

    autoUpdater.on('update-available', (info) => {
      log.info('Update available:', info);
      mainWindow?.webContents.send('update:available', info);
      
      dialog.showMessageBox(mainWindow!, {
        type: 'info',
        title: 'Update Available',
        message: `Version ${info.version} is available.`,
        detail: 'The update will be downloaded in the background and installed when you quit the app.',
      });
    });

    autoUpdater.on('update-not-available', (info) => {
      log.info('Update not available:', info);
      mainWindow?.webContents.send('update:not-available', info);
    });

    autoUpdater.on('error', (err) => {
      log.error('Update error:', err);
      mainWindow?.webContents.send('update:error', err.message);
    });

    autoUpdater.on('download-progress', (progressObj) => {
      const message = `Download speed: ${progressObj.bytesPerSecond} - Downloaded ${progressObj.percent}% (${progressObj.transferred}/${progressObj.total})`;
      log.info(message);
      mainWindow?.webContents.send('update:progress', progressObj);
    });

    autoUpdater.on('update-downloaded', (info) => {
      log.info('Update downloaded:', info);
      mainWindow?.webContents.send('update:downloaded', info);

      dialog.showMessageBox(mainWindow!, {
        type: 'info',
        title: 'Update Ready',
        message: 'Update downloaded successfully.',
        buttons: ['Install Now', 'Later'],
        defaultId: 0,
      }).then((result) => {
        if (result.response === 0) {
          autoUpdater.quitAndInstall();
        }
      });
    });
  }

  private setupIpcHandlers(): void {
    // Database operations
    ipcMain.handle('db:query', async (_event, sql: string, params?: any[]) => {
      return dbManager?.query(sql, params);
    });

    ipcMain.handle('db:run', async (_event, sql: string, params?: any[]) => {
      return dbManager?.run(sql, params);
    });

    ipcMain.handle('db:get', async (_event, sql: string, params?: any[]) => {
      return dbManager?.get(sql, params);
    });

    ipcMain.handle('db:all', async (_event, sql: string, params?: any[]) => {
      return dbManager?.all(sql, params);
    });

    // Sync operations
    ipcMain.handle('sync:trigger', async () => {
      return syncEngine?.triggerSync();
    });

    ipcMain.handle('sync:getStatus', async () => {
      return syncEngine?.getStatus();
    });

    ipcMain.handle('sync:getQueue', async () => {
      return syncEngine?.getQueue();
    });

    ipcMain.handle('sync:resolveConflict', async (_event, conflictId: string, resolution: string) => {
      return syncEngine?.resolveConflict(conflictId, resolution);
    });

    // Hardware operations
    ipcMain.handle('hardware:nfc:start', async () => {
      return hardwareManager?.startNFCReading();
    });

    ipcMain.handle('hardware:nfc:stop', async () => {
      return hardwareManager?.stopNFCReading();
    });

    ipcMain.handle('hardware:biometric:enroll', async (_event, userId: string) => {
      return hardwareManager?.startBiometricEnroll(userId);
    });

    ipcMain.handle('hardware:biometric:verify', async () => {
      return hardwareManager?.startBiometricVerify();
    });

    ipcMain.handle('hardware:barcode:start', async () => {
      return hardwareManager?.startBarcodeScanning();
    });

    // File system operations
    ipcMain.handle('fs:saveFile', async (_event, data: Buffer, fileName: string) => {
      const { filePath } = await dialog.showSaveDialog(mainWindow!, {
        defaultPath: fileName,
        filters: [
          { name: 'Excel Files', extensions: ['xlsx'] },
          { name: 'PDF Files', extensions: ['pdf'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      });

      if (filePath) {
        const fs = require('fs');
        fs.writeFileSync(filePath, data);
        return { success: true, path: filePath };
      }
      return { success: false };
    });

    // App info
    ipcMain.handle('app:getVersion', () => {
      return app.getVersion();
    });

    ipcMain.handle('app:getPath', (_event, name: string) => {
      return app.getPath(name as any);
    });

    // Online status
    ipcMain.handle('app:isOnline', () => {
      return net.isOnline();
    });

    // Log from renderer
    ipcMain.on('log', (_event, level: string, message: string) => {
      log.log(level, message);
    });
  }

  private onWindowAllClosed(): void {
    if (!isMac) {
      app.quit();
    }
  }

  private onActivate(): void {
    if (mainWindow === null) {
      this.createMainWindow();
    } else {
      mainWindow.show();
    }
  }

  private onBeforeQuit(): void {
    isQuiting = true;
    
    // Close database connection
    dbManager?.close();
    
    // Stop hardware
    hardwareManager?.cleanup();
  }

  private onSecondInstance(_event: Electron.Event, commandLine: string[]): void {
    // Someone tried to run a second instance, focus our window instead
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.show();
      mainWindow.focus();
    }

    // Handle deep link from second instance (Windows)
    const deepLink = commandLine.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (deepLink) {
      this.handleDeepLink(deepLink);
    }
  }

  private onOpenUrl(_event: Electron.Event, url: string): void {
    this.handleDeepLink(url);
  }

  private handleDeepLinkCommandLine(): void {
    const deepLink = process.argv.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (deepLink) {
      this.handleDeepLink(deepLink);
    }
  }

  private handleDeepLink(url: string): void {
    log.info('Deep link received:', url);
    
    // Parse the deep link
    const urlObj = new URL(url);
    const action = urlObj.hostname;
    const params = Object.fromEntries(urlObj.searchParams);

    // Send to renderer
    mainWindow?.webContents.send('deep-link', { action, params });

    // Handle specific actions
    switch (action) {
      case 'login':
        // Handle login token
        if (params.token) {
          mainWindow?.webContents.send('auth:token', params.token);
        }
        break;
      case 'student':
        // Navigate to student profile
        if (params.id) {
          mainWindow?.webContents.send('navigate:student', params.id);
        }
        break;
      case 'attendance':
        // Open attendance for specific class
        if (params.classId) {
          mainWindow?.webContents.send('navigate:attendance', params.classId);
        }
        break;
      default:
        log.warn('Unknown deep link action:', action);
    }
  }
}

// Request single instance lock
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  new AppManager();
}
