/* Uchumika Salama for Windows.
 * A small server on this computer only (bundled node.exe) serves the same app the phones use, and Microsoft Edge (or
 * Chrome) shows it in its own window. It signs in to the same Firebase project as the phones. desk.ps1 (hidden
 * PowerShell) gives the tray icon and the pop-ups. A hidden window keeps watching for alerts when the main one is closed. */
'use strict';
const os = require('os'), fs = require('fs'), path = require('path'), net = require('net'), http = require('http');
const { exec, spawn } = require('child_process');
process.title = 'Uchumika Salama';
const APP = 'Uchumika Salama', USER = os.userInfo().username, STARTED = Date.now();
const WWW = path.join(__dirname, 'www'), VERSION = require('./package.json').version;
const PANEL_ONLY = process.argv.includes('--panel');
const DIR = path.join(process.env.APPDATA || os.homedir(), 'UchumikaSalama'); fs.mkdirSync(DIR, { recursive: true });
const DESK = path.join(DIR, 'desk.json'), SET = path.join(DIR, 'settings.json'), LOG = path.join(DIR, 'log.txt');
let bg = false; try { bg = !!JSON.parse(fs.readFileSync(SET, 'utf8')).bg; } catch { /* first time */ }
let bgSeen = 0, bgTried = 0, notes = [];
try { if (fs.statSync(LOG).size > 5e5) fs.rmSync(LOG); } catch { /* no log yet */ }
const log = t => { console.log(t); try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + t + '\n'); } catch { /* no log */ } };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const free = port => new Promise(res => { const s = net.createServer(); s.once('error', () => res(false)); s.once('listening', () => s.close(() => res(true))); s.listen(port, '127.0.0.1'); });

// An app window without an address bar, with its own profile so the sign-in is kept; the normal browser if neither starts.
function openWindow(url, extra) {
  if (process.platform !== 'win32') return log('Window: ' + url);
  const flags = ` --app="${url}" --user-data-dir="${path.join(DIR, 'browser')}" ${extra} --no-first-run --no-default-browser-check --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling,WebContentsForceDark,AutoDarkMode`;
  exec('start "" msedge' + flags, e1 => { if (e1) exec('start "" chrome' + flags, e2 => { if (e2) exec(`start "" "${url}"`); }); });
}
const openMain = port => openWindow(`http://localhost:${port}/`, '--window-size=1120,800');
const openBg = port => { if (bg && Date.now() - Math.max(bgSeen, bgTried) > 12000) { bgTried = Date.now(); openWindow(`http://localhost:${port}/background.html`, '--window-position=-32000,-32000 --window-size=300,200'); } };

function serve(port) {
  const srv = http.createServer((req, res) => {
    // only this program's own pages may talk to it, not a website open in a browser
    const own = [`localhost:${port}`, `127.0.0.1:${port}`], o = req.headers.origin;
    if (!own.includes(req.headers.host) || (o && !own.includes(o.replace('http://', '')))) { res.writeHead(403); return res.end(); }
    const u = new URL(req.url, 'http://localhost'), post = req.method === 'POST';
    if (u.pathname === '/api/status') {
      if (u.searchParams.has('bg')) bgSeen = Date.now();
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({ app: APP, user: USER, version: VERSION, bg, watching: Date.now() - bgSeen < 12000 }));
    }
    if (u.pathname.startsWith('/api/')) {
      if (!post) { res.writeHead(405); return res.end(); }
      let body = ''; req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
      req.on('end', () => {
        let j = {}; try { j = JSON.parse(body || '{}'); } catch { /* bad data */ }
        res.end('ok');
        if (u.pathname === '/api/quit') setTimeout(() => process.exit(0), 200);
        else if (u.pathname === '/api/open') openMain(port);
        else if (u.pathname === '/api/bg') { bg = !!j.on; try { fs.writeFileSync(SET, JSON.stringify({ bg })); } catch (e) { log('settings: ' + e.message); } if (!bg) bgSeen = bgTried = 0; openBg(port); }
        else if (u.pathname === '/api/notify') { notes = notes.concat({ id: Math.max(Date.now(), (notes.at(-1)?.id || 0) + 1), title: String(j.title || APP), body: String(j.body || ''), ring: String(j.ring || '') }).slice(-40); try { fs.writeFileSync(DESK, JSON.stringify({ instant: notes })); } catch (e) { log('notify: ' + e.message); } }
      });
      return;
    }
    let f; try { f = path.normalize(path.join(WWW, decodeURIComponent(u.pathname.replace(/\/$/, '/index.html')))); } catch { res.writeHead(400); return res.end(); }
    if (!f.startsWith(WWW + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(buf); // no caching, so a new version shows at once
    });
  });
  return new Promise((ok, bad) => { srv.once('error', bad); srv.listen(port, '127.0.0.1', ok); });
}
function startDesk(port) {
  if (process.platform !== 'win32') return;
  const ch = spawn('powershell', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', path.join(__dirname, 'desk.ps1'), '-Data', DESK, '-Port', String(port), '-Icon', path.join(__dirname, 'salama.ico'), '-Dir', DIR, '-Parent', String(process.pid), '-Since', String(STARTED)], { stdio: 'ignore', windowsHide: true });
  ch.on('error', e => log('Tray icon: ' + e.message)); ch.on('exit', code => log('Tray icon closed (' + code + ')'));
  process.on('exit', () => { try { ch.kill(); } catch { /* gone */ } });
}
(async () => {
  let port = 8147; // the same address every time, so the sign-in and the offline copy are kept
  for (let i = 0; i < 20 && !(await free(port)); i++) {
    try {
      const at = `http://localhost:${port}/api/`, j = await (await fetch(at + 'status', { signal: AbortSignal.timeout(3000) })).json();
      if (j.app === APP && j.user === USER) {
        if (j.version === VERSION) { log('Already running'); if (!PANEL_ONLY) await fetch(at + 'open', { method: 'POST' }); return process.exit(0); }
        log('Closing the older version'); await fetch(at + 'quit', { method: 'POST' }).catch(() => {});
        for (let k = 0; k < 20 && !(await free(port)); k++) await wait(250);
        if (await free(port)) break;
      }
    } catch { /* another program uses this port */ }
    port++;
  }
  try { await serve(port); } catch (e) { log('Could not start: ' + e.message); return process.exit(1); }
  log(`${APP} ${VERSION} started at http://localhost:${port}/`);
  if (!PANEL_ONLY) openMain(port);
  setTimeout(() => openBg(port), PANEL_ONLY ? 400 : 6000);
  setInterval(() => openBg(port), 60000); // brings the hidden window back if it was closed
  startDesk(port);
})();
