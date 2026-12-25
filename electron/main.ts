import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
  Display,
} from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import {
  CatActionCommand,
  CatSettings,
  CatStatusSnapshot,
  CoatId,
  CursorBroadcast,
  OverlayBoundsInfo,
} from '../src/shared/types';
import { COAT_PALETTES, DEFAULT_SETTINGS, OVERLAY_HEIGHT } from '../src/shared/constants';

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

let overlayWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let currentDisplayIndex = 0;
let settings: CatSettings = { ...DEFAULT_SETTINGS };
let lastStatus: CatStatusSnapshot | null = null;
let cursorTimer: NodeJS.Timeout | null = null;
let lastCursor = { x: 0, y: 0, t: Date.now() };
let topMostTimer: NodeJS.Timeout | null = null;

function getSettingsPath(): string {
  return path.join(app.getPath('userData'), 'desktop-cat-settings.json');
}

function loadSettings(): CatSettings {
  try {
    const file = getSettingsPath();
    if (fs.existsSync(file)) {
      const raw = JSON.parse(fs.readFileSync(file, 'utf-8')) as Partial<CatSettings>;
      return { ...DEFAULT_SETTINGS, ...raw };
    }
  } catch (err) {
    console.warn('Failed to load settings, using defaults:', err);
  }
  return { ...DEFAULT_SETTINGS };
}

function saveSettings(next: CatSettings): void {
  try {
    const dir = app.getPath('userData');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(getSettingsPath(), JSON.stringify(next, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Failed to save settings:', err);
  }
}

function applyAutoLaunch(enabled: boolean): void {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath,
    });
  } catch (err) {
    console.warn('Failed to update login item settings:', err);
  }
}

function getAllDisplaysSorted(): Display[] {
  const displays = screen.getAllDisplays();
  return displays.slice().sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
}

function getCurrentDisplay(): { display: Display; index: number; count: number } {
  const displays = getAllDisplaysSorted();
  if (displays.length === 0) {
    const primary = screen.getPrimaryDisplay();
    return { display: primary, index: 0, count: 1 };
  }
  const safeIndex = Math.max(0, Math.min(currentDisplayIndex, displays.length - 1));
  currentDisplayIndex = safeIndex;
  return { display: displays[safeIndex], index: safeIndex, count: displays.length };
}

function getOverlayBoundsForDisplay(display: Display): Electron.Rectangle {
  const wa = display.workArea;
  const height = Math.min(OVERLAY_HEIGHT, wa.height);
  return {
    x: wa.x,
    y: wa.y + wa.height - height,
    width: wa.width,
    height,
  };
}

function getOverlayBoundsInfo(): OverlayBoundsInfo {
  const { display, index, count } = getCurrentDisplay();
  const bounds = getOverlayBoundsForDisplay(display);
  return {
    width: bounds.width,
    height: bounds.height,
    displayIndex: index,
    displayCount: count,
  };
}

function positionOverlayOnDisplay(index?: number): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  if (typeof index === 'number') {
    currentDisplayIndex = index;
  }
  const { display } = getCurrentDisplay();
  const bounds = getOverlayBoundsForDisplay(display);
  overlayWindow.setBounds(bounds, false);
  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  const info = getOverlayBoundsInfo();
  overlayWindow.webContents.send('overlay-bounds-changed', info);
}

