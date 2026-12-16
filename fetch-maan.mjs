// Cloud forecast (ECMWF ensemble, 51 runs, via Open-Meteo) for the evenings of 23 and 24 December 2026, the Christmas Eve supermoon.
// Writes data/maan.json, used by maan.mjs in the blog build. Same file on weersvooruitzicht.nl and weathertell.com.
// Runs via safe-fetch; a failure keeps the committed data. After 24 December it does nothing.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd(), en = fs.existsSync(path.join(root, 'ski-resorts'));
const plaatsen = en
  ? [['New York', 40.71, -74.01], ['Boston', 42.36, -71.06], ['Washington', 38.91, -77.04], ['Atlanta', 33.75, -84.39], ['Miami', 25.76, -80.19], ['Chicago', 41.88, -87.63], ['Minneapolis', 44.98, -93.27], ['Dallas', 32.78, -96.8], ['Denver', 39.74, -104.99], ['Phoenix', 33.45, -112.07], ['Los Angeles', 34.05, -118.24], ['Seattle', 47.61, -122.33], ['London', 51.51, -0.13], ['Edinburgh', 55.95, -3.19]]
  : [['Groningen', 53.22, 6.57], ['Leeuwarden', 53.2, 5.8], ['Amsterdam', 52.37, 4.9], ['Utrecht', 52.09, 5.12], ['Enschede', 52.22, 6.89], ['Rotterdam', 51.92, 4.48], ['Vlissingen', 51.44, 3.57], ['Eindhoven', 51.44, 5.48], ['Maastricht', 50.85, 5.69]];
const dagen = ['2026-12-23', '2026-12-24'];
const nu = new Date().toISOString().slice(0, 10);
if (nu > '2026-12-24') console.log('maan: voorbij, niets te doen');
else {
  const url = `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${plaatsen.map(p => p[1])}&longitude=${plaatsen.map(p => p[2])}&hourly=cloud_cover&models=ecmwf_ifs025&timezone=auto&start_date=2026-12-23&end_date=2026-12-24`;
  const haal = () => fetch(url, { signal: AbortSignal.timeout(60000) });
  let res = await haal();
  for (let i = 0; i < 2 && res.status === 429; i++) { console.log('maan: 429, over 65 seconden opnieuw'); await new Promise(r => setTimeout(r, 65000)); res = await haal(); }
  const j = await res.json();
  if (!res.ok || !Array.isArray(j) || j.length !== plaatsen.length) throw new Error(`Open-Meteo ${res.status}`);
  const uit = {};
  plaatsen.forEach(([naam], k) => {
    const h = j[k].hourly, leden = Object.keys(h).filter(x => x.startsWith('cloud_cover'));
    // Per evening (17:00-23:00 local time): median cloud cover and the share of runs with at least one hour of 50% cloud or less.
    uit[naam] = dagen.map(dag => {
      const idx = h.time.map((t, i) => (t >= `${dag}T17:00` && t <= `${dag}T23:00` ? i : -1)).filter(i => i >= 0);
      const runs = leden.map(l => idx.map(i => h[l][i]).filter(v => v != null)).filter(r => r.length >= 6);
      if (runs.length < 40) throw new Error(`te weinig berekeningen voor ${naam}`);
      const gem = runs.map(r => r.reduce((a, b) => a + b, 0) / r.length).sort((a, b) => a - b);
      return { wolk: Math.round(gem[gem.length >> 1]), gat: Math.round(100 * runs.filter(r => r.some(v => v <= 50)).length / runs.length) };
    });
  });
  fs.writeFileSync(path.join(root, 'data', 'maan.json'), `${JSON.stringify({ opgehaald: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }), plaatsen: uit })}\n`);
  console.log(`maan: ${plaatsen.length} plaatsen`);
}
