// Firebase: sign-in, live data, and every change. firestore.rules decides on the server what each person may do.
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, sendEmailVerification, updatePassword, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager, waitForPendingWrites, disableNetwork, enableNetwork, doc, collection, getDoc, getDocFromServer, getDocs, getCountFromServer, setDoc, updateDoc, deleteDoc, writeBatch, onSnapshot, query, where, orderBy, limit, arrayUnion, arrayRemove, deleteField } from 'firebase/firestore';
import { firebaseConfig as real } from './firebase-config.js';
import { newId, newCode, ymd, uniq, locked, ALL, FT, now, clockOff, setClock } from './core.js';

export const ADMIN = 'economistlushiku@gmail.com';
const EMU = typeof EMULATOR !== 'undefined' && EMULATOR, cfg = EMU ? { apiKey: 'demo', projectId: 'demo-salama', authDomain: 'demo-salama.firebaseapp.com' } : real;
export const configured = !/PASTE/.test(cfg.apiKey);
const authOf = a => { const x = getAuth(a); if (EMU) connectAuthEmulator(x, 'http://127.0.0.1:9099', { disableWarnings: true }); return x; };
let app, auth, db;
function init() {
  if (app) return; app = initializeApp(cfg); auth = authOf(app);
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }), ignoreUndefinedProperties: true });
  if (EMU) connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
const alias = (t, v) => `${t}.${v}@uchumika-salama.example.com`; // never receives mail
const obj = s => Object.fromEntries(s.docs.map(d => [d.id, { ...d.data(), id: d.id }]));
export const empty = () => ({ classes: {}, buses: {}, vehicles: {}, students: {}, contacts: {}, days: {}, reasons: {}, alerts: {}, msgs: {}, staff: {}, gps: {}, free: {} });
export const S = { ready: false, user: null, adm: false, verify: false, gone: false, pid: null, me: null, asst: null, schools: {}, acc: {}, links: null, assist: {}, log: [], pending: false };
let base = [], per = {}, tell = () => {}, unsent = 0;
const bad = e => { console.warn('sync', e?.code || e); if (e?.code && e.code !== 'permission-denied') tell(e); };
const on = (q, f, no) => onSnapshot(q, f, e => { bad(e); no?.(e); });

// The sign-in token carries the server's time. A phone with a wrong date would otherwise write on the wrong day.
let checked = 0;
export async function checkClock() {
  const u = auth?.currentUser; if (!u || !navigator.onLine || (EMU && window.__noskew) || Math.abs(Date.now() - checked) < 36e5) return;
  try { const a = Date.now(), r = await u.getIdTokenResult(true), b = Date.now(); if (b - a > 15000 || b < a) return; checked = b; const off = Date.parse(r.issuedAtTime) + 500 - (a + b) / 2, v = Math.abs(off) < 60000 ? 0 : Math.round(off); if (Math.abs(v - clockOff()) > 5000) { setClock(v); tell(); } } catch (e) { console.info('clock', e?.code); }
}
// After a long sleep or a new day the old connection may be dead without knowing it. Open a new one.
let woke = 0;
export async function wake() { if (!db || !navigator.onLine) return; checkClock(); if (Math.abs(Date.now() - woke) < 60000) return; woke = Date.now(); try { await disableNetwork(db); } catch {} finally { await enableNetwork(db).catch(() => {}); } }

