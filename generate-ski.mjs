// Ski resorts: /ski-resorts/ hub and one page per resort (/ski-resorts/<slug>/), the English counterpart of
// weersvooruitzicht.nl/wintersport/. Per resort: the 14-day snow forecast at village height (Open-Meteo, filled in at
// build time and refreshed live by ski.js), measured snow depth from nearby SLF / GeoSphere Austria stations, measured
// snow reliability at Christmas and in late February (Austria), average snowfall per month (ERA5 1991-2020) and a FAQ.
// Data: data/ski-resorts.json, data/ski-climate.json and data/snow-stations.json (copies of the Dutch site's data).
// SKIP_FORECAST=1 skips the API calls; the pages then show "Loading" until ski.js fills them in.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const site = 'https://www.weathertell.com';
const read = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const resorts = read('ski-resorts.json'); // [slug, name, country, region, lat, lon, elev, blurb]
const climate = read('ski-climate.json'); // slug -> { cm[12], days[12] }
const snowStations = read('snow-stations.json');
const apiStations = new Set(JSON.parse(fs.readFileSync(path.join(root, 'api', '_snow-stations.json'), 'utf8')).map(s => s.key));

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const seasonOrder = [10, 11, 0, 1, 2, 3]; // Nov..Apr
const countryOrder = ['Austria', 'Switzerland', 'France', 'Italy', 'Germany'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = n => Number(n).toLocaleString('en-GB');
const inch = cm => (cm / 2.54).toFixed(cm >= 25 ? 0 : 1);
const ft = m => num(Math.round(m * 3.281 / 10) * 10);
const shortName = r => r[1].replace(/ \(.*\)$/, '');
const F = c => Math.round(c * 9 / 5 + 32);
const fmtCm = v => v == null ? '–' : v < 0.5 ? '0 cm' : `${Math.round(v * 10) / 10} cm (${(v / 2.54).toFixed(1)} in)`;
const sum = (arr, n) => arr.slice(0, n).reduce((a, b) => a + (b || 0), 0);
const haversineKm = (a, b, c, d) => { const k = Math.PI / 180, dl = (c - a) * k, dn = (d - b) * k; const x = Math.sin(dl / 2) ** 2 + Math.cos(a * k) * Math.cos(c * k) * Math.sin(dn / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(x)); };
const getJson = async url => {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'weathertell.com build' } });
    if (res.ok) return res.json();
    if (attempt >= 3 || ![429, 500, 502, 503, 504].includes(res.status)) throw new Error(`HTTP ${res.status}`);
    await new Promise(r => setTimeout(r, 15000 * attempt));
  }
};

