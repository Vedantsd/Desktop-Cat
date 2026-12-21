import { contextBridge, ipcRenderer } from 'electron';
import {
  CatActionCommand,
  CatSettings,
  CatStatusSnapshot,
  CursorBroadcast,
  DesktopCatAPI,
  OverlayBoundsInfo,
} from '../src/shared/types';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: DesktopCatAPI = {
  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (partial: Partial<CatSettings>) => ipcRenderer.invoke('update-settings', partial),
  onSettingsChanged: (cb) => subscribe<CatSettings>('settings-changed', cb),

  setIgnoreMouseEvents: (ignore: boolean) => ipcRenderer.send('set-ignore-mouse-events', ignore),
  showContextMenu: () => ipcRenderer.send('show-context-menu'),
  openSettings: () => ipcRenderer.send('open-settings'),
  quitApp: () => ipcRenderer.send('quit-app'),

  sendCommand: (command: CatActionCommand) => ipcRenderer.send('send-command', command),
  onCommand: (cb) => subscribe<CatActionCommand>('cat-command', cb),

  reportStatus: (status: CatStatusSnapshot) => ipcRenderer.send('report-status', status),
  getStatus: () => ipcRenderer.invoke('get-status'),
  onStatusChanged: (cb) => subscribe<CatStatusSnapshot>('status-changed', cb),

  onCursorUpdate: (cb) => subscribe<CursorBroadcast>('cursor-update', cb),
  getOverlayBounds: () => ipcRenderer.invoke('get-overlay-bounds'),
  onOverlayBoundsChanged: (cb) => subscribe<OverlayBoundsInfo>('overlay-bounds-changed', cb),

  startDragWindow: () => ipcRenderer.send('start-drag-window'),
  moveDragToCursor: (screenX: number, screenY: number) =>
    ipcRenderer.send('move-drag-to-cursor', screenX, screenY),
  endDragWindow: (screenX: number, screenY: number) =>
    ipcRenderer.send('end-drag-window', screenX, screenY),

  switchDisplay: (displayIndex: number) => ipcRenderer.send('switch-display', displayIndex),
};

contextBridge.exposeInMainWorld('desktopCat', api);
