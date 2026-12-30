import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, Menu, nativeTheme, protocol, screen, session, shell } from 'electron';
import { serve } from './files.mjs';
import { linkIn, routeOf } from './link.mjs';
import { buildMenu } from './menu.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const HOME = 'app://loafstack/';

// A real origin of its own: localStorage and module scripts do not work reliably from file://.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let win = null;
/** A link that arrived before there was a window to show it in. */
let waiting = routeOf(linkIn(process.argv));

const placeFile = () => join(app.getPath('userData'), 'window.json');
function lastPlace() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const size = { width: Math.min(1360, width), height: Math.min(860, height) };
  try {
    const b = JSON.parse(readFileSync(placeFile(), 'utf8'));
    if (![b.x, b.y, b.width, b.height].every(Number.isFinite)) return size;
    const a = screen.getDisplayMatching(b).workArea;
    const seen = b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80;
    return seen ? b : { width: b.width, height: b.height, maximized: b.maximized };
  } catch {
    return size;
  }
}

function go(route) {
  if (!win) {
    waiting = route;
    if (app.isReady()) open();
    return;
  }
  if (win.isMinimized()) win.restore();
  win.focus();
  void win.loadURL(HOME + route);
}

function open() {
  const { maximized, ...bounds } = lastPlace();
  win = new BrowserWindow({
    ...bounds,
    minWidth: 380,
    minHeight: 560,
    show: false,
    title: 'Loafstack',
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b1222' : '#f1f5fb',
    webPreferences: {
      preload: join(here, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      additionalArguments: [`--loafstack-version=${app.getVersion()}`],
    },
  });
  if (maximized) win.maximize();
  win.once('ready-to-show', () => win?.show());
  win.on('close', () => {
    try {
      writeFileSync(placeFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }));
    } catch {
      // Forgetting where the window was is harmless.
    }
  });
  win.on('closed', () => (win = null));

  // The window only ever shows our own page; anything else opens in the browser.
  const outside = (url) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
  };
  win.webContents.setWindowOpenHandler(({ url }) => {
    outside(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => {
    if (e.url.startsWith(HOME)) return;
    e.preventDefault();
    outside(e.url);
  });

  void win.loadURL(HOME + (waiting ?? ''));
  waiting = null;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => go(routeOf(linkIn(argv)) ?? win?.webContents.getURL().split(HOME)[1] ?? ''));
  app.on('open-url', (e, url) => {
    e.preventDefault();
    const route = routeOf(url);
    if (route) go(route);
  });
  app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
  app.on('activate', () => app.isReady() && !win && open());

  // Not awaited: Electron only becomes ready once this module has finished loading.
  void app.whenReady().then(ready);
}

function ready() {
  protocol.handle('app', serve(join(here, '../dist')));
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done) =>
    done(permission === 'clipboard-sanitized-write'),
  );
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'clipboard-sanitized-write');
  if (app.isPackaged) app.setAsDefaultProtocolClient('loafstack');
  app.setAboutPanelOptions({
    applicationName: 'Loafstack',
    applicationVersion: app.getVersion(),
    version: '',
    credits: 'Học System Design, CI/CD và bảo mật API qua một xe bánh mì.',
  });
  Menu.setApplicationMenu(
    buildMenu({
      go,
      press: (keyCode) => {
        const modifiers = ['control'];
        win?.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
        win?.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
      },
    }),
  );
  open();
}