// ---------- who is signed in ----------
export function start(changed) {
  tell = changed; init();
  onAuthStateChanged(auth, u => {
    base.forEach(f => f()); Object.values(per).flat().forEach(f => f()); base = []; per = {};
    Object.assign(S, { user: u, adm: false, verify: false, gone: false, pid: null, me: null, asst: null, schools: {}, acc: {}, links: null, assist: {}, log: [], ready: !u });
    if (!u) return tell(); checkClock();
    if (u.email === ADMIN) { if (!u.emailVerified) { S.verify = true; S.ready = true; return tell(); } S.adm = true; S.pid = 'admin'; S.me = { name: 'Uchumika' }; S.ready = true;
      base.push(on(collection(db, 'schools'), s => { S.schools = obj(s); tell(); }), on(collection(db, 'assist'), s => { S.assist = obj(s); tell(); }), on(query(collection(db, 'log'), orderBy('at', 'desc'), limit(100)), s => { S.log = s.docs.map(d => d.data()); tell(); })); return tell(); }
    base.push(on(doc(db, 'logins', u.uid), s => {
      if (!s.exists()) { if (s.metadata.fromCache) return; S.gone = true; S.ready = true; return tell(); }
      if (S.pid) return; const pid = S.pid = s.data().pid;
      base.push(on(doc(db, 'people', pid), d => { S.me = d.data(); fin(); }), on(doc(db, 'assist', pid), d => { S.asst = d.exists() ? { ...d.data(), id: pid } : null; asstSchools(); fin(); }), on(collection(db, 'people', pid, 'schools'), d => { S.links = obj(d); links(); fin(); }));
    }));
  });
}
const fin = () => { if (S.me && S.links) S.ready = true; tell(); };
function links() {
  for (const id of Object.keys(S.links)) if (!per[id]) per[id] = [on(doc(db, 'schools', id), d => { if (d.exists()) S.schools[id] = { ...d.data(), id }; else delete S.schools[id]; tell(); }), on(doc(db, 'schools', id, 'access', S.pid), d => { if (d.exists()) S.acc[id] = d.data(); else delete S.acc[id]; tell(); })];
  for (const id of Object.keys(per)) if (id !== '_a' && !S.links[id]) { per[id].forEach(f => f()); delete per[id]; delete S.acc[id]; }
}
function asstSchools() {
  per._a?.forEach(f => f()); const a = S.asst; per._a = []; if (!a?.active) return;
  const put = (id, d) => { S.schools[id] = { ...d, id }; };
  if (a.schools.length) per._a = a.schools.map(id => on(doc(db, 'schools', id), d => { if (d.exists()) put(id, d.data()); tell(); }));
  else per._a = [on(collection(db, 'schools'), s => { s.docs.forEach(d => put(d.id, d.data())); tell(); })];
}
export const asstOn = () => S.asst?.active && !(S.asst.untilAt && now() > S.asst.untilAt);
// Every role this person has, in every school.
export function roles() {
  const out = []; if (asstOn()) out.push({ k: 'asst', id: 'asst' });
  for (const sid of Object.keys(S.links || {})) { const s = S.schools[sid], a = S.acc[sid]; if (!s || s.gone || !a) continue;
    if (a.perms.length || (a.title && !a.cls.length && !a.bus.length)) out.push({ k: 'lead', id: sid + 'lead', sid, a, s });
    a.cls.forEach(c => out.push({ k: 'cls', id: sid + c, sid, ref: c, a, s })); a.bus.forEach(b => out.push({ k: 'bus', id: sid + b, sid, ref: b, a, s }));
    if (a.par) out.push({ k: 'par', id: sid + 'par', sid, a, s, live: a.live && s.ft.parentStatus }); }
  return out;
}
export async function signIn(id, pw, t) {
  init(); if (id.includes('@')) return (await signInWithEmailAndPassword(auth, id.trim().toLowerCase(), pw)).user;
  if (!t) throw { code: 'auth/invalid-credential' };
  const p = await getDocFromServer(doc(db, 'phones', t)); if (!p.exists()) throw { code: 'auth/invalid-credential' };
  return (await signInWithEmailAndPassword(auth, alias(t, p.data().v), pw)).user;
}
export async function signUpAdmin(pw) { init(); const { user } = await createUserWithEmailAndPassword(auth, ADMIN, pw); await sendEmailVerification(user); }
export const resend = () => sendEmailVerification(auth.currentUser);
export async function checkVerified() { await auth.currentUser.reload(); if (auth.currentUser.emailVerified) { await auth.currentUser.getIdToken(true); location.reload(); return true; } return false; }
export const forgotAdmin = () => { init(); return sendPasswordResetEmail(auth, ADMIN); };
export const leave = () => signOut(auth);
export async function changePw(old, pw) { const u = auth.currentUser; if (old != null) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, old)); await updatePassword(u, pw); if (!S.adm && S.me?.temp) await updateDoc(doc(db, 'people', S.pid), { temp: false }); }

