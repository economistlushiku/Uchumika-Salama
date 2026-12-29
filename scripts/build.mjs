// Builds www/ from src/.
import { build } from 'esbuild'; import fs from 'node:fs';
const out = 'www'; for (const f of fs.readdirSync(out)) if (/^(chunk-.*|app|background|sw)\.js$|^style\.css$/.test(f)) fs.rmSync(out + '/' + f);
await build({ entryPoints: { app: 'src/app.js', background: 'src/background.js', style: 'src/style.css' }, outdir: out, bundle: true, splitting: true, format: 'esm', target: ['es2020', 'chrome87', 'safari15'], minify: true, legalComments: 'none', chunkNames: 'chunk-[name]-[hash]', loader: { '.woff2': 'dataurl', '.woff': 'empty' }, define: { EMULATOR: String(process.env.SALAMA_EMU === '1'), VERSION: JSON.stringify(JSON.parse(fs.readFileSync('package.json')).version) } });
const files = ['./', 'index.html', 'logo.svg', 'icons/icon-192.png', ...fs.readdirSync(out).filter(f => /\.(js|css|webmanifest)$/.test(f) && f !== 'background.js')];
fs.writeFileSync(out + '/sw.js', `const V='salama-${Date.now()}',F=${JSON.stringify(files)};
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});`);
console.log('built');
