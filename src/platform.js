// What the phone itself does: notifications, the closed-app service, location, sharing.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { L, pref } from './core.js';
import { putGps } from './cloud.js';
export const native = Capacitor.isNativePlatform();
const dev = registerPlugin('SalamaDevice'); let watch = null, note = '';
export const gpsNote = () => note;
export async function background(on, again) {
  if (!native) { if (on && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); return; }
  try { if (on) await dev.askNotify(); await dev.background({ on: !!on, title: L('Uchumika Salama is on', 'Uchumika Salama inafanya kazi'), text: L('You will be told about your children and your school.', 'Utajulishwa kuhusu watoto wako na shule yako.') }); } catch (e) { console.warn('background', e); }
}
export async function trip(on, name) {
  note = '';
  if (native) { try { const r = await dev.trip({ on, text: on ? L('Sharing the location of ', 'Inashirikisha eneo la ') + (name || L('the bus', 'basi')) : '' }); if (on && !r.ok) note = L('Location is not allowed on this phone, so parents cannot see the bus. Allow it in the phone’s settings.', 'Eneo halijaruhusiwa kwenye simu hii, hivyo wazazi hawaoni basi. Ruhusu kwenye mipangilio ya simu.'); } catch (e) { console.warn('trip', e); } return; }
  if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; } if (!on || !navigator.geolocation) return; let last = 0;
  note = L('Keep this page open: a browser stops sending the location when it is closed. The Android app does not.', 'Acha ukurasa huu wazi: kivinjari huacha kutuma eneo kikifungwa. Programu ya Android haiachi.');
  watch = navigator.geolocation.watchPosition(p => { const g = pref.get('gps', null), t = Date.now(); if (!g || t - last < 18000 || !navigator.onLine) return; last = t; putGps(g.sid, g.bus, { lat: p.coords.latitude, lng: p.coords.longitude, at: t, v: Math.round((p.coords.speed || 0) * 3.6) }).catch(e => console.warn('gps', e?.code)); }, () => { note = L('Location is not allowed in this browser.', 'Eneo halijaruhusiwa kwenye kivinjari hiki.'); }, { enableHighAccuracy: true, maximumAge: 10000 });
}
export const battery = () => dev.battery().catch(() => {});
export async function shareText(text) { if (native) { await dev.share({ text }); return 'shared'; } if (navigator.share) { try { await navigator.share({ text }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'shared'; } } await navigator.clipboard.writeText(text); return 'copied'; }
export function show(title, body) { try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch {} }