function createCatTrayIcon(): Electron.NativeImage {
  // Draw a cute 32x32 ginger tabby cat face directly in BGRA bitmap format
  const size = 32;
  const buf = Buffer.alloc(size * size * 4, 0);

  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    // Windows Electron nativeImage expects BGRA on little-endian
    buf[i] = b;
    buf[i + 1] = g;
    buf[i + 2] = r;
    buf[i + 3] = a;
  };

  const outline = [91, 58, 41];
  const fur = [244, 162, 89];
  const belly = [255, 241, 223];
  const stripe = [200, 109, 45];
  const earPink = [247, 183, 176];
  const nose = [224, 122, 134];
  const eye = [48, 38, 32];

  // Pixel art silhouette mask for cozy round cat face with pointed ears
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Main head ellipse centered at (16, 18) rx=12, ry=10
      const dx = (x - 15.5) / 11.8;
      const dy = (y - 18.5) / 9.8;
      const inHead = dx * dx + dy * dy <= 1.0;
      const inHeadBorder = dx * dx + dy * dy <= 1.18;

      // Left ear triangle: (5,13) (6,4) (13,10)
      const inLeftEar = y >= 4 && y <= 14 && x >= 5 && x <= 13 && (x - 5) <= (y - 4) * 0.9 + 1.5 && (y - 4) >= (x - 6) * 0.6 - 0.5 && (x >= 5 + Math.floor((y < 7 ? 7 - y : 0) * 0.4));
      // Right ear mirrored
      const mx = 31 - x;
      const inRightEar = y >= 4 && y <= 14 && mx >= 5 && mx <= 13 && (mx - 5) <= (y - 4) * 0.9 + 1.5 && (y - 4) >= (mx - 6) * 0.6 - 0.5 && (mx >= 5 + Math.floor((y < 7 ? 7 - y : 0) * 0.4));

      // Refined ear triangles
      const leftEarInside = y >= 5 && y <= 13 && x >= 6 && x <= 12 && x <= 6 + (y - 5) * 0.85 && x >= 5 + (13 - y) * 0.05;
      const rightEarInside = y >= 5 && y <= 13 && mx >= 6 && mx <= 12 && mx <= 6 + (y - 5) * 0.85 && mx >= 5 + (13 - y) * 0.05;

      if (inHeadBorder || inLeftEar || inRightEar) {
        if (inHead) {
          if (y >= 20 && Math.abs(x - 15.5) < 7) {
            setPx(x, y, belly[0], belly[1], belly[2]);
          } else {
            setPx(x, y, fur[0], fur[1], fur[2]);
          }
        } else if (leftEarInside || rightEarInside) {
          if (y >= 8 && y <= 12 && ((x >= 7 && x <= 10) || (mx >= 7 && mx <= 10))) {
            setPx(x, y, earPink[0], earPink[1], earPink[2]);
          } else {
            setPx(x, y, fur[0], fur[1], fur[2]);
          }
        } else {
          setPx(x, y, outline[0], outline[1], outline[2]);
        }
      }
    }
  }

  // Forehead stripes
  for (let y = 10; y <= 13; y++) {
    setPx(15, y, stripe[0], stripe[1], stripe[2]);
    setPx(16, y, stripe[0], stripe[1], stripe[2]);
  }
  for (let y = 11; y <= 13; y++) {
    setPx(12, y, stripe[0], stripe[1], stripe[2]);
    setPx(19, y, stripe[0], stripe[1], stripe[2]);
  }

  // Eyes (cute dark dots with white shine)
  for (const ex of [10, 20]) {
    for (let dy = 0; dy <= 2; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        setPx(ex + dx, 17 + dy, eye[0], eye[1], eye[2]);
      }
    }
    setPx(ex, 17, 255, 255, 255);
  }

  // Rosy cheeks
  setPx(8, 20, earPink[0], earPink[1], earPink[2]);
  setPx(9, 20, earPink[0], earPink[1], earPink[2]);
  setPx(22, 20, earPink[0], earPink[1], earPink[2]);
  setPx(23, 20, earPink[0], earPink[1], earPink[2]);

  // Little pink nose
  setPx(15, 20, nose[0], nose[1], nose[2]);
  setPx(16, 20, nose[0], nose[1], nose[2]);

  // Tiny smile
  setPx(14, 22, outline[0], outline[1], outline[2]);
  setPx(15, 23, outline[0], outline[1], outline[2]);
  setPx(16, 23, outline[0], outline[1], outline[2]);
  setPx(17, 22, outline[0], outline[1], outline[2]);

  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function shutdownApp(): void {
  if (isQuitting) return;
  isQuitting = true;
  if (cursorTimer) {
    clearInterval(cursorTimer);
    cursorTimer = null;
  }
  if (topMostTimer) {
    clearInterval(topMostTimer);
    topMostTimer = null;
  }
  try {
    tray?.destroy();
    tray = null;
  } catch {}
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.destroy();
    settingsWindow = null;
  }
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.destroy();
    overlayWindow = null;
  }
  app.exit(0);
}

function sendCommand(command: CatActionCommand): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('cat-command', command);
  }
}

function broadcastSettings(): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('settings-changed', settings);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('settings-changed', settings);
  }
  updateTrayMenu();
}

function updateSettings(partial: Partial<CatSettings>): CatSettings {
  settings = { ...settings, ...partial };
  // Clamp numeric settings
  settings.animationSpeed = Math.max(0.5, Math.min(2.0, Number(settings.animationSpeed) || 1.0));
  settings.movementFrequency = Math.max(0.2, Math.min(2.0, Number(settings.movementFrequency) || 1.0));
  settings.catSize = Math.max(0.6, Math.min(1.8, Number(settings.catSize) || 1.0));

  if (partial.startWithWindows !== undefined) {
    applyAutoLaunch(settings.startWithWindows);
  }
  saveSettings(settings);
  broadcastSettings();
  return settings;
}