// ---------- live data for one role ----------
const col = (s, ...c) => collection(db, 'schools', s, ...c), at = (s, ...c) => doc(db, 'schools', s, ...c);
// bg: the closed-app part needs only what makes notifications.
export function openRole(c, D, changed, bg) {
  const subs = [], me = S.pid, d = ymd(), q = (...x) => query(...x), w = (k, x) => subs.push(on(x, s => { D[k] = obj(s); changed(); })), many = (k, l) => l.forEach((x, i) => { const part = {}; subs.push(on(x, s => { part.v = obj(s); parts[k][i] = part.v; D[k] = Object.assign({}, ...parts[k]); changed(); })); }), parts = { msgs: [] };
  const s = c.sid; if (!s || (c.k !== 'asst' && locked(S.schools[s]))) return () => {};
  w('classes', col(s, 'classes')); w('buses', col(s, 'buses'));
  if (c.k === 'asst') { w('vehicles', col(s, 'vehicles')); w('students', col(s, 'students')); w('contacts', q(col(s, 'contacts'), where('by', '==', me))); if (S.asst.can.includes('head')) w('staff', col(s, 'access')); return () => subs.forEach(f => f()); }
  const box = [q(col(s, 'msgs'), where('to', 'array-contains', me), where('mo', '==', d.slice(0, 7)))];
  const p = c.a.perms, office = p.some(x => ['manage', 'register', 'alerts', 'trips', 'notify'].includes(x));
  if (!bg) box.push(q(col(s, 'msgs'), where('from', '==', me), where('mo', '==', d.slice(0, 7))));
  if (c.k === 'lead') {
    if (p.includes('alerts')) box.push(q(col(s, 'msgs'), where('to', 'array-contains', 'office'), where('mo', '==', d.slice(0, 7))));
    if (office && (!bg || p.includes('alerts'))) w('alerts', q(col(s, 'alerts'), where('date', '==', d)));
    if (!bg && office) { w('vehicles', col(s, 'vehicles')); w('students', col(s, 'students')); w('days', q(col(s, 'days'), where('date', '==', d))); w('staff', col(s, 'access')); if (['register', 'manage', 'alerts'].some(x => p.includes(x))) w('reasons', q(col(s, 'reasons'), where('date', '==', d))); }
  } else {
    const [k, v] = c.k === 'cls' ? ['cid', c.ref] : c.k === 'bus' ? ['bus', c.ref] : ['par', me], has = c.k === 'par' ? 'array-contains' : '==', sk = k === 'cid' ? 'cls' : k;
    if (c.k !== 'par' || c.live) w('days', q(col(s, 'days'), where(k, has, v), where('date', '==', d)));
    w('alerts', q(col(s, 'alerts'), where(k, has, v), where('date', '==', d)));
    if (c.k === 'par' || !bg) w('students', q(col(s, 'students'), where(sk, has, v)));
    if (!bg) { if (c.k !== 'par') w('contacts', q(col(s, 'contacts'), where(sk, '==', v))); if (c.k === 'bus') { w('vehicles', col(s, 'vehicles')); w('free', q(col(s, 'students'), where('ride', '==', true), where('bus', '==', null))); } w('reasons', q(col(s, 'reasons'), where(k, has, v), where('date', '==', d), ...(c.k === 'bus' ? [where('both', '==', true)] : []))); }
  }
  many('msgs', box); return () => subs.forEach(f => f());
}
// The map listens to a bus only while the map is on screen, to spare data.
export function watchGps(s, ids, D, changed) { D.gps = {}; const f = ids.map(b => on(at(s, 'gps', b), d => { if (d.exists()) D.gps[b] = d.data(); else delete D.gps[b]; changed(); }, () => { delete D.gps[b]; changed(); })); return () => f.forEach(x => x()); }
export const putGps = (s, b, g) => setDoc(at(s, 'gps', b), g);