// Nearest Weathertell city page (within 150 km) for the "weather in the valley" link.
const locSource = fs.readFileSync(path.join(root, 'generate-locations.mjs'), 'utf8');
const cityCoords = [...locSource.matchAll(/^\s*\['([a-z0-9-]+)', (["'])(.+?)\2, (["'])(.+?)\4, (-?[\d.]+), (-?[\d.]+)/gm)]
  .map(m => ({ slug: m[1], name: m[3], lat: Number(m[6]), lon: Number(m[7]) }))
  .filter(c => fs.existsSync(path.join(root, 'weather', c.slug, 'index.html')));
const nearestCity = r => cityCoords.map(c => ({ ...c, km: haversineKm(r[4], r[5], c.lat, c.lon) })).sort((a, b) => a.km - b.km).find(c => c.km <= 150);

// Measured snow depth: same station choice as the Dutch site (a station must be close in distance and height).
const measuredSources = {
  slf: { name: 'the WSL Institute for Snow and Avalanche Research SLF (IMIS network)', short: 'SLF', url: 'https://www.slf.ch/en/', freq: 'This value is updated every half hour.' },
  geosphere: { name: 'GeoSphere Austria, the Austrian weather service', short: 'GeoSphere Austria', url: 'https://www.geosphere.at/', freq: 'This is a daily value measured in the morning, not the reading for this hour.' }
};
const measuredFor = r => {
  const src = r[2] === 'Switzerland' ? 'slf' : r[2] === 'Austria' ? 'geosphere' : null;
  if (!src) return [];
  const near = snowStations.filter(s => s.src === src).map(s => ({ ...s, key: `${s.src}:${s.id}`, km: haversineKm(r[4], r[5], s.lat, s.lon) })).filter(s => s.km <= 12 && apiStations.has(`${s.src}:${s.id}`));
  const score = s => s.km + Math.abs(s.elev - r[6]) / 150;
  const low = near.filter(s => score(s) <= 12).sort((a, b) => score(a) - score(b))[0];
  if (!low) return [];
  const high = near.filter(s => s.km <= 10 && s.elev >= 1800 && s.elev >= low.elev + 400).sort((a, b) => a.km - b.km)[0];
  return (high ? [low, high] : [low]).sort((a, b) => a.elev - b.elev);
};
const stationList = list => list.map(s => `${s.name} (${num(s.elev)} m, ${Math.round(s.km)} km)`).join(' and ');

// Measured snow reliability in the village: GeoSphere Austria daily snow depth, winters 1996-97 to 2025-26.
// xmas: share of winters with >= 10 cm on 25 December; deep: >= 50 cm; feb: share of days 14-28 February with >= 10 cm;
// trend: Christmas share 1996-2010 -> 2011-2025. where: station when it is not in the village itself.
const reliability = {
  'kitzbuhel': { station: 'Kitzbühel', elev: 772, xmas: 48, deep: 4, feb: 66, trend: [60, 33] },
  'mayrhofen': { station: 'Mayrhofen', elev: 640, xmas: 23, deep: 0, feb: 50, trend: [33, 13] },
  'zell-am-see': { station: 'Zell am See', elev: 754, xmas: 39, deep: 4, feb: 63, trend: [57, 21] },
  'saalbach-hinterglemm': { station: 'Saalbach', elev: 975, xmas: 66, deep: 14, feb: 90, trend: [80, 50] },
  'sankt-anton': { station: 'St. Anton am Arlberg', elev: 1304, xmas: 70, deep: 17, feb: 94, trend: [73, 67] },
  'ischgl': { station: 'Galtür', elev: 1587, xmas: 77, deep: 12, feb: 100, trend: [100, 57], where: 'the station in Galtür, about 10 km further up the same valley and a little higher than Ischgl' },
  'soelden': { station: 'Obergurgl', elev: 1941, xmas: 93, deep: 47, feb: 100, trend: [100, 87], where: 'the station in Obergurgl, which belongs to Sölden but lies about 600 m higher than Sölden village' }
};

const seasonOf = slug => seasonOrder.reduce((a, m) => a + climate[slug].cm[m], 0);
const bestMonth = slug => { const c = climate[slug].cm; return c.reduce((bi, v, i) => v > c[bi] ? i : bi, 0); };
const perCountry = {};
for (const r of resorts) (perCountry[r[2]] ||= []).push(r);

const footerNav = p => `<nav class="footer-col" aria-label="Navigation"><h3>Navigation</h3><a href="${p}">Forecast</a><a href="${p}7-day-forecast/">7-Day Forecast</a><a href="${p}14-day-forecast/">14-Day Forecast</a><a href="${p}sunrise-sunset/">Sunrise &amp; Sunset</a></nav><nav class="footer-col" aria-label="Discover"><h3>Discover</h3><a href="${p}blog/">Weather Explained</a><a href="${p}locations/">Locations</a><a href="${p}weather-by-month/">Weather by Month</a><a href="${p}glossary/">Glossary</a><a href="${p}water-temperature/">Water Temperature</a><a href="${p}snow-depth/">Snow Depth</a><a href="${p}ski-resorts/">Ski Resorts</a><a href="${p}climate-archive/">Climate Archive</a><a href="${p}hay-fever/">Hay Fever</a></nav><nav class="footer-col" aria-label="Popular cities"><h3>Popular cities</h3><a href="${p}weather/london/">London</a><a href="${p}weather/new-york/">New York</a><a href="${p}weather/tokyo/">Tokyo</a><a href="${p}weather/paris/">Paris</a><a href="${p}weather/sydney/">Sydney</a></nav>`;
const shell = (p, title, description, canonical, schemaScripts, breadcrumbHtml, bodyHtml, script) => `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><link rel="icon" type="image/png" href="${p}favicon.png"><link rel="apple-touch-icon" href="${p}apple-touch-icon.png"><link rel="manifest" href="/manifest.json"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="WeatherTell"><script defer src="/pwa.js"></script><script defer src="${p}analytics.js"></script><meta name="theme-color" content="#0a2a5c"><title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${canonical}"><meta property="og:type" content="website"><meta property="og:locale" content="en_GB"><meta property="og:site_name" content="WeatherTell.com"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="https://www.weathertell.com/og-image.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="https://www.weathertell.com/og-image.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="${p}styles.css">${schemaScripts}</head><body><div class="page-shell"><header class="site-header"><a class="brand" href="${p}" aria-label="WeatherTell.com home"><img class="brand-logo" src="${p}logo.png" alt=""><span>weather<span class="brand-dot">tell</span></span></a><nav class="top-nav" aria-label="Main navigation"><a href="${p}">Forecast</a><a href="${p}blog/">Weather Explained</a><a href="${p}sunrise-sunset/">Sunrise &amp; Sunset</a><a href="${p}glossary/">Glossary</a><a href="${p}locations/">Locations</a></nav><button class="location-button" id="locationButton" type="button" title="Use my location" aria-label="Use my location"><span class="location-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"></circle><line x1="12" y1="1" x2="12" y2="4"></line><line x1="12" y1="20" x2="12" y2="23"></line><line x1="1" y1="12" x2="4" y2="12"></line><line x1="20" y1="12" x2="23" y2="12"></line></svg></span><span>My location</span></button><details class="mobile-menu"><summary aria-label="Open navigation"><span class="menu-icon" aria-hidden="true">☰</span><span>Menu</span></summary><div><a href="${p}">Forecast</a><a href="${p}blog/">Weather Explained</a><a href="${p}sunrise-sunset/">Sunrise &amp; Sunset</a><a href="${p}glossary/">Glossary</a><a href="${p}locations/">Locations</a></div></details></header><nav class="breadcrumbs" aria-label="Breadcrumb">${breadcrumbHtml}</nav><main>${bodyHtml}</main><footer class="site-footer"><div class="footer-top"><div class="footer-brand"><a class="footer-logo" href="${p}"><img src="${p}logo.png" alt=""><span>weather<span class="brand-dot">tell</span></span></a><p>Clear weather forecasts for any place in the world, up to 14 days ahead.</p></div>${footerNav(p)}</div><div class="footer-bottom"><span>© 2026 WeatherTell.com</span><span>Data from <a href="https://open-meteo.com" rel="noopener" target="_blank">Open-Meteo</a>, SLF and GeoSphere Austria</span><a href="#" class="cookie-settings-link">Cookie settings</a><a href="${p}about/">About</a><a href="${p}privacy/">Privacy Policy</a><a href="${p}terms/">Terms of Use</a></div></footer></div><script>addEventListener('scroll', function () { document.querySelector('.site-header').classList.toggle('is-stuck', scrollY > 4); }, { passive: true }); document.getElementById('locationButton').addEventListener('click', function () { if (!navigator.geolocation) return; var btn = this; btn.disabled = true; navigator.geolocation.getCurrentPosition(function (position) { window.location.href = '${p}?lat=' + position.coords.latitude + '&lon=' + position.coords.longitude; }, function () { btn.disabled = false; }); });</script>${script}</body></html>`;
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
const breadcrumbLd = items => ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const faqLd = faq => ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

// ---- live data at build time (one batched forecast request, one measured request)
let forecast = null, measured = null;
if (!process.env.SKIP_FORECAST) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${resorts.map(r => r[4]).join(',')}&longitude=${resorts.map(r => r[5]).join(',')}&elevation=${resorts.map(r => r[6]).join(',')}&daily=snowfall_sum,temperature_2m_max,temperature_2m_min,wind_gusts_10m_max,precipitation_sum&hourly=freezing_level_height&forecast_days=14&timezone=auto`;
    const json = await getJson(url);
    forecast = Array.isArray(json) ? json : [json];
  } catch (e) { console.warn(`Ski: forecast not filled in (${e.message})`); }
  try { measured = (await getJson(`${site}/api/snow-stations`)).stations || null; } catch (e) { console.warn(`Ski: measured snow depth not filled in (${e.message})`); }
}
const dayLabel = (iso, i) => { const d = new Date(`${iso}T12:00:00Z`); return `${i === 0 ? 'Today' : dayShort[d.getUTCDay()]} ${d.getUTCDate()} ${monthShort[d.getUTCMonth()]}`; };
const forecastRows = data => {
  const d = data.daily, hf = data.hourly && data.hourly.freezing_level_height;
  return d.time.map((iso, j) => {
    const sl = hf ? hf.slice(j * 24, j * 24 + 24).filter(v => v != null) : [];
    const fz = sl.length ? Math.round(sl.reduce((a, b) => a + b, 0) / sl.length / 50) * 50 : null;
    const snow = d.snowfall_sum[j], mx = d.temperature_2m_max[j], mn = d.temperature_2m_min[j], g = d.wind_gusts_10m_max[j];
    return `<tr><td>${dayLabel(iso, j)}</td><td class="${snow >= 1 ? 'ws-has-snow' : ''}">${fmtCm(snow)}</td><td>${Math.round(mx)}° / ${Math.round(mn)}°C (${F(mx)}° / ${F(mn)}°F)</td><td>${Math.round(g)} km/h (${Math.round(g / 1.609)} mph)</td><td>${fz != null ? `${num(fz)} m (${num(Math.round(fz * 3.281 / 100) * 100)} ft)` : '–'}</td></tr>`;
  }).join('');
};
const measuredCells = s => {
  const m = measured && measured[s.key];
  if (!measured) return ['–', '–', '–', ''];
  if (!m || m.hs === null) return ['no reading', '–', '–', ''];
  const diff = m.prev != null ? m.hs - m.prev : null;
  const d = m.at ? new Date(m.at) : null;
  const when = !d ? '–' : m.daily ? `${d.getUTCDate()} ${monthShort[d.getUTCMonth()]} (daily value)` : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
  return [`${m.hs} cm`, diff == null ? '–' : diff === 0 ? '0 cm' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} cm`, when, m.hs >= 1 ? ' class="ws-has-snow"' : ''];
};

const reliabilityHtml = (slug, short) => {
  const z = reliability[slug];
  if (!z) return '';
  return `<h2 style="margin-top:40px">How snow-sure is ${esc(short)} at Christmas and in February?</h2>`
    + `<p>To see how often there really is snow on the ground, we went through thirty winters of measured snow depth from GeoSphere Austria, the Austrian weather service. ${z.where ? `We use ${esc(z.where)}.` : 'We use the station in the village.'}</p>`
    + `<div class="sun-table-wrap"><table class="sun-table"><thead><tr><th>Station</th><th>Snow at Christmas</th><th>Deep snow at Christmas</th><th>Snow in late February</th><th>Christmas: 1996-2010 → 2011-2025</th></tr></thead><tbody><tr><td>${esc(z.station)} (${num(z.elev)} m)</td><td>${z.xmas}%</td><td>${z.deep}%</td><td>${z.feb}%</td><td>${z.trend[0]}% → ${z.trend[1]}%</td></tr></tbody></table></div>`
    + `<p class="rain-hint" style="margin-top:10px">Snow at Christmas: share of winters with at least 10 cm (4 in) of snow on 25 December. Deep snow: at least 50 cm (20 in). Snow in late February: share of days from 14 to 28 February with at least 10 cm. Winters 1996-97 to 2025-26. Source: GeoSphere Austria. This is natural snow at the station; the slopes are higher up and often have artificial snow.</p>`
    + `<p>${z.where ? `In ${esc(z.station)}` : 'In the village'}${z.xmas >= 90 ? ' a white Christmas is almost certain.' : z.xmas >= 65 ? ' there is snow on the ground at Christmas in most winters, but it is not guaranteed.' : ' a white Christmas is more of a gamble than a certainty.'}${z.trend[1] < z.trend[0] - 10 ? ` And the chance has dropped, from ${z.trend[0]}% in 1996-2010 to ${z.trend[1]}% in 2011-2025.` : ''} In the second half of February there is at least 10 cm of snow ${z.feb === 100 ? 'on every day' : `on ${z.feb}% of days`}.</p>`;
};

// ---- resort pages
let filled = 0;
resorts.forEach((r, idx) => {
  const [slug, name, country, region, lat, lon, elev, blurb] = r;
  const c = climate[slug];
  const short = shortName(r);
  const bm = bestMonth(slug);
  const seasonTotal = seasonOf(slug);
  const canonical = `${site}/ski-resorts/${slug}/`;
  const cs = perCountry[country];
  const csSorted = [...cs].sort((a, b) => seasonOf(b[0]) - seasonOf(a[0]));
  const rankInCountry = csSorted.findIndex(x => x[0] === slug) + 1;
  const topInCountry = csSorted[0];
  const rankAll = [...resorts].sort((a, b) => seasonOf(b[0]) - seasonOf(a[0])).findIndex(x => x[0] === slug) + 1;
  const pctOfTop = Math.round(seasonTotal / seasonOf(topInCountry[0]) * 100);
  const early = c.cm[10] + c.cm[11], mid = c.cm[0] + c.cm[1], late = c.cm[2] + c.cm[3];
  const pctEarly = Math.round(early / seasonTotal * 100), pctMid = Math.round(mid / seasonTotal * 100), pctLate = 100 - pctEarly - pctMid;
  const avgElev = Math.round(cs.reduce((a, x) => a + x[6], 0) / cs.length / 10) * 10;
  const elevDiff = elev - avgElev;
  const minM = seasonOrder.reduce((best, m) => c.cm[m] < c.cm[best] ? m : best, seasonOrder[0]);
  const ms = measuredFor(r);
  const msSrc = ms.length ? measuredSources[ms[0].src] : null;
  const city = nearestCity(r);
  const data = forecast && forecast[idx] && forecast[idx].daily ? forecast[idx] : null;
  if (data) filled++;
  const s7 = data ? sum(data.daily.snowfall_sum, 7) : null, s14 = data ? sum(data.daily.snowfall_sum, 14) : null;

  const faq = [
    [`When does ${name} get the most snow?`, `Based on model data for 1991-2020, the most snow falls in ${monthNames[bm]}, on average about ${c.cm[bm]} cm (${inch(c.cm[bm])} in) around the village. From November to April combined it adds up to about ${seasonTotal} cm (${inch(seasonTotal)} in).`],
    [`How much snow falls in ${name} in January?`, `In January about ${c.cm[0]} cm (${inch(c.cm[0])} in) of snow falls in ${name} on average, spread over about ${c.days[0]} days with at least 1 cm. This is an estimate from reanalysis data (ERA5), not a measured snow depth.`],
    [`When should you book for the best snow in ${name}?`, `On average about ${pctEarly}% of the snow falls in November and December, ${pctMid}% in January and February and ${pctLate}% in March and April. The snowiest month is ${monthNames[bm]} and the least snowy month of the season is ${monthNames[minM]}. Snowfall in the mountains varies a lot from year to year, so treat this as a guide.`],
    [`How high is ${name}?`, `${name} lies at about ${num(elev)} m (${ft(elev)} ft). The temperatures on this page are for that height. Higher up the slopes it is colder, so it snows there more often while it can rain in the valley. The freezing level in the table shows up to what height it is above zero that day.`]
  ];
  if (ms.length) faq.push([`How much snow is on the ground in ${name} right now?`, `See the measured snow depth table on this page, updated live from ${ms.length === 1 ? 'the station' : 'the stations'} ${stationList(ms)} of ${msSrc.short}. Outside the ski season usually only the highest stations have snow. A station does not tell you exactly how much snow there is on the piste.`]);
  const z = reliability[slug];
  if (z) faq.push([`Is there snow at Christmas in ${name}?`, `In ${z.xmas}% of winters there was at least 10 cm of snow on 25 December at the ${z.station} station (${num(z.elev)} m), measured over the winters 1996-97 to 2025-26 (GeoSphere Austria). In the second half of February that was the case on ${z.feb === 100 ? 'every day' : `${z.feb}% of days`}. Higher up the slopes snow is more common.`]);

  const sameCountry = cs.filter(x => x[0] !== slug).slice(0, 5);
  const related = [
    ['../', 'Snow forecast for all ski resorts'],
    ...(ms.length ? [['../../snow-depth/', 'Measured snow depth in the Alps']] : []),
    ...(city ? [[`../../weather/${city.slug}/`, `Weather in ${city.name} (${Math.round(city.km)} km away)`]] : []),
    ...sameCountry.map(x => [`../${x[0]}/`, `${shortName(x)} snow forecast`]),
    ['../../weather-by-month/', 'Weather by month']
  ];

  const climTable = `<div class="sun-table-wrap"><table class="sun-table"><thead><tr><th></th>${seasonOrder.map(m => `<th>${monthShort[m]}</th>`).join('')}</tr></thead><tbody><tr><td>Snowfall (cm)</td>${seasonOrder.map(m => `<td>${c.cm[m]}</td>`).join('')}</tr><tr><td>Snowfall (in)</td>${seasonOrder.map(m => `<td>${inch(c.cm[m])}</td>`).join('')}</tr><tr><td>Days with snow</td>${seasonOrder.map(m => `<td>${c.days[m]}</td>`).join('')}</tr></tbody></table></div>`;
  const loading = '<tr><td colspan="5">Loading the forecast...</td></tr>';
  const main = `<section class="location-copy" style="margin-top:56px">`
    + `<p class="section-kicker">skiing in ${esc(country)}</p><h1 style="max-width:760px;margin-bottom:18px;color:var(--ink);font-size:clamp(32px,4vw,48px)">${esc(name)} snow forecast</h1>`
    + `<p style="font-size:18px;color:var(--muted);max-width:720px">${esc(name)} is ${esc(blurb)}. Here you can see the expected snowfall for the next 14 days, the freezing level and how much snow falls on average.</p>`
    + `<h2 style="margin-top:34px">Snow forecast for the next 14 days</h2><p id="wsSummary" style="margin-bottom:0">${data ? `Expected snowfall in ${esc(name)}: ${fmtCm(s7)} over the next 7 days and ${fmtCm(s14)} over the next 14 days.` : 'Loading the forecast...'}</p>`
    + `<div class="sun-table-wrap"><table class="sun-table"><thead><tr><th>Day</th><th>Snowfall</th><th>High / low</th><th>Gusts</th><th>Freezing level</th></tr></thead><tbody id="wsBody">${data ? forecastRows(data) : loading}</tbody></table></div>`
    + `<p id="wsNote" class="rain-hint" style="margin-top:10px"${data && s14 < 1 ? '' : ' hidden'}>No significant snow is expected in ${esc(short)} right now, which is normal outside the ski season. Further down you can see when it usually snows most here.</p>`
    + `<p class="rain-hint" style="margin-top:10px">Snowfall is for the model grid cell around the village, which is on average higher than the village itself. Temperatures are corrected to village height (about ${num(elev)} m / ${ft(elev)} ft). This is a model forecast from Open-Meteo, not a measured snow depth.</p>`
    + (ms.length ? `<h2 style="margin-top:40px">Measured snow depth near ${esc(short)}</h2>`
      + `<p>Besides the forecast, we show how much snow is actually on the ground. For ${esc(short)} we use ${ms.length === 1 ? 'the station' : 'the stations'} ${esc(stationList(ms))} of ${esc(msSrc.name)}. ${msSrc.freq}</p>`
      + `<div class="sun-table-wrap"><table class="sun-table"><thead><tr><th>Station</th><th>Height</th><th>Distance</th><th>Snow depth</th><th>Change</th><th>Measured</th></tr></thead><tbody>${ms.map(s => { const [hs, d, t, cls] = measuredCells(s); return `<tr><td>${esc(s.name)}</td><td>${num(s.elev)} m</td><td>${Math.round(s.km)} km</td><td data-hs="${s.key}" data-n="${esc(s.name)}"${cls}>${hs}</td><td data-hsd="${s.key}">${d}</td><td data-hst="${s.key}">${t}</td></tr>`; }).join('')}</tbody></table></div>`
      + `<p class="rain-hint" style="margin-top:10px">A station measures at one spot, usually on flat ground, and does not tell you how much snow is on the piste. The change is compared with about a day earlier and calculated by WeatherTell. Source: <a href="${msSrc.url}" target="_blank" rel="noopener">${esc(msSrc.short)}</a>, licence <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. More stations on <a href="../../snow-depth/">measured snow depth</a>.</p>` : '')
    + reliabilityHtml(slug, short)
    + `<h2 style="margin-top:40px">How much snow does ${esc(short)} get on average?</h2>`
    + `<p>According to reanalysis data (ERA5) for 1991-2020, the most snow falls in ${monthNames[bm]}, about ${c.cm[bm]} cm (${inch(c.cm[bm])} in) on average. From November to April ${esc(short)} gets about ${seasonTotal} cm (${inch(seasonTotal)} in) of snowfall around the village. Higher up, more snow usually falls and it stays on the ground longer.</p>`
    + climTable
    + `<p class="rain-hint" style="margin-top:10px">Source: ERA5 reanalysis via Open-Meteo, averaged over 1991-2020. Indicative, not official measurements.</p>`
    + `<h3>${esc(short)} compared with other ski resorts</h3><p>Of the season total, about ${pctEarly}% falls in November and December, ${pctMid}% in January and February and ${pctLate}% in March and April: ${early >= late ? 'so the season tends to start early with snow' : 'so the snow tends to come late in the season here'}. In ${monthNames[bm]} at least 1 cm of snow falls on about ${c.days[bm]} days on average. Of the ${cs.length} resorts in ${esc(country)} on our list, ${esc(short)} ranks ${rankInCountry} for season snowfall${rankInCountry === 1 ? '' : `, with about ${pctOfTop}% of the snow in ${esc(shortName(topInCountry))}`}, and ${rankAll} of ${resorts.length} across all five countries. The village lies at ${num(elev)} m, ${Math.abs(elevDiff) < 50 ? 'about the same as the average of' : `${num(Math.abs(elevDiff))} m ${elevDiff > 0 ? 'higher than' : 'lower than'} the average of`} the resorts in ${esc(country)} (about ${num(avgElev)} m).</p>`
    + `<h2 style="margin-top:40px">How to read this snow forecast</h2>`
    + `<p>The freezing level is the height above which it is below zero: if it is below the village, precipitation falls there as snow. Snow at the top and rain in the village on the same day is common when the freezing level sits between the two. Wind gusts above about 60 km/h (37 mph) can close the higher lifts.</p>`
    + `<h2 style="margin-top:40px">Frequently asked questions about snow in ${esc(short)}</h2>`
    + faq.map(([q, a]) => `<p><strong>${esc(q)}</strong><br>${esc(a)}</p>`).join('')
    + `<h3>See also</h3><div class="related-links">${related.map(([h, t]) => `<a href="${h}">${esc(t)} <span>→</span></a>`).join('')}</div></section>`;

  const schemas = breadcrumbLd([['Forecast', `${site}/`], ['Ski Resorts', `${site}/ski-resorts/`], [short, canonical]])
    + ld({ '@context': 'https://schema.org', '@type': 'SkiResort', name, url: canonical, address: { '@type': 'PostalAddress', addressRegion: region, addressCountry: country }, geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lon, elevation: elev } })
    + faqLd(faq);
  const crumbs = `<a href="../../">Forecast</a><span class="sep">/</span><a href="../">Ski Resorts</a><span class="sep">/</span><span class="crumb-current" aria-current="page">${esc(short)}</span>`;
  const script = `<script>window.SKI=${JSON.stringify({ mode: 'resort', item: { name, lat, lon, elev } })};</script><script defer src="../../ski.js"></script>`;
  const title = `${short} Snow Forecast: 14 Days & Snow Depth | WeatherTell`;
  const description = `${name} snow forecast for 14 days (${region}, ${country}), with the freezing level${ms.length ? ', measured snow depth' : ''} and average snowfall per month. Village at ${num(elev)} m.`;
  fs.mkdirSync(path.join(root, 'ski-resorts', slug), { recursive: true });
  fs.writeFileSync(path.join(root, 'ski-resorts', slug, 'index.html'), shell('../../', title.length > 65 ? `${short} Snow Forecast (14 Days) | WeatherTell` : title, description, canonical, schemas, crumbs, main, script), 'utf8');
});

// ---- hub
const snow7 = idx => forecast && forecast[idx] && forecast[idx].daily ? sum(forecast[idx].daily.snowfall_sum, 7) : null;
const groupsHtml = countryOrder.map(country => `<div class="directory-country-group"><h3 class="directory-country-heading">${country}</h3><div class="related-links ws-grid">${perCountry[country].map(r => { const v = snow7(resorts.indexOf(r)); return `<a href="${r[0]}/"><span><strong>${esc(r[1])}</strong><br><small style="color:var(--muted);font-weight:500">${esc(r[3])} · ${num(r[6])} m</small></span><span class="ws-snow${v != null && v >= 1 ? ' has-snow' : ''}" data-snow="${r[0]}">${v == null ? '–' : v < 0.5 ? '0 cm' : `${Math.round(v)} cm`}</span></a>`; }).join('')}</div></div>`).join('');
const allTable = `<div class="sun-table-wrap"><table class="sun-table"><thead><tr><th>Resort</th>${seasonOrder.map(m => `<th>${monthShort[m]}</th>`).join('')}<th>Season</th></tr></thead><tbody>${resorts.map(r => `<tr><td><a href="${r[0]}/">${esc(shortName(r))}</a></td>${seasonOrder.map(m => `<td>${climate[r[0]].cm[m]}</td>`).join('')}<td><strong>${seasonOf(r[0])} cm</strong></td></tr>`).join('')}</tbody></table></div>`;
const snowiest = [...resorts].sort((a, b) => seasonOf(b[0]) - seasonOf(a[0])).slice(0, 3);
const snowiestTxt = snowiest.map(r => `${shortName(r)} (about ${seasonOf(r[0])} cm)`).join(', ');
const hubSnowNow = forecast ? resorts.map((r, i) => [r, snow7(i)]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]) : [];
const hubSummary = hubSnowNow.length ? (hubSnowNow[0][1] >= 1 ? `Most snow expected over the next 7 days: ${hubSnowNow.slice(0, 3).filter(([, v]) => v >= 1).map(([r, v]) => `${shortName(r)} (${Math.round(v)} cm)`).join(', ')}.` : 'No significant snow is expected in any of these resorts over the next 7 days.') : '';
const hubFaq = [
  ['Is this the current snow depth at the resort?', 'No. The numbers on the cards are expected snowfall from a weather model (Open-Meteo), not measured snow depth or a resort snow report. Measured snow depth for stations in Switzerland and Austria is on the resort pages and on our snow depth page. Always check local piste conditions before you travel.'],
  ['What height is the forecast for?', 'Snowfall is for the model grid cell around the resort, which is on average higher than the village itself. Temperatures are corrected to village height. Higher up the mountain more snow usually falls and it stays on the ground longer.'],
  ['When is the ski season in the Alps?', 'In most Alpine resorts it runs from December to March or early April. On glaciers such as Sölden, Zermatt and Val Thorens it starts earlier and lasts longer.'],
  ['Which resorts get the most snow?', `According to our model data for 1991-2020, ${snowiestTxt} get the most snow between November and April. Snowfall in the mountains varies a lot from year to year and from slope to slope.`]
];
const hubMain = `<section class="location-directory"><p class="section-kicker">ski resorts</p><h1>Ski snow<br><em>forecast</em></h1><p>How much snow is coming to your ski resort? See the expected snowfall for 39 ski resorts in Austria, Switzerland, France, Italy and Germany, and pick the place with the best chances.</p></section>`
  + `<section class="location-copy" style="margin-top:20px"><h2>Expected snow over the next 7 days</h2><p>The number on the right is the expected snowfall in centimetres over the next 7 days around the village (model grid cell). ${hubSummary} Click a resort for the day-by-day forecast, the freezing level and average snowfall per month.</p><div class="directory-links">${groupsHtml}</div>`
  + `<p class="rain-hint" style="margin-top:10px">Model forecast via Open-Meteo, not measured snow depth. Outside the ski season it shows 0 cm everywhere.</p>`
  + `<h2 style="margin-top:44px">Average snowfall per month and season</h2><p>How much snow normally falls each month? The table shows average snowfall in centimetres around each resort, for 1991-2020. The season total covers November to April. The highest totals are in ${esc(snowiestTxt)}.</p>${allTable}`
  + `<p class="rain-hint" style="margin-top:10px">Source: ERA5 reanalysis via Open-Meteo. Indicative, not official measurements. Snowfall in the mountains varies a lot by year and altitude.</p>`
  + `<h2 style="margin-top:44px">How to choose a ski resort for snow</h2><p>Snow reliability depends mostly on altitude. High resorts such as Val Thorens, Tignes, Sölden and Saas-Fee have a longer season than lower places such as Kitzbühel or Garmisch-Partenkirchen, where temperature often decides between snow and rain. So look not only at the expected snowfall but also at the freezing level on the resort page. For snow on the ground right now, see <a href="../snow-depth/">measured snow depth</a>.</p>`
  + `<h3>Frequently asked questions</h3>${hubFaq.map(([q, a]) => `<p><strong>${esc(q)}</strong><br>${esc(a)}</p>`).join('')}`
  + `<h3>See also</h3><div class="related-links"><a href="../snow-depth/">Measured snow depth <span>→</span></a><a href="../weather/zurich/">Weather in Zurich <span>→</span></a><a href="../weather/munich/">Weather in Munich <span>→</span></a><a href="../weather/milan/">Weather in Milan <span>→</span></a><a href="../weather-by-month/">Weather by month <span>→</span></a><a href="../14-day-forecast/">14-day forecast <span>→</span></a></div></section>`;
const hubSchemas = breadcrumbLd([['Forecast', `${site}/`], ['Ski Resorts', `${site}/ski-resorts/`]])
  + ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Snow forecast by ski resort', itemListElement: resorts.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r[1], url: `${site}/ski-resorts/${r[0]}/` })) })
  + faqLd(hubFaq);
const hubScript = `<script>window.SKI=${JSON.stringify({ mode: 'hub', items: resorts.map(r => ({ slug: r[0], lat: r[4], lon: r[5], elev: r[6] })) })};</script><script defer src="../ski.js"></script>`;
fs.writeFileSync(path.join(root, 'ski-resorts', 'index.html'), shell('../', 'Ski Snow Forecast: 39 Alpine Resorts | WeatherTell', 'Snow forecast for 39 ski resorts in Austria, Switzerland, France, Italy and Germany, with measured snow depth and average snowfall per month.', `${site}/ski-resorts/`, hubSchemas, `<a href="../">Forecast</a><span class="sep">/</span><span class="crumb-current" aria-current="page">Ski Resorts</span>`, hubMain, hubScript), 'utf8');

console.log(`Ski: ${resorts.length} resort pages and the hub (forecast filled for ${filled}, measured ${measured ? 'filled' : 'not filled'}; ${resorts.filter(r => measuredFor(r).length).length} resorts with stations)`);
