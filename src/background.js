// The part that keeps working when the app is closed. Android opens it in a hidden page from SalamaService.
import { S, start, wake, roles, openRole, empty, putGps } from './cloud.js';
import { feed, rings, pref, ymd, locked, now } from './core.js';
const desk = !window.SalamaBg && !EMULATOR && location.hostname === 'localhost'; // the hidden window of the Windows program
const native = window.SalamaBg || (desk && { idle() {}, notify(title, body, ring, sticky) { if (sticky || Date.now() - pref.get('front', 0) > 12000) fetch('/api/notify', { method: 'POST', body: JSON.stringify({ title, body, ring }) }).catch(() => {}); } }); let open = {}, day = ymd(), t = 0;
function tellAll() {
  const seen = pref.get('told', []); let add = [];
  for (const { c, D } of Object.values(open)) for (const n of feed(c, D, S.pid)) {
    if (seen.includes(n.id) || add.includes(n.id)) continue; add.push(n.id);
    if (now() - n.at > (n.alert ? 12 : 3) * 36e5) continue; const r = rings(n);
    if (r && pref.get('push', {}).on !== false) native.notify(S.schools[n.sid]?.name || 'Uchumika Salama', n.text, r, !!(n.alert || n.act));
  }
  if (add.length) pref.set('told', [...seen, ...add].slice(-600));
}
const later = () => { clearTimeout(t); t = setTimeout(tellAll, 700); };
function sync() {
  if (S.ready && (!S.user || S.gone || S.adm)) { stop(); return native.idle(); }
  if (!S.ready) return; const want = Object.fromEntries(roles().filter(c => c.sid && !locked(c.s)).map(c => [c.id + (c.live ? 1 : 0) + c.a.perms.join(), c]));
  for (const k of Object.keys(open)) if (!want[k]) { open[k].f(); delete open[k]; }
  for (const [k, c] of Object.entries(want)) if (!open[k]) { const D = empty(); open[k] = { c, D, f: () => {} }; open[k].f = openRole(c, D, later, true); }
}
const stop = () => { Object.values(open).forEach(o => o.f()); open = {}; };
let tick = Date.now();
setInterval(() => { const slept = Date.now() - tick > 240000; tick = Date.now(); if (ymd() !== day) { day = ymd(); stop(); wake(); } else if (slept) wake(); sync(); }, 60000);
// The matron's or driver's phone: Android hands over a position, and it is sent only while the trip runs.
let last = null;
window.salamaGps = (lat, lng, speed, acc) => {
  const g = pref.get('gps', null); if (!g || g.date !== ymd() || !navigator.onLine || acc > 150) return;
  const t = now(), far = last ? Math.hypot((lat - last.lat) * 111e3, (lng - last.lng) * 111e3 * Math.cos(lat * Math.PI / 180)) : 1e9;
  if (t - (last?.at || 0) < 18000 || (far < 30 && t - last.at < 90000)) return;
  last = { lat, lng, at: t }; putGps(g.sid, g.bus, { lat, lng, at: t, v: Math.round((speed || 0) * 3.6) }).catch(e => console.warn('gps', e?.code));
};
const go = () => start(() => { sync(); later(); });
if (!desk) { if (native) go(); }
else navigator.locks.request('salama-background', { ifAvailable: true }, l => { // one hidden window only; it closes itself when the program quits
  if (!l) return window.close(); go(); let lost = 0;
  const beat = () => fetch('/api/status?bg=1').then(r => r.json()).then(j => { lost = 0; if (!j.bg) window.close(); else if (j.version !== VERSION) location.reload(); }).catch(() => { if (++lost > 2) window.close(); });
  beat(); setInterval(beat, 5000); return new Promise(() => {});
});
