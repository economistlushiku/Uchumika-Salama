// The map: MapLibre with OpenFreeMap (OpenStreetMap data). No key and no card. Kept on one element between redraws.
let el, map, lib, marks = {}, fitted = '', loading;
export async function show(host, buses) {
  if (!el) { el = document.createElement('div'); el.id = 'map'; } if (el.parentNode !== host) host.append(el); map?.resize();
  if (!map) { if (!loading) loading = import('maplibre-gl').then(m => { lib = m.default || m; }); await loading; if (!el.isConnected) return; if (!map) { try { map = new lib.Map({ container: el, style: 'https://tiles.openfreemap.org/styles/liberty', center: [39.25, -6.8], zoom: 10, attributionControl: { compact: true } }); } catch (e) { el.textContent = 'Map: ' + e.message; return; } map.addControl(new lib.NavigationControl({ showCompass: false })); map.on('error', e => console.info('map', e.error?.message)); } }
  for (const k of Object.keys(marks)) if (!buses.some(b => b.id === k)) { marks[k].remove(); delete marks[k]; }
  for (const b of buses) { if (!marks[b.id]) { const d = document.createElement('div'); d.className = 'busmark'; marks[b.id] = new lib.Marker({ element: d, anchor: 'bottom' }).setLngLat([b.lng, b.lat]).addTo(map); } marks[b.id].getElement().textContent = b.label; marks[b.id].setLngLat([b.lng, b.lat]); }
  const k = buses.map(b => b.id).join(); if (k && k !== fitted) { fitted = k; const w = new lib.LngLatBounds(); buses.forEach(b => w.extend([b.lng, b.lat])); map.fitBounds(w, { padding: 70, maxZoom: 15, animate: false }); } else if (buses.length === 1 && !map.getBounds().contains([buses[0].lng, buses[0].lat])) map.panTo([buses[0].lng, buses[0].lat]);
}
export function close() { if (el?.parentNode) el.remove(); fitted = ''; }