// ---------- changes ----------
// Saved on this phone at once and sent when there is a connection. The bus keeps working where the network drops.
function send(p) { unsent++; S.pending = true; p.then(() => pref_synced()).catch(e => { console.error(e); tell({ code: e.code || 'save' }); }).finally(() => { if (!--unsent) S.pending = false; tell(); }); }
const pref_synced = () => { try { localStorage.setItem('salama-synced', now()); } catch {} };
export function watchPending() { init(); S.pending = true; waitForPendingWrites(db).then(() => { if (!unsent) S.pending = false; tell(); }).catch(() => {}); }
export function mark(sid, s, patch, ev, date = ymd()) {
  const v = Object.fromEntries(Object.entries(patch).map(([k, x]) => [k, x === null ? deleteField() : x]));
  send(setDoc(at(sid, 'days', date + '_' + s.id), { date, mo: date.slice(0, 7), stu: s.id, name: s.name, cid: s.cls, bus: s.bus || null, par: s.par, by: S.pid, ...v, ...(ev ? { ev: arrayUnion({ at: now(), by: S.pid, n: S.me.name, ...ev }) } : {}) }, { merge: true }));
}
export function alarm(sid, s, k, x, patch = {}) {
  mark(sid, s, { ...patch, lost: true });
  send(setDoc(at(sid, 'alerts', ymd() + '_' + s.id + '_' + k), { date: ymd(), stu: s.id, name: s.name, cid: s.cls, bus: s.bus || null, par: s.par, k, x: x || '', at: now(), by: S.pid, who: S.me.name, open: true }, { mergeFields: ['date', 'stu', 'name', 'cid', 'bus', 'par', 'k', 'x', 'at', 'by', 'who', 'open'] }));
}
export const closeAlert = (sid, a, note) => send(updateDoc(at(sid, 'alerts', a.id), { open: false, end: now(), note, endBy: S.pid }));
export const busSet = (sid, id, v, ev, fresh) => send(updateDoc(at(sid, 'buses', id), { ...v, ...(ev ? { ev: fresh ? [{ at: now(), by: S.pid, n: S.me.name, ...ev }] : arrayUnion({ at: now(), by: S.pid, n: S.me.name, ...ev }) } : {}) }));
export const stopGps = (sid, id) => send(deleteDoc(at(sid, 'gps', id)));
export const regSet = (sid, id, reg) => send(updateDoc(at(sid, 'classes', id), { reg }));
export function absent(sid, s, date, r, x, both) {
  send(setDoc(at(sid, 'reasons', date + '_' + s.id), { date, stu: s.id, name: s.name, cid: s.cls, bus: s.bus || null, par: s.par, r, x, both, by: S.pid, at: now() }));
  mark(sid, s, { abs: true, late: null }, { k: 'abs' }, date);
}
export const message = (sid, to, text, g) => { const id = newId(); send(setDoc(at(sid, 'msgs', id), { from: S.pid, fn: S.me.name, to, text, g, at: now(), mo: ymd().slice(0, 7) })); };
export async function monthDays(sid, cid, mo) { return (await getDocs(query(col(sid, 'days'), where('cid', '==', cid), where('mo', '==', mo)))).docs.map(d => d.data()); }
export async function contact(sid, id) { const d = await getDoc(at(sid, 'contacts', id)); return d.data() || { list: [] }; }