function buildActionMenuTemplate(): Electron.MenuItemConstructorOptions[] {
  const { index, count } = getCurrentDisplay();
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Pet',
      click: () => sendCommand({ type: 'pet' }),
    },
    {
      label: 'Play',
      submenu: [
        {
          label: 'Chase Butterfly',
          click: () => sendCommand({ type: 'play', toy: 'butterfly' }),
        },
        {
          label: 'Yarn Ball',
          click: () => sendCommand({ type: 'play', toy: 'yarn' }),
        },
        {
          label: 'Chase Tail',
          click: () => sendCommand({ type: 'play', toy: 'tail' }),
        },
        {
          label: 'Surprise Me!',
          click: () => sendCommand({ type: 'play' }),
        },
      ],
    },
    {
      label: 'Feed',
      click: () => sendCommand({ type: 'feed' }),
    },
    {
      label: 'Sleep',
      click: () => sendCommand({ type: 'sleep' }),
    },
    {
      label: 'Wake Up',
      click: () => sendCommand({ type: 'wake' }),
    },
    { type: 'separator' },
    {
      label: 'Follow Cursor',
      type: 'checkbox',
      checked: settings.followCursor,
      click: (item) => {
        updateSettings({ followCursor: item.checked, stopMoving: item.checked ? false : settings.stopMoving });
      },
    },
    {
      label: 'Stop Moving',
      type: 'checkbox',
      checked: settings.stopMoving,
      click: (item) => {
        updateSettings({ stopMoving: item.checked, followCursor: item.checked ? false : settings.followCursor });
      },
    },
  ];

  if (count > 1) {
    template.push({
      label: 'Move to Monitor',
      submenu: getAllDisplaysSorted().map((d, i) => ({
        label: `Monitor ${i + 1} (${d.bounds.width}×${d.bounds.height})`,
        type: 'radio' as const,
        checked: i === index,
        click: () => positionOverlayOnDisplay(i),
      })),
    });
  }

  template.push(
    {
      label: 'Coat Color',
      submenu: (Object.keys(COAT_PALETTES) as CoatId[]).map((id) => ({
        label: COAT_PALETTES[id].name,
        type: 'radio' as const,
        checked: settings.coat === id,
        click: () => updateSettings({ coat: id }),
      })),
    },
    { type: 'separator' },
    {
      label: 'Settings',
      click: () => openSettingsWindow(),
    },
    {
      label: 'Exit',
      click: () => shutdownApp(),
    }
  );

  return template;
}

function updateTrayMenu(): void {
  if (!tray) return;
  const menu = Menu.buildFromTemplate(buildActionMenuTemplate());
  tray.setContextMenu(menu);
}

function loadRendererPage(win: BrowserWindow, page: 'index.html' | 'settings.html'): void {
  const devServer = process.env.VITE_DEV_SERVER_URL;
  if (devServer) {
    win.loadURL(`${devServer}/${page}`).catch((err) => {
      console.error(`Failed to load ${page}:`, err);
    });
    return;
  }
  win.loadFile(path.join(__dirname, '..', '..', 'dist', page)).catch((err) => {
    console.error(`Failed to load ${page}:`, err);
  });
}

