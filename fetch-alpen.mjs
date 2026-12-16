// Fetches the 14-day snowfall at 2,000 m for the 39 ski resorts (Open-Meteo) and the measured snow depth at twelve well-known
// stations (SLF / GeoSphere, via our own /api/snow-stations) and writes data/alpen.json, used by alpen.mjs in the blog build.
// The same file runs on weersvooruitzicht.nl and weathertell.com. Runs via safe-fetch; a failure keeps the committed data.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const map = fs.existsSync(path.join(root, 'ski-resorts')) ? 'ski-resorts' : 'wintersport';
const resorts = fs.readdirSync(path.join(root, map), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => {
  const f = path.join(root, map, e.name, 'index.html');
  const m = fs.existsSync(f) && fs.readFileSync(f, 'utf8').match(/(?:WINTERSPORT|SKI)=(\{.*?\});<\/script>/);
  const c = m && JSON.parse(m[1]);
  return c && c.item ? { slug: e.name, ...c.item } : null;
}).filter(Boolean);
if (resorts.length < 30) throw new Error(`te weinig skigebieden (${resorts.length})`);
const q = k => resorts.map(r => r[k]).join(',');
const haal = () => fetch(`https://api.open-meteo.com/v1/forecast?latitude=${q('lat')}&longitude=${q('lon')}&elevation=${resorts.map(() => 2000).join(',')}&daily=snowfall_sum&forecast_days=14&timezone=Europe%2FAmsterdam`, { signal: AbortSignal.timeout(60000) });
// The build asks Open-Meteo a lot in a short time; on 'too many requests' wait for the next minute and try again.
let res = await haal();
for (let i = 0; i < 2 && res.status === 429; i++) { console.log('alpen: 429, over 65 seconden opnieuw'); await new Promise(r => setTimeout(r, 65000)); res = await haal(); }
const j = await res.json();
if (!res.ok || !Array.isArray(j) || j.length !== resorts.length) throw new Error(`Open-Meteo ${res.status}`);
const st = await (await fetch('https://www.weersvooruitzicht.nl/api/snow-stations', { signal: AbortSignal.timeout(60000) })).json();
const som = (xs, n) => Math.round(xs.slice(0, n).reduce((a, b) => a + (b || 0), 0));
const gebieden = resorts.map((r, i) => ({ slug: r.slug, naam: r.name, dorp: r.elev, s5: som(j[i].daily.snowfall_sum, 5), s7: som(j[i].daily.snowfall_sum, 7), s14: som(j[i].daily.snowfall_sum, 14) }));
const metingen = Object.fromEntries(Object.entries(st.stations || {}).filter(([, v]) => v.hs != null).map(([k, v]) => [k, { hs: v.hs, at: v.at.slice(0, 10) }]));
if (Object.keys(metingen).length < 8) throw new Error('te weinig metingen');
const opgehaald = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
fs.writeFileSync(path.join(root, 'data', 'alpen.json'), `${JSON.stringify({ opgehaald, tot: j[0].daily.time.at(-1), gebieden, metingen })}\n`);
console.log(`alpen: ${gebieden.length} skigebieden, ${Object.keys(metingen).length} metingen`);
