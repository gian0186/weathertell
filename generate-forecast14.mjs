// 14-day forecast subpage per city: /weather/<city>/14-day-forecast/. Built from the city page (so it shares header,
// footer and the app.js forecast block), without the 24-hour rain chart, the city text and the climate table, plus:
// a day table with how certain each day is, a comparison with what is normal this month (data/city-climate.json,
// ERA5 2015-2024), the nearest cities and a FAQ. Also links every city page to its subpage and lists all subpages on
// /14-day-forecast/. Runs in the build before generate-prerender.mjs (which fills the forecast block); the day table is
// filled here from one batched Open-Meteo request (3-hour cache; SKIP_FORECAST=1 skips it).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const climate = JSON.parse(fs.readFileSync(path.join(root, 'data', 'city-climate.json'), 'utf8'));
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fullDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const labels = { 0: 'Sunny', 1: 'Mostly sunny', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Foggy', 48: 'Foggy', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm' };
const F = c => Math.round(c * 9 / 5 + 32);
const cf = c => `${Math.round(c)}°C (${F(c)}°F)`;
const cf1 = c => `${c.toFixed(1)}°C (${F(c)}°F)`;
const rnd = (v, f = '--') => Number.isFinite(v) ? Math.round(v) : f;
const km = (a1, o1, a2, o2) => { const r = Math.PI / 180; const a = Math.sin((a2 - a1) * r / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin((o2 - o1) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)); };
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Cities from the generated city pages.
const cities = fs.readdirSync(path.join(root, 'weather'), { withFileTypes: true }).filter(e => e.isDirectory() && fs.existsSync(path.join(root, 'weather', e.name, 'index.html'))).map(e => {
  const file = path.join(root, 'weather', e.name, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  const body = html.match(/<body[^>]*>/)[0];
  const a = k => (body.match(new RegExp(`data-${k}="([^"]*)"`)) || [])[1];
  return { slug: e.name, file, html, city: a('location-name'), region: a('location-region'), lat: Number(a('latitude')), lon: Number(a('longitude')) };
}).sort((a, b) => a.city.localeCompare(b.city));

const fetchDaily = async () => {
  if (process.env.SKIP_FORECAST) return {};
  const cacheFile = path.join(os.tmpdir(), 'weathertell-14day-cache.json');
  try { const c = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); if (Date.now() - c.time < 3 * 3600 * 1000 && cities.every(x => c.data[x.slug])) return c.data; } catch {}
  const out = {};
  try {
    for (let i = 0; i < cities.length; i += 50) {
      const batch = cities.slice(i, i + 50);
      const params = new URLSearchParams({ latitude: batch.map(x => x.lat).join(','), longitude: batch.map(x => x.lon).join(','), timezone: 'auto', forecast_days: '14', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,precipitation_sum,sunshine_duration' });
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
      const json = await res.json();
      (Array.isArray(json) ? json : [json]).forEach((x, k) => { if (x && x.daily) out[batch[k].slug] = x.daily; });
    }
    fs.writeFileSync(cacheFile, JSON.stringify({ time: Date.now(), data: out }));
  } catch (e) { console.warn(`14-day: forecast not prefetched (${e.message}); the table is filled in the browser`); }
  return out;
};

const dayTable = (d, normal, month, city) => {
  if (!d || !d.time) return null;
  const sure = i => i < 3 ? ['high', 'is-high'] : i < 7 ? ['fair', 'is-mid'] : i < 10 ? ['low', 'is-low'] : ['trend', 'is-trend'];
  const rows = d.time.map((iso, i) => {
    const x = new Date(`${iso}T12:00:00Z`); const [s, c] = sure(i);
    const mm = Number.isFinite(d.precipitation_sum[i]) ? d.precipitation_sum[i] : 0;
    return `<tr><td><strong>${fullDays[x.getUTCDay()]}</strong> ${months[x.getUTCMonth()].slice(0, 3)} ${x.getUTCDate()}<br>${labels[d.weather_code[i]] || 'Changeable'}</td><td>${rnd(d.temperature_2m_max[i])}° / ${rnd(d.temperature_2m_min[i])}°C<br>${rnd(F(d.temperature_2m_max[i]))}° / ${rnd(F(d.temperature_2m_min[i]))}°F</td><td>${mm.toFixed(1)} mm<br>${rnd(d.precipitation_probability_max[i], 0)}% chance</td><td>${rnd(d.wind_speed_10m_max[i] * 0.621, 0)} mph</td><td>${Number.isFinite(d.sunshine_duration[i]) ? Math.round(d.sunshine_duration[i] / 3600) : '--'} h</td><td><span class="certainty ${c}">${s}</span></td></tr>`;
  }).join('');
  const maxes = d.temperature_2m_max.filter(Number.isFinite);
  if (!maxes.length) return { rows, summary: '' };
  const avg = maxes.reduce((a, b) => a + b, 0) / maxes.length;
  const wet = d.precipitation_sum.filter(v => Number.isFinite(v) && v >= 1).length;
  const x0 = new Date(`${d.time[0]}T12:00:00Z`);
  let summary = `According to the forecast of ${fullDays[x0.getUTCDay()]}, ${months[x0.getUTCMonth()]} ${x0.getUTCDate()}, the average high in ${city} over the next ${maxes.length} days is ${cf1(avg)}`;
  if (normal) { const diff = avg - normal.max; summary += `: ${Math.abs(diff) < 1 ? 'about normal' : `${Math.abs(diff).toFixed(1)}°C (${Math.round(Math.abs(diff) * 1.8)}°F) ${diff > 0 ? 'warmer' : 'colder'} than normal`} for ${month} (normal ${cf1(normal.max)})`; }
  summary += `. On ${wet} of the ${maxes.length} days, at least 1 mm (0.04 in) of rain or snow is expected.`;
  return { rows, summary };
};

const daily = await fetchDaily();
const monthIdx = new Date().getMonth(), month = months[monthIdx];
let made = 0;
for (const c of cities) {
  const { slug, city, region } = c;
  const url = `https://www.weathertell.com/weather/${slug}/14-day-forecast/`;
  const k = climate.plaatsen[slug];
  const normal = k ? k.maanden[monthIdx] : null;
  const nearby = cities.filter(o => o.slug !== slug).map(o => ({ ...o, d: km(c.lat, c.lon, o.lat, o.lon) })).filter(o => o.d < 1500).sort((a, b) => a.d - b.d).slice(0, 5);
  const normalText = normal ? `In ${month}, the average high in ${city} is ${cf1(normal.max)} and the average low ${cf1(normal.min)}, with about ${normal.neerslag} mm (${(normal.neerslag / 25.4).toFixed(1)} in) of rain in the whole month (${climate.bron}, ${climate.periode}). That way you can see at a glance whether the next two weeks will be warmer, colder, wetter or drier than usual.` : '';
  const faq = [
    [`How accurate is the 14-day forecast for ${city}?`, 'The first 3 days are usually reliable, and up to about day 7 the forecast is reasonably good. After that it mainly shows a trend: whether it will be warmer or colder, wetter or drier than normal. For days 10 to 14, look at the overall picture rather than the exact number.'],
    [`How often is the 14-day forecast for ${city} updated?`, 'The forecast is refreshed several times a day with the latest runs of the weather models, via Open-Meteo.'],
    ...(normal ? [[`What is the normal weather in ${city} in ${month}?`, `An average high of ${cf1(normal.max)} and an average low of ${cf1(normal.min)}, with about ${normal.neerslag} mm (${(normal.neerslag / 25.4).toFixed(1)} in) of rain in the month (${climate.bron}, ${climate.periode}).`]] : [])
  ];
  const faqSchema = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const t = dayTable(daily[slug], normal, month, city);
  const sections = `<section class="location-copy" id="by-day"><p class="section-kicker">overview</p><h2>${city} 14-day forecast in a table</h2><p>All 14 days at a glance: the expected high and low temperature, rain and the chance of rain, wind and hours of sunshine. The last column shows how certain the forecast is for that day.</p><div class="sun-table-wrap"><table class="sun-table"><thead><tr><th>Day</th><th>High / low</th><th>Rain</th><th>Wind</th><th>Sun</th><th>Certainty</th></tr></thead><tbody id="dayTable">${t ? t.rows : '<tr><td colspan="6">Loading the forecast...</td></tr>'}</tbody></table></div><p class="rain-hint" style="margin-top:10px">Rain: expected millimeters and the chance of rain. Wind: the strongest average wind of the day. Sun: expected hours of sunshine.</p><p id="normalCompare">${t ? t.summary : ''}</p></section>`
    + `<section class="location-copy"><p class="section-kicker">reliability</p><h2>How reliable is the 14-day forecast for ${city}?</h2><p>The further ahead you look, the less certain a forecast becomes. Small differences in the starting conditions grow a little more every day in the calculations of the weather models. That is why the forecast for ${city} is usually reliable for the first 3 days, reasonably good up to about day 7, and mostly a trend after that.</p><h3>How to read days 8 to 14</h3><p>For the second week, look at the overall picture: is it turning milder or colder, are more wet days on the way, or is high pressure staying put? An exact temperature or chance of rain on day 12 can still change a lot. Read more in <a href="../../../blog/forecast-reliability/">how reliable is a weather forecast</a>.</p>${normal ? `<h3>What is normal in ${month} in ${city}?</h3><p>${normalText}</p>` : ''}<h3>FAQ</h3>${faq.map(([q, a]) => `<p><strong>${q}</strong><br>${a}</p>`).join('')}<p>See also <a href="../">the current weather in ${city}</a>, with the rain forecast for the next 24 hours${k ? ' and the climate by month' : ''}.</p></section>`
    + (nearby.length ? `<section class="location-copy"><p class="section-kicker">nearby</p><h2>14-day forecast near ${city}</h2><p>Traveling around the region? Check the 14-day forecast for these cities too.</p><ul>${nearby.map(o => `<li><a href="../../${o.slug}/14-day-forecast/">${o.city} 14-day forecast</a> (${Math.round(o.d / 1.609)} miles / ${Math.round(o.d)} km)</li>`).join('')}</ul></section>` : '');

  let h = c.html;
  const rep = (from, to) => { if (!h.includes(from)) throw new Error(`${slug}: not found: ${from.slice(0, 60)}`); h = h.split(from).join(to); };
  h = h.replace(/<section class="rain-section"[\s\S]*?<\/section>/, '');
  h = h.replace(new RegExp(`<section class="location-copy"><p class="section-kicker">${esc(city)} weather</p>[\\s\\S]*?</section>`), '');
  h = h.replace(/<section class="location-copy"><p class="section-kicker">climate<\/p>[\s\S]*?<\/section>/, '');
  h = h.replace(/<p class="forecast-more">[\s\S]*?<\/p>/, '');
  h = h.replace(/(["'(])\.\.\/\.\.\//g, '$1../../../');
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${city} 14-Day Weather Forecast | WeatherTell.com</title>`);
  const desc = `The 14-day weather forecast for ${city}: temperature in °C and °F, rain, wind and sunshine day by day, with how certain each day is and what is normal for ${month}.`;
  h = h.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);
  h = h.replace(/<meta (property|name)="(og|twitter):description" content="[^"]*">/g, (m, a, b) => `<meta ${a}="${b}:description" content="${desc}">`);
  h = h.replace(/<meta (property|name)="(og|twitter):title" content="[^"]*">/g, (m, a, b) => `<meta ${a}="${b}:title" content="${city} 14-Day Weather Forecast">`);
  rep(`<link rel="canonical" href="https://www.weathertell.com/weather/${slug}/">`, `<link rel="canonical" href="${url}">`);
  rep(`<meta property="og:url" content="https://www.weathertell.com/weather/${slug}/">`, `<meta property="og:url" content="${url}">`);
  rep(`"item":"https://www.weathertell.com/weather/${slug}/"}]`, `"item":"https://www.weathertell.com/weather/${slug}/"},{"@type":"ListItem","position":4,"name":"14-day forecast","item":"${url}"}]`);
  h = h.replace('</head>', `<script type="application/ld+json">${faqSchema}</script>\n</head>`);
  h = h.replace(/<a class="active" href="#forecast">Forecast<\/a><a href="[^"]*">14-Day<\/a>/, '<a href="../">Forecast</a><a class="active" href="./">14-Day</a>');
  h = h.replace(/<a href="#forecast">Forecast<\/a><a href="[^"]*">14-Day<\/a>/g, '<a href="../">Forecast</a><a href="./">14-Day</a>');
  h = h.replace(/(<nav class="breadcrumbs"[^>]*>[\s\S]*?)<span class="crumb-current" aria-current="page">([^<]*)<\/span>/, '$1<a href="../">$2</a><span class="sep">/</span><span class="crumb-current" aria-current="page">14-day forecast</span>');
  h = h.replace(/<h1>The weather in<br><em>[^<]*<\/em><\/h1>/, `<h1>14-day weather forecast<br><em>${city}</em></h1>`);
  h = h.replace(/<p class="hero-intro">[^<]*<\/p>/, `<p class="hero-intro">The weather in ${city} for the next 14 days, day by day: temperature, rain, wind and sunshine, with how certain the forecast is for each day.</p>`);
  rep('<h2>The next 14 days</h2>', `<h2>${city} weather, 14 days day by day</h2>`);
  h = h.replace(/class="forecast-grid" id="forecastGrid"/, 'class="forecast-grid show-all" id="forecastGrid"');
  h = h.replace(/(<section class="forecast-section" id="14-day">[\s\S]*?)<\/section>/, (m, a) => `${a}</section>${sections}`);
  if (!/<body[^>]*data-forecast-days/.test(h)) h = h.replace('<body ', '<body data-forecast-days="14" ');
  const dir = path.join(root, 'weather', slug, '14-day-forecast');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), h, 'utf8');
  made++;

  // City page: link to the subpage (below the 14 days and in the menu).
  let p = c.html;
  if (!p.includes('class="forecast-more"')) p = p.replace(/(<section class="forecast-section" id="14-day">[\s\S]*?)<\/section>/, (m, a) => `${a}<p class="forecast-more"><a href="14-day-forecast/">Detailed 14-day forecast for ${city} →</a></p></section>`);
  p = p.replace(/<a( class="active")? href="#14-day">14-Day<\/a>/g, (m, a) => `<a${a || ''} href="14-day-forecast/">14-Day</a>`);
  if (p !== c.html) fs.writeFileSync(c.file, p, 'utf8');
}

// Hub: all cities on /14-day-forecast/, between markers.
const hubFile = path.join(root, '14-day-forecast', 'index.html');
let hub = fs.readFileSync(hubFile, 'utf8');
const dirHtml = `<!-- cities-14d --><section class="location-copy"><p class="section-kicker">by city</p><h2>14-day forecast by city</h2><p>Want the 14-day forecast for a specific city? Pick it below. For each city you get all 14 days in a table, how certain the forecast is for each day and what is normal for this month.</p><div class="directory-links">${cities.map(x => `<a href="../weather/${x.slug}/14-day-forecast/">${x.city} <span>→</span></a>`).join('')}</div></section><!-- /cities-14d -->`;
if (hub.includes('<!-- cities-14d -->')) hub = hub.replace(/<!-- cities-14d -->[\s\S]*?<!-- \/cities-14d -->/, () => dirHtml);
else hub = hub.replace(/<\/section><\/main>/, () => `</section>${dirHtml}</main>`);
fs.writeFileSync(hubFile, hub, 'utf8');
console.log(`14-day: ${made} city subpages (${Object.keys(daily).length} with a prefilled table), hub updated`);
