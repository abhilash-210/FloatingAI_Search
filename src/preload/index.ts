import { contextBridge, ipcRenderer } from 'electron';
import type { ExtensionPromptPayload } from '../shared/types';

export interface ScreenCapturePayload {
  dataUrl: string;
  width: number;
  height: number;
}

export interface FloatAIBridge {
  getBackendPort: () => Promise<number>;
  minimizeWindow: () => void;
  hideWindow: () => void;
  quitApp: () => void;
  getAlwaysOnTop: () => Promise<boolean>;
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
  setOpacity: (opacity: number) => Promise<number>;
  openExternal: (url: string) => Promise<boolean>;
  captureScreen: () => Promise<ScreenCapturePayload>;
  onExtensionPrompt: (callback: (payload: ExtensionPromptPayload) => void) => () => void;
  onFocusInput: (callback: () => void) => () => void;
}

const api: FloatAIBridge = {
  getBackendPort: () => ipcRenderer.invoke('backend:get-port'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  hideWindow: () => ipcRenderer.send('window:hide'),
  quitApp: () => ipcRenderer.send('window:quit'),
  getAlwaysOnTop: () => ipcRenderer.invoke('window:get-always-on-top'),
  setAlwaysOnTop: (enabled: boolean) => ipcRenderer.invoke('window:set-always-on-top', enabled),
  setOpacity: (opacity: number) => ipcRenderer.invoke('window:set-opacity', opacity),
  openExternal: (url: string) => ipcRenderer.invoke('system:open-external', url),
  captureScreen: () => ipcRenderer.invoke('screen:capture'),
  onExtensionPrompt: (callback: (payload: ExtensionPromptPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: ExtensionPromptPayload) => {
      callback(payload);
    };
    ipcRenderer.on('extension:prompt', listener);
    return () => ipcRenderer.removeListener('extension:prompt', listener);
  },
  onFocusInput: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('window:focus-input', listener);
    return () => ipcRenderer.removeListener('window:focus-input', listener);
  }
};

contextBridge.exposeInMainWorld('floatAI', api);