// ---------- accounts ----------
// Creating an account signs it in, so it happens in a second, temporary app and the person here stays signed in.
async function newLogin(t, pw, from) {
  const tmp = initializeApp(cfg, 'add' + newId()), a = authOf(tmp);
  try { for (let v = from; ; v++) { try { return { uid: (await createUserWithEmailAndPassword(a, alias(t, v), pw)).user.uid, v }; } catch (e) { if (e.code !== 'auth/email-already-in-use' || v > from + 30) throw e; } } }
  finally { await signOut(a).catch(() => {}); deleteApp(tmp); }
}
const need = () => { if (!navigator.onLine) throw { code: 'offline' }; };
export const phoneKnown = async t => (await getDocFromServer(doc(db, 'phones', t))).exists();
// Finds the person with this phone number, or prepares a new account. Adds its writes to the batch.
async function person(b, sid, name, t, issued) {
  need(); const p = await getDocFromServer(doc(db, 'phones', t));
  if (p.exists()) { const pid = p.data().pid; if (sid) { const a = await getDoc(at(sid, 'access', pid)); if (!a.exists()) b.update(doc(db, 'people', pid), { multi: true, via: sid }); return { pid, acc: a.data() }; } return { pid }; }
  const pid = newId(), code = newCode(), n = await newLogin(t, code, 1);
  b.set(doc(db, 'people', pid), { name, tel: t, uid: n.uid, temp: true, home: sid || '', multi: false, at: now() }); b.set(doc(db, 'logins', n.uid), { pid, via: sid || '' }); b.set(doc(db, 'phones', t), { v: n.v, pid, via: sid || '' });
  issued.push({ name, tel: t, code }); return { pid };
}
function give(b, sid, p, name, t, add) {
  const o = p.acc; b.set(doc(db, 'people', p.pid, 'schools', sid), { name: S.schools[sid]?.name || add.sname || '' });
  if (o) { const u = {}; if (add.par) u.par = true; if (add.perms) u.perms = add.perms; if (add.title) u.title = add.title; if (add.cls) u.cls = arrayUnion(add.cls); if (add.bus) u.bus = arrayUnion(add.bus); b.update(at(sid, 'access', p.pid), u); }
  else b.set(at(sid, 'access', p.pid), { name, tel: t, title: add.title || '', perms: add.perms || [], cls: add.cls ? [add.cls] : [], bus: add.bus ? [add.bus] : [], par: !!add.par, live: true, at: now() });
}
const logTo = (b, sid, en, sw) => { if (S.adm || asstOn()) b.set(doc(db, 'log', newId()), { at: now(), by: S.pid, who: S.me.name, sid: sid || '', en, sw }); };
const own = () => S.adm ? {} : { by: S.pid };
export async function saveSchool(v) { // a new school with its first leader
  const b = writeBatch(db), sid = newId(), issued = [], p = await person(b, '', v.name, v.tel, issued);
  if (!issued.length) b.update(doc(db, 'people', p.pid), { multi: true, via: 'admin' }); else b.update(doc(db, 'people', p.pid), { home: sid });
  b.set(doc(db, 'schools', sid), { name: v.sname, area: v.area, tel: v.stel || v.tel, ft: Object.fromEntries(Object.keys(FT).map(k => [k, true])), stopAt: 0, untilAt: 0, max: 0, gone: false, at: now() });
  give(b, sid, p, v.name, v.tel, { perms: ALL, title: v.title, sname: v.sname }); logTo(b, sid, `${v.sname}: registered, full control given to ${v.name}`, `${v.sname}: imesajiliwa, udhibiti kamili kwa ${v.name}`); await b.commit(); return { sid, issued };
}
export async function saveStaff(sid, v) { const b = writeBatch(db), issued = [], p = await person(b, sid, v.name, v.tel, issued); give(b, sid, p, v.name, v.tel, { perms: v.perms, title: v.title }); logTo(b, sid, `added ${v.title} at ${S.schools[sid].name}`, `ameongeza ${v.title}, ${S.schools[sid].name}`); await b.commit(); return issued; }
export async function editStaff(sid, pid, v) { const b = writeBatch(db); b.update(at(sid, 'access', pid), v); await b.commit(); }
export async function dropStaff(sid, m) { const b = writeBatch(db); if (m.par || m.cls.length || m.bus.length) b.update(at(sid, 'access', m.id), { perms: [], title: '' }); else { b.delete(at(sid, 'access', m.id)); b.delete(doc(db, 'people', m.id, 'schools', sid)); } await b.commit(); }
async function charge(b, sid, kind, id, old, v, issued) { // puts a person in charge of a class or a bus
  const p = await person(b, sid, v.name, v.tel, issued); if (old === p.pid) return p;
  give(b, sid, p, v.name, v.tel, { [kind]: id }); if (old) b.update(at(sid, 'access', old), { [kind]: arrayRemove(id) }); return p;
}
export async function saveClass(sid, id, old, v) { const b = writeBatch(db), issued = [], nid = id || newId(), p = await charge(b, sid, 'cls', nid, old?.pid, v, issued), d = { name: v.cname, pid: p.pid, tname: v.name, tel: v.tel }; id ? b.update(at(sid, 'classes', id), d) : (b.set(at(sid, 'classes', nid), { ...d, ...own() }), logTo(b, sid, `added class ${v.cname} at ${S.schools[sid].name}`, `ameongeza darasa ${v.cname}, ${S.schools[sid].name}`)); await b.commit(); return issued; }
export async function saveBus(sid, id, old, v) { const b = writeBatch(db), issued = [], nid = id || newId(), p = await charge(b, sid, 'bus', nid, old?.pid, v, issued), d = { name: v.bname, stops: v.stops, title: v.title, pid: p.pid, aname: v.name, tel: v.tel }; id ? b.update(at(sid, 'buses', id), d) : (b.set(at(sid, 'buses', nid), { ...d, day: null, trip: null, share: true, ev: [], ...own() }), logTo(b, sid, `added route ${v.bname} at ${S.schools[sid].name}`, `ameongeza njia ${v.bname}, ${S.schools[sid].name}`)); await b.commit(); return issued; }
export async function saveVehicle(sid, id, v) { need(); const b = writeBatch(db); id ? b.update(at(sid, 'vehicles', id), v) : (b.set(at(sid, 'vehicles', newId()), { ...v, ...own() }), logTo(b, sid, `added bus ${v.plate} at ${S.schools[sid].name}`, `ameongeza basi ${v.plate}, ${S.schools[sid].name}`)); await b.commit(); }
export async function saveStudent(sid, id, v) {
  const b = writeBatch(db), issued = [], list = [];
  for (const g of v.parents) { const p = await person(b, sid, g.name, g.tel, issued); if (list.some(x => x.pid === p.pid)) continue; if (!p.acc?.par) give(b, sid, p, g.name, g.tel, { par: true }); list.push({ pid: p.pid, name: g.name, tel: g.tel }); }
  const k = id || newId(), d = { name: v.name, cls: v.cls, ride: !!v.ride, bus: v.ride && v.bus || null, stop: v.stop || 0, par: list.map(x => x.pid), off: false }, c = { cls: v.cls, bus: d.bus, list };
  if (id) { b.update(at(sid, 'students', k), d); b.set(at(sid, 'contacts', k), { ...c, ...(v.by ? { by: v.by } : {}) }, { merge: true }); } else { b.set(at(sid, 'students', k), { ...d, by: S.pid, at: now() }); b.set(at(sid, 'contacts', k), { ...c, by: S.pid }); logTo(b, sid, `registered a student in ${v.cname}, ${S.schools[sid].name}`, `amesajili mwanafunzi ${v.cname}, ${S.schools[sid].name}`); }
  await b.commit(); return issued;
}
export async function assignBus(sid, id, bus, stop, bname) { need(); const b = writeBatch(db); b.update(at(sid, 'students', id), { bus, stop }); b.update(at(sid, 'contacts', id), { bus }); logTo(b, sid, `put a student on ${bname}, ${S.schools[sid].name}`, `ameweka mwanafunzi ${bname}, ${S.schools[sid].name}`); await b.commit(); }
// Bus staff: put children who use the school bus on their own route, change the stop, or take a child off. One write per child,
// so that a child another route has just taken does not stop the others.
export async function takeKids(sid, bus, ids, stop) {
  need(); const r = await Promise.allSettled(ids.map(id => { const b = writeBatch(db); b.update(at(sid, 'students', id), { bus, stop }); b.update(at(sid, 'contacts', id), { bus }); return b.commit(); }));
  const no = ids.filter((_, i) => r[i].status === 'rejected'); if (no.length === ids.length) throw r[0].reason; return no;
}
export async function stopSet(sid, id, stop) { need(); await updateDoc(at(sid, 'students', id), { stop }); }
export async function leaveBus(sid, id) { need(); const b = writeBatch(db); b.update(at(sid, 'students', id), { bus: null, stop: 0, ride: true }); b.update(at(sid, 'contacts', id), { bus: null }); await b.commit(); }
// Where the child lives. It is kept with the parents' phone numbers, so only the child's own staff can read it.
export const placeSet = (sid, id, p) => send(updateDoc(at(sid, 'contacts', id), { place: { lat: p.lat, lng: p.lng, by: S.pid, at: now() } }));
export async function dropStudent(sid, s) { need(); const b = writeBatch(db); b.update(at(sid, 'students', s.id), { off: true, ride: false, bus: null, par: [] }); b.delete(at(sid, 'contacts', s.id)); await b.commit(); }
export async function remove(sid, what, o) { need(); const b = writeBatch(db); b.delete(at(sid, what, o.id)); const k = { classes: 'cls', buses: 'bus' }[what]; if (k && o.pid) b.update(at(sid, 'access', o.pid), { [k]: arrayRemove(o.id) }); await b.commit(); }
export async function resetPw(pid, t, name) {
  need(); const p = await getDocFromServer(doc(db, 'people', pid)), ph = await getDocFromServer(doc(db, 'phones', t)), code = newCode(), n = await newLogin(t, code, ph.data().v + 1), b = writeBatch(db);
  b.set(doc(db, 'logins', n.uid), { pid, via: '' }); b.update(doc(db, 'phones', t), { v: n.v }); b.delete(doc(db, 'logins', p.data().uid)); b.update(doc(db, 'people', pid), { uid: n.uid, temp: true });
  if (S.adm) logTo(b, '', `new password given to ${name}`, `nywila mpya kwa ${name}`); await b.commit(); return [{ name, tel: t, code }];
}