function createOverlayWindow(): void {
  const { display } = getCurrentDisplay();
  const bounds = getOverlayBoundsForDisplay(display);

  overlayWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: true,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });

  loadRendererPage(overlayWindow, 'index.html');

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });

  // Periodically reinforce always-on-top on Windows without stealing focus
  if (topMostTimer) clearInterval(topMostTimer);
  topMostTimer = setInterval(() => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.setAlwaysOnTop(true, 'screen-saver');
    }
  }, 5000);

  // Poll cursor position gently (~20Hz) so the cat can look at and chase the cursor
  if (cursorTimer) clearInterval(cursorTimer);
  cursorTimer = setInterval(() => {
    if (!overlayWindow || overlayWindow.isDestroyed()) return;
    const pt = screen.getCursorScreenPoint();
    const b = overlayWindow.getBounds();
    const now = Date.now();
    const dt = Math.max(0.016, (now - lastCursor.t) / 1000);
    const dist = Math.hypot(pt.x - lastCursor.x, pt.y - lastCursor.y);
    const speed = dist / dt;
    lastCursor = { x: pt.x, y: pt.y, t: now };

    const relX = pt.x - b.x;
    const relY = pt.y - b.y;
    const insideOverlay = relX >= 0 && relX <= b.width && relY >= 0 && relY <= b.height;

    const payload: CursorBroadcast = {
      x: relX,
      y: relY,
      screenX: pt.x,
      screenY: pt.y,
      insideOverlay,
      speed,
    };
    overlayWindow.webContents.send('cursor-update', payload);
  }, 50);
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const { display } = getCurrentDisplay();
  const wa = display.workArea;
  const width = 440;
  const height = 655;

  settingsWindow = new BrowserWindow({
    width,
    height,
    x: Math.round(wa.x + (wa.width - width) / 2),
    y: Math.round(wa.y + (wa.height - height) / 2 - 40),
    resizable: false,
    minimizable: true,
    maximizable: false,
    autoHideMenuBar: true,
    title: 'Desktop Cat — Settings',
    icon: createCatTrayIcon(),
    backgroundColor: '#FFF8F1',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  settingsWindow.setMenu(null);
  loadRendererPage(settingsWindow, 'settings.html');

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

function createTray(): void {
  const icon = createCatTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip('Desktop Cat');
  updateTrayMenu();

  tray.on('double-click', () => {
    openSettingsWindow();
  });
}

function registerIpc(): void {
  ipcMain.handle('get-settings', () => settings);
  ipcMain.handle('update-settings', (_e, partial: Partial<CatSettings>) => updateSettings(partial));

  ipcMain.on('set-ignore-mouse-events', (_e, ignore: boolean) => {
    if (!overlayWindow || overlayWindow.isDestroyed()) return;
    if (ignore) {
      overlayWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      overlayWindow.setIgnoreMouseEvents(false);
    }
  });

  ipcMain.on('show-context-menu', () => {
    if (!overlayWindow || overlayWindow.isDestroyed()) return;
    const menu = Menu.buildFromTemplate(buildActionMenuTemplate());
    menu.popup({ window: overlayWindow });
  });

  ipcMain.on('open-settings', () => {
    openSettingsWindow();
  });

  ipcMain.on('quit-app', () => shutdownApp());

  ipcMain.on('send-command', (_e, command: CatActionCommand) => {
    if (command.type === 'toggle_follow_cursor') {
      updateSettings({
        followCursor: !settings.followCursor,
        stopMoving: !settings.followCursor ? false : settings.stopMoving,
      });
      return;
    }
    if (command.type === 'toggle_stop_moving') {
      updateSettings({
        stopMoving: !settings.stopMoving,
        followCursor: !settings.stopMoving ? false : settings.followCursor,
      });
      return;
    }
    sendCommand(command);
  });

  ipcMain.on('report-status', (_e, status: CatStatusSnapshot) => {
    lastStatus = status;
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.webContents.send('status-changed', status);
    }
  });

  ipcMain.handle('get-status', () => lastStatus);
  ipcMain.handle('get-overlay-bounds', () => getOverlayBoundsInfo());

  ipcMain.on('start-drag-window', () => {
    if (!overlayWindow || overlayWindow.isDestroyed()) return;
    overlayWindow.setIgnoreMouseEvents(false);
  });

  ipcMain.on('move-drag-to-cursor', (_e, screenX: number, screenY: number) => {
    const displays = getAllDisplaysSorted();
    const targetIdx = displays.findIndex(
      (d) =>
        screenX >= d.bounds.x &&
        screenX < d.bounds.x + d.bounds.width &&
        screenY >= d.bounds.y &&
        screenY < d.bounds.y + d.bounds.height
    );
    if (targetIdx !== -1 && targetIdx !== currentDisplayIndex) {
      positionOverlayOnDisplay(targetIdx);
    }
  });

  ipcMain.on('end-drag-window', (_e, screenX: number, screenY: number) => {
    const displays = getAllDisplaysSorted();
    const targetIdx = displays.findIndex(
      (d) =>
        screenX >= d.bounds.x &&
        screenX < d.bounds.x + d.bounds.width &&
        screenY >= d.bounds.y &&
        screenY < d.bounds.y + d.bounds.height
    );
    if (targetIdx !== -1 && targetIdx !== currentDisplayIndex) {
      positionOverlayOnDisplay(targetIdx);
    }
  });

  ipcMain.on('switch-display', (_e, displayIndex: number) => {
    positionOverlayOnDisplay(displayIndex);
    updateTrayMenu();
  });
}

app.whenReady().then(() => {
  settings = loadSettings();
  registerIpc();
  createOverlayWindow();
  createTray();

  screen.on('display-added', () => {
    positionOverlayOnDisplay();
    updateTrayMenu();
  });
  screen.on('display-removed', () => {
    positionOverlayOnDisplay();
    updateTrayMenu();
  });
  screen.on('display-metrics-changed', () => {
    positionOverlayOnDisplay();
    updateTrayMenu();
  });

  app.on('second-instance', () => {
    openSettingsWindow();
  });
});

app.on('before-quit', () => {
  shutdownApp();
});

app.on('window-all-closed', () => {
  // Keep running in tray on Windows unless explicitly quitting
  if (isQuitting) {
    app.quit();
  }
});
