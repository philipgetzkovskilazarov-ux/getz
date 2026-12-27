/* NIPPLE BOY — настолна програма (Electron): прозорец, меню и запис на файлове. Без сървър и без мрежа. */
'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, session } = require('electron'), path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), mac = process.platform === 'darwin';
let win, busy = false;
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

const KIND = { png: 'PNG изображение', jpg: 'JPEG изображение', svg: 'SVG вектор', txt: 'Текст', mp4: 'MP4 видео', zip: 'ZIP архив', nboy: 'Проект на NIPPLE BOY', nbpresets: 'Пресети на NIPPLE BOY', hex: 'Палитра' };
const mine = e => win && e.senderFrame === win.webContents.mainFrame;
let dir = '';
ipcMain.handle('save', async (e, name, data) => {
  if (!mine(e) || typeof name !== 'string' || !(data instanceof ArrayBuffer)) return { error: 'Невалидна заявка' };
  const safe = path.basename(name).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_'), ext = path.extname(safe).slice(1);
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(dir || app.getPath('downloads'), safe), filters: KIND[ext] ? [{ name: KIND[ext], extensions: [ext] }] : [] });
  if (r.canceled || !r.filePath) return {};
  try { await fs.promises.writeFile(r.filePath, Buffer.from(data)); dir = path.dirname(r.filePath); return { path: r.filePath }; } catch (x) { return { error: x.code === 'ENOSPC' ? 'няма място на диска' : x.code === 'EACCES' || x.code === 'EPERM' ? 'няма права за запис в тази папка' : x.message }; }
});
ipcMain.on('busy', (e, v) => { if (mine(e)) busy = !!v; });

function menu() {
  const go = id => () => win?.webContents.send('menu', id), it = (label, id, accelerator) => ({ label, accelerator, registerAccelerator: false, click: go(id) }), sep = { type: 'separator' };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: 'Файл', submenu: [it('Отвори снимка или видео…', 'open', 'CmdOrCtrl+O'), sep, it('Зареди проект…', 'loadP'), it('Запази проект…', 'saveP', 'CmdOrCtrl+S'), sep, it('Експорт…', 'export', 'CmdOrCtrl+E'), sep, mac ? { role: 'close', label: 'Затвори' } : { role: 'quit', label: 'Изход' }] },
    { label: 'Редакция', submenu: [it('Отмени', 'undo', 'CmdOrCtrl+Z'), it('Върни', 'redo', 'CmdOrCtrl+Shift+Z'), sep, { role: 'cut', label: 'Изрежи' }, { role: 'copy', label: 'Копирай' }, { role: 'paste', label: 'Постави' }, { role: 'selectAll', label: 'Избери всичко' }] },
    { label: 'Пресети', submenu: [it('Запази сегашния вид…', 'preset'), sep, it('Внеси от файл…', 'pin'), it('Изнеси всички…', 'pout')] },
    { label: 'Изглед', submenu: [it('Основен режим', 'basic'), it('Разширен режим', 'advanced'), sep, { role: 'resetZoom', label: 'Нормален мащаб' }, { role: 'zoomIn', label: 'По-едър интерфейс' }, { role: 'zoomOut', label: 'По-дребен интерфейс' }, sep, { role: 'togglefullscreen', label: 'Цял екран' }] },
  ]));
}
function open() {
  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 600, show: false, title: 'NIPPLE BOY', backgroundColor: '#090b0d', icon: path.join(ROOT, 'desktop', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('close', e => { if (busy && dialog.showMessageBoxSync(win, { type: 'warning', message: 'Експортът още върви.', detail: 'Ако затворите сега, файлът няма да бъде запазен.', buttons: ['Остани', 'Затвори'], defaultId: 0, cancelId: 0 }) === 0) e.preventDefault(); });
  win.on('closed', () => { win = null; busy = false; });
  win.loadFile(path.join(ROOT, 'index.html'));
}
app.whenReady().then(() => {
  const ok = p => p === 'clipboard-sanitized-write';
  session.defaultSession.setPermissionRequestHandler((w, p, cb) => cb(ok(p))); session.defaultSession.setPermissionCheckHandler((w, p) => ok(p));
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => cb({ cancel: true })); // програмата никога не излиза в мрежата
  session.defaultSession.setSpellCheckerEnabled(false); // иначе Chromium тегли речници от интернет
  menu(); open(); app.on('activate', () => { if (!win) open(); });
});
app.on('window-all-closed', () => { if (!mac) app.quit(); });