// ---------- main administrator ----------
export function watchSchool(sid, cb) { const o = { access: null, n: {} }, f = on(col(sid, 'access'), s => { o.access = obj(s); cb(o); }); for (const [k, x] of [['students', query(col(sid, 'students'), where('off', '==', false))], ['buses', col(sid, 'vehicles')], ['today', query(col(sid, 'days'), where('date', '==', ymd()))]]) getCountFromServer(x).then(r => { o.n[k] = r.data().count; cb(o); }).catch(bad); return f; }
export const countToday = async sid => { need(); return (await getCountFromServer(query(col(sid, 'days'), where('date', '==', ymd())))).data().count; };
export async function schoolSet(sid, v, en, sw) { need(); const b = writeBatch(db), n = S.schools[sid].name; b.update(doc(db, 'schools', sid), v); logTo(b, sid, `${n}: ${en}`, `${n}: ${sw}`); await b.commit(); }
export async function accessSet(sid, pid, v, en, sw) { need(); const b = writeBatch(db), n = S.schools[sid].name; b.update(at(sid, 'access', pid), v); logTo(b, sid, `${n}: ${en}`, `${n}: ${sw}`); await b.commit(); }
export async function announce(sids, text) { need(); const b = writeBatch(db); for (const s of sids) b.set(at(s, 'msgs', newId()), { from: 'admin', fn: 'Uchumika', to: ['office'], text, g: 'Office', at: now(), mo: ymd().slice(0, 7) }); logTo(b, '', 'message sent: ' + text, 'ujumbe umetumwa: ' + text); await b.commit(); }
export async function saveAssist(id, v) {
  const b = writeBatch(db), issued = []; let pid = id, d = { can: v.can, schools: v.schools, untilAt: v.untilAt };
  if (!id) { const p = await person(b, '', v.name, v.tel, issued); pid = p.pid; if (S.assist[pid]) throw { code: 'already' }; Object.assign(d, { name: v.name, tel: v.tel, active: true, at: now() }); if (!issued.length) b.update(doc(db, 'people', pid), { multi: true, via: 'admin' }); }
  b.set(doc(db, 'assist', pid), d, { merge: true }); logTo(b, '', `assistant ${v.name}: ${id ? 'access changed' : 'added'}`, `msaidizi ${v.name}: ${id ? 'ruhusa zimebadilishwa' : 'ameongezwa'}`); await b.commit(); return issued;
}
export async function assistSet(a, on) { need(); const b = writeBatch(db); b.update(doc(db, 'assist', a.id), { active: on }); logTo(b, '', `assistant ${a.name}: access ${on ? 'on' : 'off'}`, `msaidizi ${a.name}: ruhusa ${on ? 'imewashwa' : 'imezimwa'}`); await b.commit(); }
export async function assistDrop(a) { need(); const b = writeBatch(db); b.delete(doc(db, 'assist', a.id)); logTo(b, '', `assistant ${a.name}: removed`, `msaidizi ${a.name}: ameondolewa`); await b.commit(); }
// Removes every record of a deleted school, and the accounts of people who belong to no other school.
export async function erase(sid) {
  need(); const n = S.schools[sid].name, acc = (await getDocs(col(sid, 'access'))).docs;
  for (const a of acc) { const p = await getDoc(doc(db, 'people', a.id)), b = writeBatch(db); b.delete(doc(db, 'people', a.id, 'schools', sid)); if (p.exists() && !p.data().multi && p.data().home === sid && !S.assist[a.id]) { b.delete(doc(db, 'logins', p.data().uid)); b.delete(doc(db, 'phones', p.data().tel)); b.delete(p.ref); } await b.commit(); }
  for (const c of ['gps', 'msgs', 'alerts', 'reasons', 'days', 'contacts', 'students', 'buses', 'vehicles', 'classes', 'access']) { const l = (await getDocs(col(sid, c))).docs; for (let i = 0; i < l.length; i += 300) { const b = writeBatch(db); l.slice(i, i + 300).forEach(d => b.delete(d.ref)); await b.commit(); } }
  const b = writeBatch(db); b.delete(doc(db, 'schools', sid)); logTo(b, '', `${n}: erased for good`, `${n}: imefutwa kabisa`); await b.commit();
}
