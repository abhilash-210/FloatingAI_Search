import { BrowserWindow, screen, shell } from 'electron';
import path from 'node:path';

export const DEFAULT_WINDOW_WIDTH = 420;
export const DEFAULT_WINDOW_HEIGHT = 560;

export function createFloatingWindow(): BrowserWindow {
  const { workArea } = screen.getPrimaryDisplay();
  const margin = 24;
  const x = Math.max(workArea.x, workArea.x + workArea.width - DEFAULT_WINDOW_WIDTH - margin);
  const y = Math.max(workArea.y, workArea.y + workArea.height - DEFAULT_WINDOW_HEIGHT - margin);

  const win = new BrowserWindow({
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT,
    minWidth: 340,
    minHeight: 420,
    x,
    y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: true,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,
    title: 'FloatAI',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // Keep above normal desktop applications (Chrome, VS Code, PDF readers, etc.)
  // without deviating or minimizing the user's active browser tab.
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });

  // Prevent arbitrary popups; open safe external HTTP(S) links in the user's browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('did-fail-load', (_event, code, desc) => {
    console.error(`[FloatAI] Failed to load UI (${code}): ${desc}`);
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  win.once('ready-to-show', () => {
    showAndFocusWindow(win);
  });

  return win;
}

export function showAndFocusWindow(win: BrowserWindow): void {
  if (win.isMinimized()) {
    win.restore();
  }
  win.setAlwaysOnTop(true, 'screen-saver');
  win.show();
  win.moveTop();
  win.focus();
  win.webContents.send('window:focus-input');
}

export function hideWindow(win: BrowserWindow): void {
  if (win.isVisible()) {
    win.hide();
  }
}

export function toggleWindowVisibility(win: BrowserWindow): void {
  if (win.isVisible() && !win.isMinimized()) {
    hideWindow(win);
  } else {
    showAndFocusWindow(win);
  }
}
