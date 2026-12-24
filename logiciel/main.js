// MeeTracks en logiciel : la même appli que dans le navigateur, dans sa propre fenêtre.
const { app, BrowserWindow, protocol, session, net, Menu } = require('electron');
const path = require('node:path'), { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, 'app'), HOME = 'app://meetracks/index.html';
const ours = u => { try { const x = new URL(u); return x.protocol === 'app:' && x.host === 'meetracks'; } catch { return false; } };

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.setAppUserModelId('com.meetunes.meetracks');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('web-contents-created', (_, c) => { c.setWindowOpenHandler(() => ({ action: 'deny' })); c.on('will-navigate', (e, u) => { if (!ours(u)) e.preventDefault(); }); });
  app.whenReady().then(() => {
    protocol.handle('app', q => {
      const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(q.url).pathname)));
      if (!ours(q.url) || !f.startsWith(ROOT + path.sep)) return new Response('Interdit', { status: 403 });
      return net.fetch(pathToFileURL(f).toString());
    });
    // seul le micro est autorisé, et seulement pour MeeTracks
    const ok = (p, u) => ours(u) && ['media', 'persistent-storage', 'speaker-selection'].includes(p);
    session.defaultSession.setPermissionRequestHandler((c, p, cb, d) => cb(ok(p, d.requestingUrl || c.getURL()) && !(d.mediaTypes || []).includes('video')));
    session.defaultSession.setPermissionCheckHandler((_, p, origin) => ok(p, origin));
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({ width: 1400, height: 860, minWidth: 380, minHeight: 560, backgroundColor: '#0B0B0F', title: 'MeeTracks', icon: path.join(ROOT, 'icon-512.png'), show: false, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
    win.once('ready-to-show', () => { win.maximize(); win.show(); });
    // laisse à l'appli le temps d'enregistrer le projet avant de fermer
    let closing = false; win.on('close', e => { if (closing) return; e.preventDefault(); closing = true; Promise.race([win.webContents.executeJavaScript('window.mt?.flush?.()').catch(() => {}), new Promise(r => setTimeout(r, 3000))]).finally(() => win.destroy()); });
    win.loadURL(HOME);
  });
  app.on('window-all-closed', () => app.quit());
}
