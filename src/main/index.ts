import { app, BrowserWindow, globalShortcut, Menu, nativeImage, Tray } from 'electron';
import path from 'node:path';
import type { ExtensionPromptPayload } from '../shared/types';
import { startBackendServer, type BackendServerHandle } from '../backend/server';
import { registerIpcHandlers } from './ipc';
import { createFloatingWindow, hideWindow, showAndFocusWindow, toggleWindowVisibility } from './window';

const SHORTCUT_TOGGLE = 'CommandOrControl+Shift+Space';
const SHORTCUT_SHOW = 'CommandOrControl+2';
const SHORTCUT_HIDE = 'CommandOrControl+H';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let backendHandle: BackendServerHandle | null = null;
let pendingExtensionPrompt: ExtensionPromptPayload | null = null;
let showShortcutRegistered = false;
let toggleShortcutRegistered = false;

function createTrayIcon(): Electron.NativeImage {
  // Minimal 16x16 PNG icon (indigo rounded badge) encoded as base64 so no external file is needed.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="8" fill="#4f46e5"/>
    <path d="M16 6l2.4 6.6L25 15l-6.6 2.4L16 24l-2.4-6.6L7 15l6.6-2.4L16 6z" fill="#ffffff"/>
  </svg>`;
  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
}

function deliverExtensionPrompt(payload: ExtensionPromptPayload): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    pendingExtensionPrompt = payload;
    return;
  }

  showAndFocusWindow(mainWindow);

  if (mainWindow.webContents.isLoading()) {
    pendingExtensionPrompt = payload;
    return;
  }

  mainWindow.webContents.send('extension:prompt', payload);
}

function syncHideShortcut(visible: boolean): void {
  if (visible) {
    if (!globalShortcut.isRegistered(SHORTCUT_HIDE)) {
      globalShortcut.register(SHORTCUT_HIDE, () => {
        if (mainWindow) {
          hideWindow(mainWindow);
        }
      });
    }
  } else if (globalShortcut.isRegistered(SHORTCUT_HIDE)) {
    globalShortcut.unregister(SHORTCUT_HIDE);
  }
}

function setupTray(): void {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('FloatAI — Ctrl+2 to open, Ctrl+H to hide');

  const rebuildMenu = () => {
    const isTop = mainWindow?.isAlwaysOnTop() ?? true;
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open FloatAI (Ctrl+2)',
        click: () => {
          if (mainWindow) showAndFocusWindow(mainWindow);
        }
      },
      {
        label: 'Hide FloatAI (Ctrl+H)',
        click: () => {
          if (mainWindow) hideWindow(mainWindow);
        }
      },
      {
        label: 'Always on Top',
        type: 'checkbox',
        checked: isTop,
        click: (item) => {
          if (mainWindow) {
            mainWindow.setAlwaysOnTop(item.checked, item.checked ? 'screen-saver' : 'normal');
          }
        }
      },
      { type: 'separator' },
      {
        label: 'Quit FloatAI',
        click: () => app.quit()
      }
    ]);
    tray?.setContextMenu(menu);
  };

  rebuildMenu();
  tray.on('click', () => {
    if (mainWindow) toggleWindowVisibility(mainWindow);
  });
  tray.on('right-click', rebuildMenu);
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      showAndFocusWindow(mainWindow);
    }
  });

  app.whenReady().then(async () => {
    try {
      backendHandle = await startBackendServer({
        extraEnvPaths: [app.getAppPath(), path.dirname(app.getPath('exe')), process.resourcesPath],
        onExtensionPrompt: deliverExtensionPrompt
      });
    } catch (error) {
      console.error('Failed to start FloatAI local backend:', error);
    }

    registerIpcHandlers(
      () => mainWindow,
      () => backendHandle?.port ?? Number(process.env.FLOATAI_PORT || 47821)
    );

    mainWindow = createFloatingWindow();
    mainWindow.webContents.on('did-finish-load', () => {
      if (pendingExtensionPrompt) {
        const queued = pendingExtensionPrompt;
        pendingExtensionPrompt = null;
        mainWindow?.webContents.send('extension:prompt', queued);
      }
    });

    mainWindow.on('show', () => syncHideShortcut(true));
    mainWindow.on('hide', () => syncHideShortcut(false));
    mainWindow.on('minimize', () => syncHideShortcut(false));
    mainWindow.on('restore', () => syncHideShortcut(true));
    mainWindow.on('closed', () => {
      syncHideShortcut(false);
      mainWindow = null;
    });

    setupTray();

    showShortcutRegistered = globalShortcut.register(SHORTCUT_SHOW, () => {
      if (!mainWindow) {
        mainWindow = createFloatingWindow();
      } else {
        showAndFocusWindow(mainWindow);
      }
    });

    toggleShortcutRegistered = globalShortcut.register(SHORTCUT_TOGGLE, () => {
      if (!mainWindow) {
        mainWindow = createFloatingWindow();
      } else {
        toggleWindowVisibility(mainWindow);
      }
    });

    // Window starts visible on ready-to-show, so enable Ctrl+H hide shortcut while visible.
    syncHideShortcut(true);

    if (!showShortcutRegistered) {
      console.warn(`Could not register global shortcut ${SHORTCUT_SHOW}`);
    }
    if (!toggleShortcutRegistered) {
      console.warn(`Could not register global shortcut ${SHORTCUT_TOGGLE}`);
    }

    const bounds = mainWindow.getBounds();
    console.info(
      `[FloatAI] Ready | port=${backendHandle?.port ?? 'none'} | alwaysOnTop=${mainWindow.isAlwaysOnTop()} | bounds=${bounds.width}x${bounds.height}@(${bounds.x},${bounds.y}) | open(${SHORTCUT_SHOW})=${showShortcutRegistered} | toggle(${SHORTCUT_TOGGLE})=${toggleShortcutRegistered} | hide(${SHORTCUT_HIDE})=${globalShortcut.isRegistered(SHORTCUT_HIDE)}`
    );
  });

  app.on('window-all-closed', () => {
    // Keep tray alive unless user explicitly quits, or quit on non-mac if tray fails.
    if (!tray) {
      app.quit();
    }
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (backendHandle) {
      void backendHandle.close();
      backendHandle = null;
    }
  });
}
