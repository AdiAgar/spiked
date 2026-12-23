// Spiked main process.
// One transparent window covers the work area. Click-through is done with
// setIgnoreMouseEvents(forward) on win/mac and with setShape() on linux.
const {
  app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, clipboard,
} = require('electron');
const path = require('path');
const { Store } = require('./store.cjs');

const isDev = process.argv.includes('--dev');
const isLinux = process.platform === 'linux';
const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const isWayland = isLinux && (process.env.XDG_SESSION_TYPE === 'wayland' || !!process.env.WAYLAND_DISPLAY);
const DEFAULT_SHORTCUTS = { toggle: 'Alt+Shift+T', display: 'Alt+Shift+M' };

if (process.env.SPIKED_USERDATA) app.setPath('userData', process.env.SPIKED_USERDATA);

// Second launches (e.g. `spiked --toggle` from a system shortcut) hand their
// arguments to the running app and quit straight away.
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

if (isLinux) {
  // Native wayland can't position windows, read the cursor or set a window shape,
  // so run through XWayland. The ozone platform is picked before this file runs,
  // so the only way to change it is to relaunch with the flag.
  const hasFlag = process.argv.some((a) => a.startsWith('--ozone-platform'));
  if (isWayland && !hasFlag && process.env.SPIKED_WAYLAND !== '1') {
    const args = [...process.argv.slice(1).filter((a) => a !== '--toggle'), '--ozone-platform=x11'];
    // an AppImage's mount disappears when we exit, so relaunch the AppImage file itself
    app.relaunch(process.env.APPIMAGE ? { execPath: process.env.APPIMAGE, args } : { args });
    app.releaseSingleInstanceLock();
    app.exit(0);
  }
  app.commandLine.appendSwitch('enable-transparent-visuals');
  // some drivers render a black window with gpu on
  if (process.env.SPIKED_NO_GPU === '1') app.disableHardwareAcceleration();
}
if (isWin) app.setAppUserModelId('com.aditya.spiked');

let win = null;
let tray = null;
let store = null;
let quitting = false;

const assetPath = (...p) => path.join(__dirname, 'assets', ...p);

// The desk lives on one display. Remembered by id, falls back to primary.
function targetDisplay() {
  const id = store && store.getSettings().displayId;
  const all = screen.getAllDisplays();
  return all.find((d) => d.id === id) || screen.getPrimaryDisplay();
}

function workArea() {
  return targetDisplay().workArea;
}

function moveToDisplay(id) {
  store.setSettings({ displayId: id });
  if (!win) return;
  win.show();
  snapBack();
  rebuildTray();
}

function displayLabel(d, i) {
  const primary = d.id === screen.getPrimaryDisplay().id ? ', main' : '';
  const name = d.label || `Display ${i + 1}`;
  return `${name} (${d.size.width}×${d.size.height}${primary})`;
}

function fitToWorkArea() {
  if (!win || win.isDestroyed() || win.isMinimized()) return;
  const a = workArea();
  const b = win.getBounds();
  if (b.x !== a.x || b.y !== a.y || b.width !== a.width || b.height !== a.height) {
    win.setBounds({ x: a.x, y: a.y, width: a.width, height: a.height });
  }
}

// windows sometimes restores the frameless window at the wrong size/position
function snapBack() {
  fitToWorkArea();
  setTimeout(fitToWorkArea, 60);
  setTimeout(fitToWorkArea, 300);
}

