// The map: MapLibre with OpenFreeMap (OpenStreetMap data). No key and no card. Kept on one element between redraws.
let el, map, lib, marks = {}, fitted = '', loading;
const load = () => (loading ||= import('maplibre-gl').then(m => { lib = m.default || m; }));
const STYLE = 'https://tiles.openfreemap.org/styles/liberty';
// homes: only bus staff pass these, for the children on their own route.
export async function show(host, buses, homes = []) {
  if (!el) { el = document.createElement('div'); el.id = 'map'; } if (el.parentNode !== host) host.append(el); map?.resize();
  if (!map) { await load(); if (!el.isConnected) return; if (!map) { try { map = new lib.Map({ container: el, style: STYLE, center: [39.25, -6.8], zoom: 10, attributionControl: { compact: true } }); } catch (e) { el.textContent = 'Map: ' + e.message; return; } map.addControl(new lib.NavigationControl({ showCompass: false })); map.on('error', e => console.info('map', e.error?.message)); } }
  const all = [...homes.map(h => ({ ...h, home: true })), ...buses];
  for (const k of Object.keys(marks)) if (!all.some(b => b.id === k)) { marks[k].remove(); delete marks[k]; }
  for (const b of all) { if (!marks[b.id]) { const d = document.createElement('div'); d.className = b.home ? 'homemark' : 'busmark'; marks[b.id] = new lib.Marker({ element: d, anchor: 'bottom' }).setLngLat([b.lng, b.lat]).addTo(map); } marks[b.id].getElement().textContent = b.label; marks[b.id].setLngLat([b.lng, b.lat]); }
  const k = all.map(b => b.id).join(); if (k && k !== fitted) { fitted = k; const w = new lib.LngLatBounds(); all.forEach(b => w.extend([b.lng, b.lat])); map.fitBounds(w, { padding: 70, maxZoom: 15, animate: false }); } else if (buses.length === 1 && !map.getBounds().contains([buses[0].lng, buses[0].lat])) map.panTo([buses[0].lng, buses[0].lat]);
}
export function close() { if (el?.parentNode) el.remove(); fitted = ''; }
// Choosing one place: the map moves under a pin that stays in the middle.
let pm = null, moved = false;
export async function pick(host, at) {
  unpick(); await load(); if (!host.isConnected) return; const d = document.createElement('div'); d.className = 'pickmap'; host.prepend(d);
  try { pm = new lib.Map({ container: d, style: STYLE, center: at ? [at.lng, at.lat] : [39.25, -6.8], zoom: at ? 17 : 11, attributionControl: { compact: true } }); } catch (e) { d.remove(); return; }
  pm.addControl(new lib.NavigationControl({ showCompass: false })); pm.on('error', e => console.info('map', e.error?.message)); pm.on('movestart', e => { if (e.originalEvent) moved = true; });
}
export const pickTo = p => { if (pm && !moved) pm.jumpTo({ center: [p.lng, p.lat], zoom: 17 }); };
// Where the pin is, but only once the person or the phone has really put it somewhere.
export const picked = () => pm && moved ? { lat: +pm.getCenter().lat.toFixed(6), lng: +pm.getCenter().lng.toFixed(6) } : null;
export function unpick() { pm?.remove(); pm = null; moved = false; }
