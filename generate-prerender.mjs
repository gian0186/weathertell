// Build step: puts the data that the browser scripts load into the HTML, so crawlers and visitors without JavaScript see
// real numbers instead of "Loading..." and "--". The scripts still replace everything with live data in the browser.
//   - city pages (/weather/<city>/), the homepage and the forecast tool pages (app.js): day rows, the "today" block,
//     the narratives where the page has them and the day advice. The current ("now") temperature stays in the browser.
//   - /hay-fever/ pages (hay-fever.js): today's pollen cards and the 5-day table.
//   - /snow-depth/ (snow-depth.js): measured snow depth from our own /api/snow-stations.
//   - /water-temperature/ (water-temp.js): sea surface temperatures.
// Open-Meteo, batched. SKIP_FORECAST=1 skips; any failure leaves that part of the pages as it is.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const write = (rel, html) => fs.writeFileSync(path.join(root, rel), html, 'utf8');
// Up to 3 attempts: Open-Meteo sometimes answers 429/503 for a moment.
const getJson = async url => {
  for (let attempt = 1; ; attempt++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 60)}`); return await r.json(); }
    catch (e) { if (attempt >= 3) throw e; await new Promise(res => setTimeout(res, 15000 * attempt)); }
  }
};
const dirs = d => fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d), { withFileTypes: true }).filter(e => e.isDirectory() && fs.existsSync(path.join(root, d, e.name, 'index.html'))).map(e => `${d}/${e.name}/index.html`) : [];

const labels = { 0: 'Sunny', 1: 'Mostly sunny', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Foggy', 48: 'Foggy', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm' };
const fullDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const rnd = (v, f = '--') => Number.isFinite(v) ? Math.round(v) : f;
const F = c => rnd(c * 9 / 5 + 32);
const cf = c => `${rnd(c)}°C (${F(c)}°F)`;
const mph = kmh => rnd(kmh * 0.621, 0);
const mm = v => `${(Number.isFinite(v) ? v : 0).toFixed(1)} mm`;
const dayOf = iso => new Date(`${iso}T12:00:00Z`).getUTCDay();
const fullDate = iso => { const d = new Date(`${iso}T12:00:00Z`); return `${fullDays[d.getUTCDay()]} ${d.getUTCDate()} ${shortMonths[d.getUTCMonth()]}`; };
const sunH = s => ((Number.isFinite(s) ? s : 0) / 3600).toFixed(1);

const fillWeather = (html, city, d) => {
  if (!d || !d.time || d.time.length < 7) return html;
  let h = html;
  const set = (re, val) => { h = h.replace(re, (...m) => m[1] + val + m[m.length - 3]); };
  const n = Math.min(Number((h.match(/<body[^>]*data-forecast-days="(\d+)"/) || [])[1]) || 14, d.time.length);
  const lab = i => labels[d.weather_code[i]] || 'Changeable';
  const p = i => rnd(d.precipitation_probability_max[i], 0);
  const today = `Today (${fullDate(d.time[0])}) in ${city}: ${lab(0).toLowerCase()}, with a high of ${cf(d.temperature_2m_max[0])} and a low of ${cf(d.temperature_2m_min[0])}. Expect ${mm(d.precipitation_sum[0])} of rain (${p(0)}% chance), ${sunH(d.sunshine_duration[0])} hours of sunshine and wind up to ${mph(d.wind_speed_10m_max[0])} mph.`;
  const tomorrow = `Tomorrow (${fullDate(d.time[1])}), the high in ${city} will be ${cf(d.temperature_2m_max[1])} and the low ${cf(d.temperature_2m_min[1])}, ${lab(1).toLowerCase()}. ${mm(d.precipitation_sum[1])} of rain is expected with ${sunH(d.sunshine_duration[1])} hours of sunshine. The chance of rain is ${p(1)}%.`;
  const avg = a => { const f = a.filter(Number.isFinite); return f.length ? f.reduce((x, y) => x + y, 0) / f.length : NaN; };
  const p7 = d.precipitation_sum.slice(0, 7);
  const rainDays = p7.filter(v => Number.isFinite(v) && v >= 1).length, sunnyDays = d.sunshine_duration.slice(0, 7).filter(v => Number.isFinite(v) && v / 3600 >= 6).length;
  const week = `Over the coming week, the average high in ${city} is expected to be around ${cf(avg(d.temperature_2m_max.slice(0, 7)))} and the average low around ${cf(avg(d.temperature_2m_min.slice(0, 7)))}. ${mm(p7.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0))} of rain is expected, spread across ${rainDays} day${rainDays === 1 ? '' : 's'}, with ${sunnyDays} mostly sunny day${sunnyDays === 1 ? '' : 's'}.`;
  const idx = (arr, better) => arr.slice(0, n).reduce((b, v, i) => Number.isFinite(v) && (!Number.isFinite(arr[b]) || better(v, arr[b])) ? i : b, 0);
  const warm = idx(d.temperature_2m_max, (a, b) => a > b), cold = idx(d.temperature_2m_min, (a, b) => a < b);
  const extremes = `The warmest day in the ${n}-day forecast for ${city} is ${fullDate(d.time[warm])} at ${cf(d.temperature_2m_max[warm])}. The coldest night falls on ${fullDate(d.time[cold])} at ${cf(d.temperature_2m_min[cold])}.`;
  const dayText = i => `<strong>${fullDate(d.time[i])}:</strong> ${lab(i).toLowerCase()}, a high of ${cf(d.temperature_2m_max[i])} and a low of ${cf(d.temperature_2m_min[i])}. ${p(i)}% chance of rain${Number.isFinite(d.precipitation_sum[i]) && d.precipitation_sum[i] >= 0.1 ? `, about ${mm(d.precipitation_sum[i])}` : ''}, wind up to ${mph(d.wind_speed_10m_max[i])} mph and ${Math.round((d.sunshine_duration[i] || 0) / 3600)} hours of sunshine.`;
  const sat = d.time.findIndex(iso => dayOf(iso) === 6);
  const weekend = sat >= 0 && d.time[sat + 1] ? `${dayOf(d.time[0]) === 0 ? `It is still the weekend in ${city} today. ${dayText(0)} Next weekend in ${city}:` : sat === 0 ? `This weekend in ${city}:` : `The coming weekend in ${city}:`} ${dayText(sat)} ${dayText(sat + 1)}${sat >= 5 ? ' The weekend is still several days away, so the forecast may change.' : ''}` : '';
  set(/(<p id="narrativeNow">)[^<]*(<\/p>)/, today);
  set(/(<p id="narrativeTomorrow">)[^<]*(<\/p>)/, tomorrow);
  set(/(<p id="narrativeWeek">)[^<]*(<\/p>)/, week);
  set(/(<p id="narrativeExtremes">)[^<]*(<\/p>)/, extremes);
  if (weekend) set(/(<p id="narrativeWeekend">)(?:[^<]|<\/?strong>)*(<\/p>)/, weekend);
  const maxs = d.temperature_2m_max.slice(0, n).filter(Number.isFinite), mins = d.temperature_2m_min.slice(0, n).filter(Number.isFinite);
  const gMax = maxs.length ? Math.max(...maxs) : 20, gMin = mins.length ? Math.min(...mins) : 0, span = Math.max(1, gMax - gMin);
  const rows = d.time.slice(0, n).map((iso, i) => {
    const lo = Number.isFinite(d.temperature_2m_min[i]) ? (d.temperature_2m_min[i] - gMin) / span * 100 : 0;
    const hi = Number.isFinite(d.temperature_2m_max[i]) ? (d.temperature_2m_max[i] - gMin) / span * 100 : 100;
    const x = new Date(`${iso}T12:00:00Z`);
    return `<article class="forecast-row"><div class="forecast-summary"><span class="day">${i === 0 ? 'Today' : fullDays[x.getUTCDay()]}<small>${x.getUTCDate()} ${shortMonths[x.getUTCMonth()]}</small></span><div class="forecast-icon"></div><p class="forecast-desc">${lab(i)}</p><div class="temp-range"><strong>${rnd(d.temperature_2m_max[i])}°</strong><span class="range-track"><span class="range-fill" style="left:${lo.toFixed(1)}%;right:${(100 - hi).toFixed(1)}%"></span></span><span class="range-min">${rnd(d.temperature_2m_min[i])}°</span></div><div class="forecast-meta"><div class="rain-meter"><span class="rain-track"><span class="rain-fill" style="width:${p(i)}%"></span></span><span class="rain-value">${p(i)}%</span></div><span class="wind-value">Wind ${rnd(d.wind_speed_10m_max[i], 0)} km/h</span></div></div></article>`;
  }).join('');
  set(/(<div class="forecast-grid[^"]*" id="forecastGrid">)(?:<!-- pr -->[\s\S]*?<!-- \/pr -->)?(<\/div>)/, `<!-- pr -->${rows}<!-- /pr -->`);
  // "Today" block: the rain chance and strongest wind of the day; the current temperatures are live values.
  set(/(<strong id="rainChance">)[^<]*(<\/strong>)/, `${p(0)}%`);
  set(/(<strong id="windSpeed">)[^<]*(<\/strong>)/, `up to ${mph(d.wind_speed_10m_max[0])} mph`);
  set(/(<strong id="currentTemp">)[^<]*(<\/strong>)/, '--°');
  set(/(<strong id="feelsLike">)[^<]*(<\/strong>)/, '--°');
  set(/(<p id="currentSummary">)[^<]*(<\/p>)/, `Today ${lab(0).toLowerCase()}, ${rnd(d.temperature_2m_min[0])} to ${rnd(d.temperature_2m_max[0])}°C`);
  set(/(<span id="updatedText">)[^<]*(<\/span>)/, `Forecast for ${fullDate(d.time[0])}`);
  if (d.sunrise && d.sunset) set(/(<strong id="daylightText">)[^<]*(<\/strong>)/, `${d.sunrise[0].slice(11, 16)} — ${d.sunset[0].slice(11, 16)}`);
  set(/(<p id="insightText">)[^<]*(<\/p>)/, `${p(0) < 30 ? `It should stay mostly dry in ${city} today.` : `An umbrella isn't a bad idea in ${city} today.`} Tomorrow brings a high of ${cf(d.temperature_2m_max[1])} with a ${p(1)}% chance of rain.`);
  return h;
};

if (!process.env.SKIP_FORECAST) {
  // 1. Forecast pages.
  try {
    const pages = ['index.html', '7-day-forecast/index.html', '14-day-forecast/index.html', 'weekend-forecast/index.html', ...dirs('weather'), ...dirs('weather').map(r => r.replace('/index.html', '/14-day-forecast/index.html')), '10-day-forecast/index.html', ...dirs('weather').map(r => r.replace('/index.html', '/10-day-forecast/index.html'))].filter(r => fs.existsSync(path.join(root, r)));
    const items = pages.map(rel => {
      const html = read(rel), body = (html.match(/<body[^>]*>/) || [''])[0];
      const a = k => (body.match(new RegExp(`data-${k}="([^"]*)"`)) || [])[1];
      return { rel, html, city: a('location-name') || 'London', lat: Number(a('latitude')) || 51.5074, lon: Number(a('longitude')) || -0.1278 };
    });
    let n = 0;
    for (let i = 0; i < items.length; i += 50) {
      const batch = items.slice(i, i + 50);
      const params = new URLSearchParams({ latitude: batch.map(x => x.lat).join(','), longitude: batch.map(x => x.lon).join(','), timezone: 'auto', forecast_days: '14', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,precipitation_sum,sunshine_duration,sunrise,sunset' });
      const json = await getJson(`https://api.open-meteo.com/v1/forecast?${params}`);
      const list = Array.isArray(json) ? json : [json];
      batch.forEach((it, k) => { const out = fillWeather(it.html, it.city, list[k] && list[k].daily); if (out !== it.html) { write(it.rel, out); n++; } });
    }
    console.log(`Prerender: forecast filled on ${n} of ${items.length} pages`);
  } catch (e) { console.warn(`Prerender: forecast pages not updated (${e.message})`); }

  // 2. Hay fever.
  try {
    const types = [['grass_pollen', 'Grass', '🌾', [10, 50, 150]], ['birch_pollen', 'Birch', '🌳', [30, 100, 500]], ['alder_pollen', 'Alder', '🌳', [30, 100, 500]], ['mugwort_pollen', 'Mugwort', '🌿', [5, 20, 50]], ['ragweed_pollen', 'Ragweed', '🌿', [5, 20, 50]]];
    const level = ([lo, hi, vhi], v) => !Number.isFinite(v) ? ['--', ''] : v < lo ? ['Low', 'pollen-low'] : v < hi ? ['Moderate', 'pollen-moderate'] : v < vhi ? ['High', 'pollen-high'] : ['Very high', 'pollen-very-high'];
    const rank = { '--': -1, Low: 0, Moderate: 1, High: 2, 'Very high': 3 };
    const sd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const items = ['hay-fever/index.html', ...dirs('hay-fever')].filter(r => fs.existsSync(path.join(root, r))).map(rel => {
      const h = read(rel), g = re => (h.match(re) || [])[1];
      return { rel, h, name: g(/POLLEN_LOCATION = \{ name: "([^"]+)"/) || 'London', lat: Number(g(/POLLEN_LOCATION = \{[^}]*latitude: ([\d.-]+)/)) || 51.5074, lon: Number(g(/POLLEN_LOCATION = \{[^}]*longitude: ([\d.-]+)/)) || -0.1278 };
    });
    let n = 0;
    for (let i = 0; i < items.length; i += 50) {
      const batch = items.slice(i, i + 50);
      const params = new URLSearchParams({ latitude: batch.map(x => x.lat).join(','), longitude: batch.map(x => x.lon).join(','), timezone: 'auto', forecast_days: '5', hourly: types.map(t => t[0]).join(',') });
      const json = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`);
      const list = Array.isArray(json) ? json : [json];
      batch.forEach((it, k) => {
        const hourly = list[k] && list[k].hourly; if (!hourly || !hourly.time) return;
        const dmax = (key, d) => { const v = (hourly[key] || []).slice(d * 24, d * 24 + 24).filter(Number.isFinite); return v.length ? Math.max(...v) : NaN; };
        let dayCount = Math.min(5, Math.floor(hourly.time.length / 24));
        while (dayCount > 1 && types.every(t => !Number.isFinite(dmax(t[0], dayCount - 1)))) dayCount--;
        let worst = '--';
        const cards = types.map(([key, label, icon, th]) => { const v = dmax(key, 0), [l, c] = level(th, v); if (rank[l] > rank[worst]) worst = l; return `<div class="pollen-card ${c}"><span class="pollen-icon">${icon}</span><div><h4>${label}</h4><strong>${l}</strong><span class="pollen-value">${Number.isFinite(v) ? `${v.toFixed(1)} grains/m³` : 'no data'}</span></div></div>`; }).join('');
        const head = Array.from({ length: dayCount }, (_, d) => { const x = new Date(`${hourly.time[d * 24].slice(0, 10)}T12:00:00Z`); return `<th>${d === 0 ? 'Today' : `${sd[x.getUTCDay()]} ${x.getUTCDate()}/${x.getUTCMonth() + 1}`}</th>`; }).join('');
        const rows = types.map(([key, label, icon, th]) => `<tr><td>${icon} ${label}</td>${Array.from({ length: dayCount }, (_, d) => { const [l, c] = level(th, dmax(key, d)); return `<td class="${c}">${l}</td>`; }).join('')}</tr>`).join('');
        let h = it.h;
        h = h.replace(/(<div[^>]*id="pollenCurrentCards"[^>]*>)(?:<!-- pr -->[\s\S]*?<!-- \/pr -->)?(<\/div>)/, (m, a, b) => `${a}<!-- pr -->${cards}<!-- /pr -->${b}`);
        h = h.replace(/(<table[^>]*id="pollenForecastTable"[^>]*>)[\s\S]*?(<\/table>)/, (m, a, b) => `${a}<thead><tr><th>Type</th>${head}</tr></thead><tbody>${rows}</tbody>${b}`);
        h = h.replace(/(id="pollenArtLabel">)[^<]*</, (m, a) => `${a}${worst === '--' ? 'no data' : worst}<`);
        h = h.replace(/(id="pollenUpdatedText">)[^<]*</, (m, a) => `${a}Forecast for ${it.name}<`);
        if (h !== it.h) { write(it.rel, h); n++; }
      });
    }
    console.log(`Prerender: pollen filled on ${n} of ${items.length} pages`);
  } catch (e) { console.warn(`Prerender: hay fever not updated (${e.message})`); }

  // 3. Snow depth (measured).
  try {
    const rel = 'snow-depth/index.html';
    let h = read(rel);
    const st = (await getJson('https://www.weathertell.com/api/snow-stations')).stations;
    if (!st) throw new Error('no stations');
    const setCell = (attr, key, text, cls) => { h = h.replace(new RegExp(`<(td|span)([^>]*\\b${attr}="${key}"[^>]*)>[^<]*</\\1>`, 'g'), (m, tag, attrs) => { let a = attrs.replace(/\s*class="ws-has-snow"/, ''); if (cls) a += ` class="${cls}"`; return `<${tag}${a}>${text}</${tag}>`; }); };
    let withSnow = 0, total = 0, noData = 0, best = null;
    for (const key of new Set([...h.matchAll(/data-hs="([^"]+)"/g)].map(m => m[1]))) {
      const s = st[key], name = (h.match(new RegExp(`data-hs="${key}" data-n="([^"]*)"`)) || [])[1] || key;
      if (!s || s.hs === null) { setCell('data-hs', key, 'no reading', ''); noData++; continue; }
      setCell('data-hs', key, `${s.hs} cm`, s.hs >= 1 ? 'ws-has-snow' : '');
      total++; if (s.hs >= 1) withSnow++; if (!best || s.hs > best.hs) best = { hs: s.hs, name };
      if (s.prev != null) { const diff = s.hs - s.prev; setCell('data-hsd', key, diff === 0 ? '0 cm' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} cm`, ''); }
      if (s.at) { const d = new Date(s.at); setCell('data-hst', key, s.daily ? `${d.getUTCDate()} ${shortMonths[d.getUTCMonth()]} (daily reading)` : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }), ''); }
    }
    if (total) h = h.replace(/(<p id="hsSummary"[^>]*>)[^<]*(<\/p>)/, (m, a, b) => a + (withSnow === 0 ? `Right now none of the ${total} stations with a recent reading show snow on the ground. That is normal outside the ski season.` : `${withSnow} of the ${total} stations with a recent reading show snow on the ground. The deepest measured snow depth is ${best.hs} cm at ${best.name}.`) + (noData ? ` ${noData} station(s) currently have no snow depth reported, which is common outside the ski season.` : '') + b);
    write(rel, h);
    console.log(`Prerender: snow depth filled (${total} stations)`);
  } catch (e) { console.warn(`Prerender: snow depth not updated (${e.message})`); }

  // 4. Water temperature.
  try {
    const rel = 'water-temperature/index.html';
    let h = read(rel);
    const cfg = JSON.parse(h.match(/WATERTEMP=(\{.*?\});/)[1]);
    const json = await getJson(`https://marine-api.open-meteo.com/v1/marine?latitude=${cfg.items.map(r => r.lat).join(',')}&longitude=${cfg.items.map(r => r.lon).join(',')}&current=sea_surface_temperature`);
    const fmt = (t, u) => t == null ? '–' : u === 'F' ? `${Math.round(t * 9 / 5 + 32)}°F` : `${Math.round(t * 10) / 10}°C`;
    let warmest = null;
    (Array.isArray(json) ? json : [json]).forEach((loc, i) => {
      const t = loc && loc.current ? loc.current.sea_surface_temperature : null;
      h = h.replace(new RegExp(`(data-watertemp="${cfg.items[i].slug}">)[^<]*<`), (m, a) => `${a}${fmt(t, 'C')} / ${fmt(t, 'F')}<`);
      if (t != null && (!warmest || t > warmest.t)) warmest = { t, name: cfg.items[i].name };
    });
    h = h.replace(/(id="watertempUpdated">)[^<]*</, (m, a) => `${a}Updated: ${new Date().toLocaleDateString('en-GB', { timeZone: 'UTC' })}<`);
    if (warmest) h = h.replace(/(id="watertempWarmest">)[^<]*</, (m, a) => `${a}${warmest.name} (${fmt(warmest.t, 'C')})<`);
    write(rel, h);
    console.log('Prerender: water temperatures filled');
  } catch (e) { console.warn(`Prerender: water temperature not updated (${e.message})`); }
}
