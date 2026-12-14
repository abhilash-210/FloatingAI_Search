import { app, ipcMain, shell, type BrowserWindow } from 'electron';
import { captureActiveScreen } from './screenCapture';

export function registerIpcHandlers(
  getWindow: () => BrowserWindow | null,
  getBackendPort: () => number
): void {
  ipcMain.handle('backend:get-port', () => getBackendPort());

  ipcMain.on('window:minimize', () => {
    getWindow()?.minimize();
  });

  ipcMain.on('window:hide', () => {
    getWindow()?.hide();
  });

  ipcMain.on('window:quit', () => {
    app.quit();
  });

  ipcMain.handle('window:get-always-on-top', () => {
    return getWindow()?.isAlwaysOnTop() ?? true;
  });

  ipcMain.handle('window:set-always-on-top', (_event, enabled: boolean) => {
    const win = getWindow();
    if (!win) return false;
    const next = Boolean(enabled);
    win.setAlwaysOnTop(next, next ? 'screen-saver' : 'normal');
    return win.isAlwaysOnTop();
  });

  ipcMain.handle('window:set-opacity', (_event, opacity: number) => {
    const win = getWindow();
    if (!win) return 1;
    const clamped = Math.min(1, Math.max(0.45, Number(opacity) || 1));
    win.setOpacity(clamped);
    return clamped;
  });

  ipcMain.handle('system:open-external', async (_event, rawUrl: string) => {
    if (typeof rawUrl !== 'string' || !/^https?:\/\//i.test(rawUrl.trim())) {
      return false;
    }
    await shell.openExternal(rawUrl.trim());
    return true;
  });

  ipcMain.handle('screen:capture', async () => {
    const win = getWindow();
    if (!win) {
      throw new Error('FloatAI window is not available.');
    }
    return captureActiveScreen(win);
  });
}