function createWindow() {
  const s = store.getSettings();
  const a = workArea();

  win = new BrowserWindow({
    x: a.x,
    y: a.y,
    width: a.width,
    height: a.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: true,
    maximizable: false,
    fullscreenable: false,
    thickFrame: false,
    skipTaskbar: false,
    alwaysOnTop: !!s.alwaysOnTop,
    show: false,
    title: 'Spiked',
    icon: assetPath(isWin ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  if (s.alwaysOnTop) win.setAlwaysOnTop(true, 'floating');
  if (!isMac) win.setMenu(null);
  try { win.setVisibleOnAllWorkspaces(true); } catch { /* not supported */ }

  if (isLinux) win.setShape([]);

  if (isDev) win.loadURL('http://localhost:5173');
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  win.once('ready-to-show', () => {
    win.showInactive();
    setClickThrough(true);
    if (process.env.SPIKED_SELFTEST) {
      global.spikedTest = { moveToDisplay };
      require('./e2e.cjs')(win, process.env.SPIKED_SELFTEST, app);
    }
  });

  win.on('restore', snapBack);
  win.on('show', snapBack);
  win.on('unmaximize', snapBack);
  win.on('maximize', () => { win.unmaximize(); snapBack(); });
  win.on('moved', snapBack);
  win.on('resized', snapBack);

  win.on('close', (e) => {
    if (!quitting) { e.preventDefault(); win.hide(); rebuildTray(); }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

let clickThrough = null;
function setClickThrough(on) {
  if (!win || isLinux) return;
  if (on === clickThrough) return;
  clickThrough = on;
  win.setIgnoreMouseEvents(on, { forward: true });
}

function toggleWindow() {
  if (!win) return;
  if (win.isVisible() && !win.isMinimized()) {
    win.hide();
  } else {
    if (win.isMinimized()) win.restore();
    win.show();
    snapBack();
    if (store.getSettings().alwaysOnTop) win.setAlwaysOnTop(true, 'floating');
    win.focus();
  }
  rebuildTray();
}

function applySetting(key, value, immediate = true) {
  const s = store.setSettings({ [key]: value }, immediate);
  if (key === 'alwaysOnTop' && win) win.setAlwaysOnTop(!!value, 'floating');
  if (key === 'launchAtLogin' && !isLinux) app.setLoginItemSettings({ openAtLogin: !!value });
  if (win) win.webContents.send('settings:changed', s);
  if (key !== 'printerPos' && key !== 'spikePos') rebuildTray();
  return s;
}

// ---- keyboard shortcuts
const shortcutActions = { toggle: () => toggleWindow(), display: () => moveToMouseDisplay() };
let shortcutStatus = {};

function moveToMouseDisplay() {
  moveToDisplay(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id);
}

function shortcuts() {
  return { ...DEFAULT_SHORTCUTS, ...((store && store.getSettings().shortcuts) || {}) };
}

function registerShortcuts() {
  globalShortcut.unregisterAll();
  shortcutStatus = {};
  for (const [name, accel] of Object.entries(shortcuts())) {
    if (!accel) { shortcutStatus[name] = 'off'; continue; }
    let ok = false;
    try { ok = globalShortcut.register(accel, shortcutActions[name]); } catch { ok = false; }
    shortcutStatus[name] = ok ? 'on' : 'taken';
  }
}

function systemCommand() {
  if (!isLinux) return null;
  const bin = process.env.APPIMAGE ? `"${process.env.APPIMAGE}"` : 'spiked';
  return `${bin} --toggle`;
}

function shortcutInfo() {
  return { shortcuts: shortcuts(), defaults: DEFAULT_SHORTCUTS, status: shortcutStatus, wayland: isWayland, command: systemCommand() };
}

function setShortcut(name, accel) {
  if (!(name in DEFAULT_SHORTCUTS)) return { ok: false, error: 'Unknown shortcut' };
  const prev = shortcuts();
  const next = { ...prev, [name]: accel || '' };
  const other = Object.entries(next).find(([k, v]) => k !== name && v && v === accel);
  if (other) return { ok: false, error: 'Already used for the other shortcut', info: shortcutInfo() };
  store.setSettings({ shortcuts: next });
  registerShortcuts();
  if (accel && shortcutStatus[name] !== 'on') {
    store.setSettings({ shortcuts: prev });
    registerShortcuts();
    return { ok: false, error: 'Another app is already using that combination', info: shortcutInfo() };
  }
  rebuildTray();
  return { ok: true, info: shortcutInfo() };
}

function rebuildTray() {
  if (!tray) return;
  const s = store.getSettings();
  const visible = win && win.isVisible();
  const menu = Menu.buildFromTemplate([
    { label: visible ? 'Hide Spiked' : 'Show Spiked', accelerator: shortcuts().toggle || undefined, click: toggleWindow },
    { type: 'separator' },
    { label: 'Always on top', type: 'checkbox', checked: !!s.alwaysOnTop, click: (m) => applySetting('alwaysOnTop', m.checked) },
    { label: 'Printer sounds', type: 'checkbox', checked: !!s.sound, click: (m) => applySetting('sound', m.checked) },
    ...(isLinux ? [] : [{ label: 'Start with computer', type: 'checkbox', checked: !!s.launchAtLogin, click: (m) => applySetting('launchAtLogin', m.checked) }]),
    ...(screen.getAllDisplays().length > 1 ? [{
      label: 'Show on display',
      submenu: screen.getAllDisplays().map((d, i) => ({
        label: displayLabel(d, i),
        type: 'radio',
        checked: d.id === targetDisplay().id,
        click: () => moveToDisplay(d.id),
      })),
    }, {
      label: 'Move to display with mouse', accelerator: shortcuts().display || undefined,
      click: moveToMouseDisplay,
    }] : []),
    { type: 'separator' },
    { label: isWin ? 'Reset printer && spike position' : 'Reset printer & spike position', click: () => { if (win) { win.show(); win.webContents.send('layout:reset'); rebuildTray(); } } },
    { label: 'Keyboard shortcuts…', click: () => { if (win) { win.show(); win.focus(); win.webContents.send('shortcuts:open'); rebuildTray(); } } },
    { label: 'Open data folder', click: () => shell.openPath(app.getPath('userData')) },
    { type: 'separator' },
    { label: `About Spiked ${app.getVersion()}`, click: () => { if (win) { win.show(); win.focus(); win.webContents.send('about:open'); rebuildTray(); } } },
    { type: 'separator' },
    { label: 'Quit Spiked', click: () => { quitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  let img = nativeImage.createFromPath(assetPath(isWin ? 'tray.ico' : isMac ? 'trayTemplate.png' : 'tray.png'));
  if (img.isEmpty()) img = nativeImage.createFromPath(assetPath('icon.png')).resize({ width: isMac ? 18 : 22, height: isMac ? 18 : 22 });
  if (isMac) img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('Spiked');
  tray.on('click', toggleWindow);
  rebuildTray();
}

function setupAppMenu() {
  if (!isMac) return;
  // macOS requires an Edit menu for Cmd+C/V/X/A/Z to work inside inputs.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { role: 'editMenu' },
  ]));
}

function registerIpc() {
  const handle = (ch, fn) => ipcMain.handle(ch, async (_e, ...args) => fn(...args));

  handle('tasks:snapshot', () => store.snapshot());
  handle('tasks:create', (payload) => store.create(payload));
  handle('tasks:complete', (id) => store.complete(id));
  handle('tasks:restore', (id) => store.restore(id));
  handle('tasks:delete', (id) => store.remove(id));
  handle('tasks:move', (id, x, y) => store.move(id, x, y));
  handle('tasks:clear-spike', () => store.clearSpike());
  handle('tasks:update', (id, patch) => store.update(id, patch));
  handle('tasks:toggle-item', (id, itemId, done) => store.toggleItem(id, itemId, done));
  handle('settings:set', (key, value) => applySetting(key, value, !(key === 'printerPos' || key === 'spikePos')));

  handle('clipboard:write', (text) => { clipboard.writeText(String(text)); return true; });
  handle('shortcuts:get', () => shortcutInfo());
  handle('shortcuts:set', (name, accel) => setShortcut(name, accel));
  handle('shortcuts:reset', () => { store.setSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } }); registerShortcuts(); rebuildTray(); return shortcutInfo(); });
  // stop shortcuts firing while the user is recording a new one
  handle('shortcuts:pause', (on) => { if (on) globalShortcut.unregisterAll(); else registerShortcuts(); return true; });
  ipcMain.on('win:click-through', (_e, on) => setClickThrough(!!on));
  ipcMain.on('win:shape', (_e, rects) => {
    if (!win || !isLinux || !Array.isArray(rects)) return;
    const clean = rects
      .map((r) => ({ x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }))
      .filter((r) => r.width > 0 && r.height > 0);
    try { win.setShape(clean); } catch { /* compositor without shape support */ }
    if (process.env.SPIKED_SELFTEST) {
      require('fs').appendFileSync(path.join(process.env.SPIKED_SELFTEST, 'log.txt'), `shape ${Date.now()} ${clean.length} ${JSON.stringify(clean).slice(0, 120)}\n`);
    }
  });
  ipcMain.on('win:minimize', () => win && win.minimize());
  ipcMain.on('win:hide', () => { if (win) { win.hide(); rebuildTray(); } });
}

app.on('second-instance', (_e, argv) => {
  if (!win) return;
  if (argv.includes('--toggle')) { toggleWindow(); return; }
  if (argv.includes('--move-here')) { moveToMouseDisplay(); return; }
  if (win.isMinimized()) win.restore();
  win.show(); snapBack(); win.focus(); rebuildTray();
});

app.whenReady().then(() => {
  const ud = app.getPath('userData');
  store = new Store(ud, [
    path.join(ud, 'taskspike-data.json'),
    path.join(app.getPath('appData'), 'Task Spike', 'taskspike-data.json'),
  ]);
  registerIpc();
  setupAppMenu();
  setTimeout(() => {
    createWindow();
    createTray();
    const onDisplays = () => { snapBack(); rebuildTray(); };
    screen.on('display-metrics-changed', onDisplays);
    screen.on('display-added', onDisplays);
    screen.on('display-removed', onDisplays);
    registerShortcuts();
  }, isLinux ? 350 : 0);
});

app.on('activate', () => {
  if (!isMac || !win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  snapBack();
  win.focus();
  rebuildTray();
});
app.on('before-quit', () => {
  quitting = true;
  try { if (store) store.flush(); } catch { /* ignore */ }
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => { /* stay alive in the tray */ });
