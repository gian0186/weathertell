// Weather by month: /weather-by-month/ and one page per month (/weather-by-month/january/ ...). Built from
// data/city-climate.json (ERA5 2015-2024 via Open-Meteo, only cities that match station normals; sea from the marine
// model) plus day length computed from latitude. Every list on a page is derived from the data: warmest places,
// Europe, beach weather, dry city weather, freezing cold and rainy season, then a table per region.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const climate = JSON.parse(fs.readFileSync(path.join(root, 'data', 'city-climate.json'), 'utf8'));
const source = fs.readFileSync(path.join(root, 'generate-locations.mjs'), 'utf8');

const coords = slug => {
  const i = source.indexOf(`['${slug}', `);
  const m = i >= 0 && source.slice(i, i + 300).match(/^\['[^']+', (["'])(.+?)\1, (["'])(.+?)\3, (-?[\d.]+), (-?[\d.]+)/);
  if (!m) throw new Error(`No coordinates for ${slug}`);
  return { name: m[2], area: m[4], lat: Number(m[5]), lon: Number(m[6]) };
};

const middleEast = new Set(['dubai', 'doha', 'beirut', 'tel-aviv', 'riyadh', 'tehran']);
const latinAmerica = new Set(['havana', 'rio-de-janeiro', 'sao-paulo', 'buenos-aires', 'bogota', 'santiago']);
const regionOf = (slug, lat, lon) => {
  if (middleEast.has(slug)) return 'Middle East';
  if (latinAmerica.has(slug)) return 'Latin America';
  if (lon < -30) return 'North America';
  if (lat >= 35 && lon >= -25 && lon <= 45) return 'Europe';
  if (lat < -10 && lon > 110) return 'Oceania';
  if (lon >= -20 && lon <= 55) return 'Africa';
  return 'Asia';
};
const regions = ['Europe', 'North America', 'Latin America', 'Asia', 'Middle East', 'Africa', 'Oceania'];

const cities = Object.entries(climate.plaatsen).map(([slug, p]) => {
  const c = coords(slug);
  return { slug, name: p.name, area: c.area, lat: c.lat, region: regionOf(slug, c.lat, c.lon), months: p.maanden, sea: p.zee };
});

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const toF = c => Math.round(c * 9 / 5 + 32);
const temp = c => `${Math.round(c)}°C (${toF(c)}°F)`;
const tempShort = c => `${Math.round(c)}°C`;
const rain = mm => `${mm} mm (${(mm / 25.4).toFixed(1)} in)`;
const list = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

// Day length on the 15th of the month, sunrise to sunset (sun centre at -0.833°).
const dayLength = (lat, m) => {
  const doy = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349][m];
  const decl = 23.44 * Math.sin((2 * Math.PI / 365) * (doy - 81)) * Math.PI / 180;
  const phi = lat * Math.PI / 180;
  const x = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(phi) * Math.sin(decl)) / (Math.cos(phi) * Math.cos(decl));
  if (x <= -1) return 24;
  if (x >= 1) return 0;
  return 24 * Math.acos(x) / Math.PI;
};
const hm = h => h >= 24 ? '24h (midnight sun)' : h <= 0 ? '0h (polar night)' : `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`.replace(/(\d+)h 60m/, (_, a) => `${Number(a) + 1}h 00m`);

// One short, factual line per month about the seasons, the rest of the page comes from the data.
const seasonLine = [
  'January is midwinter in the Northern Hemisphere and high summer south of the equator, so the warmest places are in the tropics and the Southern Hemisphere.',
  'February is still winter across most of Europe, North America and East Asia, while the Southern Hemisphere is in late summer and much of South and Southeast Asia is in its dry season.',
  'March brings the first spring warmth to southern Europe and the southern United States, while the Southern Hemisphere moves into autumn.',
  'April is spring in the Northern Hemisphere: southern Europe and the Middle East warm up quickly, and in South and Southeast Asia it is the hottest time before the monsoon.',
  'May is late spring in the north, with warm, long days across Europe and North America, while the Southern Hemisphere heads into winter.',
  'June brings the longest days of the year in the Northern Hemisphere and the start of the monsoon in South Asia; south of the equator it is the start of winter.',
  'July is usually the warmest month in Europe, North America and East Asia, and the peak of the monsoon in South Asia; in the Southern Hemisphere it is midwinter.',
  'August is still high summer in the Northern Hemisphere, with the warmest sea of the year around Europe, and late winter south of the equator.',
  'September is late summer turning into autumn in the north, often with the warmest sea of the year, while spring starts in the Southern Hemisphere.',
  'October is autumn in the Northern Hemisphere, with the last warm days in southern Europe, and spring in the Southern Hemisphere.',
  'November brings short, cool days to most of Europe and North America, while the Southern Hemisphere moves into early summer.',
  'December is the start of winter in the Northern Hemisphere, with the shortest days of the year, and the start of summer south of the equator.'
];

const footerNav = p => `<nav class="footer-col" aria-label="Navigation"><h3>Navigation</h3><a href="${p}">Forecast</a><a href="${p}7-day-forecast/">7-Day Forecast</a><a href="${p}14-day-forecast/">14-Day Forecast</a><a href="${p}sunrise-sunset/">Sunrise &amp; Sunset</a></nav><nav class="footer-col" aria-label="Discover"><h3>Discover</h3><a href="${p}blog/">Weather Explained</a><a href="${p}locations/">Locations</a><a href="${p}weather-by-month/">Weather by Month</a><a href="${p}glossary/">Glossary</a><a href="${p}water-temperature/">Water Temperature</a><a href="${p}snow-depth/">Snow Depth</a><a href="${p}ski-resorts/">Ski Resorts</a><a href="${p}climate-archive/">Climate Archive</a><a href="${p}hay-fever/">Hay Fever</a></nav><nav class="footer-col" aria-label="Popular cities"><h3>Popular cities</h3><a href="${p}weather/london/">London</a><a href="${p}weather/new-york/">New York</a><a href="${p}weather/tokyo/">Tokyo</a><a href="${p}weather/paris/">Paris</a><a href="${p}weather/sydney/">Sydney</a></nav>`;

const shell = (p, title, description, canonicalPath, schemaScripts, breadcrumbHtml, bodyHtml) => `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><link rel="icon" type="image/png" href="${p}favicon.png"><link rel="apple-touch-icon" href="${p}apple-touch-icon.png"><link rel="manifest" href="/manifest.json"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="WeatherTell"><script defer src="/pwa.js"></script><script defer src="${p}analytics.js"></script><meta name="theme-color" content="#0a2a5c"><title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="https://www.weathertell.com/weather-by-month/${canonicalPath}"><meta property="og:type" content="article"><meta property="og:locale" content="en_GB"><meta property="og:site_name" content="WeatherTell.com"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="https://www.weathertell.com/weather-by-month/${canonicalPath}"><meta property="og:image" content="https://www.weathertell.com/og-image.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="https://www.weathertell.com/og-image.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="${p}styles.css">${schemaScripts}</head><body><div class="page-shell"><header class="site-header"><a class="brand" href="${p}" aria-label="WeatherTell.com home"><img class="brand-logo" src="${p}logo.png" alt=""><span>weather<span class="brand-dot">tell</span></span></a><nav class="top-nav" aria-label="Main navigation"><a href="${p}">Forecast</a><a href="${p}blog/">Weather Explained</a><a href="${p}sunrise-sunset/">Sunrise &amp; Sunset</a><a href="${p}glossary/">Glossary</a><a href="${p}locations/">Locations</a></nav><button class="location-button" id="locationButton" type="button" title="Use my location" aria-label="Use my location"><span class="location-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"></circle><line x1="12" y1="1" x2="12" y2="4"></line><line x1="12" y1="20" x2="12" y2="23"></line><line x1="1" y1="12" x2="4" y2="12"></line><line x1="20" y1="12" x2="23" y2="12"></line></svg></span><span>My location</span></button><details class="mobile-menu"><summary aria-label="Open navigation"><span class="menu-icon" aria-hidden="true">☰</span><span>Menu</span></summary><div><a href="${p}">Forecast</a><a href="${p}blog/">Weather Explained</a><a href="${p}sunrise-sunset/">Sunrise &amp; Sunset</a><a href="${p}glossary/">Glossary</a><a href="${p}locations/">Locations</a></div></details></header><nav class="breadcrumbs" aria-label="Breadcrumb">${breadcrumbHtml}</nav><main>${bodyHtml}</main><footer class="site-footer"><div class="footer-top"><div class="footer-brand"><a class="footer-logo" href="${p}"><img src="${p}logo.png" alt=""><span>weather<span class="brand-dot">tell</span></span></a><p>Clear weather forecasts for any place in the world, up to 14 days ahead.</p></div>${footerNav(p)}</div><div class="footer-bottom"><span>© 2026 WeatherTell.com</span><span>Data from <a href="https://open-meteo.com" rel="noopener" target="_blank">Open-Meteo</a> (ERA5 reanalysis 2015-2024)</span><a href="#" class="cookie-settings-link">Cookie settings</a><a href="${p}about/">About</a><a href="${p}privacy/">Privacy Policy</a><a href="${p}terms/">Terms of Use</a></div></footer></div><script>addEventListener('scroll', function () { document.querySelector('.site-header').classList.toggle('is-stuck', scrollY > 4); }, { passive: true }); document.getElementById('locationButton').addEventListener('click', function () { if (!navigator.geolocation) return; var btn = this; btn.disabled = true; navigator.geolocation.getCurrentPosition(function (position) { window.location.href = '${p}?lat=' + position.coords.latitude + '&lon=' + position.coords.longitude; }, function () { btn.disabled = false; }); });</script></body></html>`;

const schema = obj => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
const card = (icon, label, value, sub) => `<div class="highlight-card"><span class="highlight-icon">${icon}</span><div><h4>${label}</h4><strong>${value}</strong><span class="highlight-sub">${sub}</span></div></div>`;
const cityLink = (c, p = '../../') => `<a href="${p}weather/${c.slug}/">${c.name}</a>`;

// All lists for one month.
const monthData = m => {
  const rows = cities.map(c => ({ ...c, max: c.months[m].max, min: c.months[m].min, rain: c.months[m].neerslag, seaT: c.sea ? c.sea[m] : null, day: dayLength(c.lat, m) }));
  const byMax = [...rows].sort((a, b) => b.max - a.max);
  const warmest = byMax.slice(0, 10);
  const europe = byMax.filter(c => c.region === 'Europe');
  const beach = rows.filter(c => c.seaT != null && c.seaT >= 24 && c.max >= 27 && c.rain <= 120).sort((a, b) => b.seaT - a.seaT);
  const dryCity = rows.filter(c => c.max >= 18 && c.max <= 28 && c.rain <= 50).sort((a, b) => a.rain - b.rain);
  const freezing = rows.filter(c => c.max <= 2).sort((a, b) => a.max - b.max);
  const wet = rows.filter(c => c.rain >= 200).sort((a, b) => b.rain - a.rain);
  const coldest = [...rows].sort((a, b) => a.max - b.max).slice(0, 5);
  return { rows, byMax, warmest, europe, beach, dryCity, freezing, wet, coldest };
};

const table = (rowsIn, p) => `<div class="sun-table-wrap"><table class="sun-table"><thead><tr><th>City</th><th>High</th><th>Low</th><th>Rain</th><th>Sea</th><th>Daylight</th></tr></thead><tbody>${rowsIn.map(c => `<tr><td>${cityLink(c, p)}</td><td>${temp(c.max)}</td><td>${temp(c.min)}</td><td>${c.rain} mm</td><td>${c.seaT != null ? tempShort(c.seaT) : '–'}</td><td>${hm(c.day)}</td></tr>`).join('')}</tbody></table></div>`;
const bullet = (rowsIn, fmt, p) => `<ul>${rowsIn.map(c => `<li>${cityLink(c, p)}: ${fmt(c)}</li>`).join('')}</ul>`;

const monthPage = m => {
  const name = monthNames[m];
  const slug = name.toLowerCase();
  const d = monthData(m);
  const p = '../../';
  const prev = monthNames[(m + 11) % 12], next = monthNames[(m + 1) % 12];
  const top = d.warmest[0], eu = d.europe[0], cold = d.coldest[0];
  const warmCount = d.rows.filter(c => c.max >= 25).length;
  const bestSea = d.rows.filter(c => c.seaT != null).sort((a, b) => b.seaT - a.seaT)[0];
  const intro = `${seasonLine[m]} Of the ${d.rows.length} cities in our climate data, ${warmCount} reach an average high of 25°C (77°F) or more in ${name}. The warmest is ${top.name} at ${temp(top.max)}; in Europe it is ${eu.name} at ${temp(eu.max)}.`;

  const sections = [];
  sections.push(['warmest', `Warmest places in ${name}`, `<p>The ten cities with the highest average daytime temperature in ${name}. Warm does not always mean dry: check the rain column, as some of these are in their wet season.</p>${table(d.warmest, p)}`]);
  sections.push(['europe', `Where is it warm in Europe in ${name}?`, `<p>The warmest European cities in our data in ${name}, by average high.</p>${bullet(d.europe.slice(0, 6), c => `${temp(c.max)} by day, ${temp(c.min)} at night, ${c.rain} mm of rain${c.seaT != null ? `, sea ${tempShort(c.seaT)}` : ''}`, p)}${d.europe[0].max < 18 ? `<p>Nowhere in mainland Europe is properly warm in ${name}. For reliable sunshine and warmth you need to go further south, for example to the Middle East, Africa or the tropics.</p>` : ''}`]);
  sections.push(['beach', `Beach weather in ${name}`, d.beach.length
    ? `<p>Cities where, on average, the sea is at least 24°C (75°F), the daytime high is 27°C (81°F) or more and less than 120 mm of rain falls in ${name}:</p>${bullet(d.beach, c => `sea ${temp(c.seaT)}, high ${temp(c.max)}, ${c.rain} mm of rain`, p)}`
    : `<p>None of the coastal cities in our data combines a sea of at least 24°C, a high of 27°C or more and a fairly dry month in ${name}. The warmest sea is at ${bestSea.name}, ${temp(bestSea.seaT)}.</p>`]);
  sections.push(['city-trips', `Pleasant weather for a city trip`, d.dryCity.length
    ? `<p>Comfortable highs between 18°C and 28°C (64-82°F) with 50 mm of rain or less in ${name}: good conditions for walking around a city.</p>${bullet(d.dryCity.slice(0, 10), c => `${temp(c.max)}, ${c.rain} mm of rain`, p)}`
    : `<p>No city in our data combines a high between 18°C and 28°C with less than 50 mm of rain in ${name}.</p>`]);
  sections.push(['cold', `Coldest places in ${name}`, d.freezing.length
    ? `<p>In ${d.freezing.length} ${d.freezing.length === 1 ? 'city' : 'cities'} the average daytime high stays at 2°C (36°F) or lower in ${name}, so frost by day is common and any precipitation often falls as snow:</p>${bullet(d.freezing.slice(0, 10), c => `high ${temp(c.max)}, low ${temp(c.min)}`, p)}`
    : `<p>No city in our data has an average high of 2°C or lower in ${name}. The coldest by day are:</p>${bullet(d.coldest, c => `high ${temp(c.max)}, low ${temp(c.min)}`, p)}`]);
  if (d.wet.length) sections.push(['rainy', `Rainy season in ${name}`, `<p>These cities get 200 mm (7.9 in) of rain or more on average in ${name}, usually in short, heavy downpours rather than all-day rain:</p>${bullet(d.wet, c => rain(c.rain), p)}`]);
  sections.push(['all-cities', `${name} weather in ${d.rows.length} cities`, `<p>Average daytime high, night-time low, monthly rainfall, sea temperature (coastal cities with marine data) and day length on 15 ${name}.</p>${regions.map(r => { const rs = d.rows.filter(c => c.region === r).sort((a, b) => a.name.localeCompare(b.name)); return rs.length ? `<h3>${r}</h3>${table(rs, p)}` : ''; }).join('')}`]);

  const beachAnswer = d.beach.length ? `On average the sea is warm enough for a beach holiday (24°C or more, with a high of 27°C or more and a fairly dry month) in ${list(d.beach.slice(0, 5).map(c => `${c.name} (sea ${tempShort(c.seaT)})`))}.` : `None of the coastal cities in our data has beach weather in ${name}; the warmest sea is at ${bestSea.name}, ${temp(bestSea.seaT)}.`;
  const faq = [
    [`Where is it warm in ${name}?`, `The warmest cities in our data in ${name} are ${list(d.warmest.slice(0, 5).map(c => `${c.name} (${temp(c.max)})`))}, based on the average daytime high for 2015-2024.`],
    [`Where is it warmest in Europe in ${name}?`, `${list(d.europe.slice(0, 3).map(c => `${c.name} (${temp(c.max)})`))} are the warmest European cities in our data in ${name}.`],
    [`Where can you have a beach holiday in ${name}?`, beachAnswer],
    [`Which cities are coldest in ${name}?`, `${list(d.coldest.slice(0, 3).map(c => `${c.name} (high ${temp(c.max)})`))} have the lowest average daytime high of the cities in our data in ${name}.`]
  ];

  const body = `<article class="location-copy" style="margin-top:60px"><p class="section-kicker">weather by month</p><h1 style="max-width:760px;margin-bottom:18px;color:var(--ink);font-size:clamp(32px,4vw,48px)">Where is it warm in ${name}?</h1><p style="font-size:18px;color:var(--muted);max-width:700px">${intro}</p><div class="highlight-cards" style="width:100%;margin:24px 0 0">${card('☀', 'Warmest', top.name, `${temp(top.max)} high`)}${card('🇪🇺', 'Warmest in Europe', eu.name, `${temp(eu.max)} high`)}${card('🌊', 'Warmest sea', bestSea.name, temp(bestSea.seaT))}${card('❄', 'Coldest', cold.name, `${temp(cold.max)} high`)}</div><nav class="forecast-more" style="margin-top:22px">${sections.map(([id, h]) => `<a href="#${id}">${h}</a>`).join(' · ')}</nav>${sections.map(([id, h, html]) => `<h2 id="${id}">${h}</h2>${html}`).join('')}<h2 id="faq">Frequently asked questions</h2>${faq.map(([q, a]) => `<p><strong>${q}</strong><br>${a}</p>`).join('')}<h2>About these numbers</h2><p>Temperatures and rainfall are averages for 2015-2024 from the ERA5 reanalysis (via Open-Meteo), for the grid cell around each city. Sea temperatures are 2023-2025 averages from the Open-Meteo marine model. We compared the data with official station normals (NOAA, Met Office and others) and left out cities where they differ too much. A single year can be much warmer, colder or wetter than these averages: for the coming days, see the <a href="${p}14-day-forecast/">14-day forecast</a>.</p><p class="forecast-more"><a href="../${prev.toLowerCase()}/">← ${prev}</a> · <a href="../">All months</a> · <a href="../${next.toLowerCase()}/">${next} →</a></p></article>`;

  const breadcrumbHtml = `<a href="${p}">Forecast</a><span class="sep">/</span><a href="../">Weather by Month</a><span class="sep">/</span><span class="crumb-current" aria-current="page">${name}</span>`;
  const scripts = schema({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Forecast', item: 'https://www.weathertell.com/' },
    { '@type': 'ListItem', position: 2, name: 'Weather by Month', item: 'https://www.weathertell.com/weather-by-month/' },
    { '@type': 'ListItem', position: 3, name, item: `https://www.weathertell.com/weather-by-month/${slug}/` }
  ] }) + schema({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const title = `Where Is It Warm in ${name}? Weather by Month | WeatherTell`;
  const description = `Where is it warm in ${name}? Average temperature, rain, sea temperature and daylight in ${d.rows.length} cities, with the warmest places, beach weather and Europe.`;
  return { slug, html: shell(p, title, description, `${slug}/`, scripts, breadcrumbHtml, body), d };
};

const pages = monthNames.map((_, m) => monthPage(m));
for (const pg of pages) {
  fs.mkdirSync(path.join(root, 'weather-by-month', pg.slug), { recursive: true });
  fs.writeFileSync(path.join(root, 'weather-by-month', pg.slug, 'index.html'), pg.html, 'utf8');
}

// Hub: one card per month plus a year overview of warm destinations.
const hubCards = pages.map((pg, m) => `<a class="article-card" href="${pg.slug}/"><div class="article-meta"><span class="article-label">Warmest: ${pg.d.warmest[0].name}</span></div><h2>${monthNames[m]}</h2><p>Warmest in Europe: ${pg.d.europe[0].name} (${tempShort(pg.d.europe[0].max)}). ${pg.d.beach.length ? `Beach weather in ${pg.d.beach.length} ${pg.d.beach.length === 1 ? 'city' : 'cities'}.` : 'No beach weather in our cities.'}</p><span class="read-more">Weather in ${monthNames[m]} <b>→</b></span></a>`).join('');
const euRows = monthNames.map((name, m) => { const e = pages[m].d.europe; return `<tr><td><a href="${name.toLowerCase()}/">${name}</a></td><td>${pages[m].d.warmest[0].name} (${tempShort(pages[m].d.warmest[0].max)})</td><td>${e[0].name} (${tempShort(e[0].max)})</td><td>${pages[m].d.beach.length}</td></tr>`; }).join('');
const hubFaq = [
  ['Which month is warmest in Europe?', (() => { const best = monthNames.map((n, m) => [n, pages[m].d.rows.filter(c => c.region === 'Europe')]).map(([n, rs]) => [n, rs.reduce((a, c) => a + c.max, 0) / rs.length]).sort((a, b) => b[1] - a[1])[0]; return `Averaged over the European cities in our data, ${best[0]} is the warmest month, with an average high of ${temp(best[1])}.`; })()],
  ['Where is it warm in winter?', `In December, January and February the warmest places in our data are in the tropics and the Southern Hemisphere, for example ${list([...new Set([0, 1, 11].flatMap(m => pages[m].d.warmest.slice(0, 3).map(c => c.name)))].slice(0, 5))}.`],
  ['Where do these averages come from?', 'Temperatures and rainfall are 2015-2024 averages from the ERA5 reanalysis via Open-Meteo, checked against official station normals; sea temperatures come from the Open-Meteo marine model.']
];
const hubBody = `<section class="blog-hero"><p class="section-kicker">${cities.length} cities, 12 months</p><h1>Weather <em>by month</em></h1><p>Where is it warm in January, where can you swim in the sea in March, and where is it freezing in December? For every month: the warmest places, Europe, beach weather, city-trip weather and a full table with temperature, rain, sea temperature and daylight.</p></section><section class="article-grid">${hubCards}</section><article class="location-copy"><h2>The year at a glance</h2><div class="sun-table-wrap"><table class="sun-table"><thead><tr><th>Month</th><th>Warmest city</th><th>Warmest in Europe</th><th>Beach cities</th></tr></thead><tbody>${euRows}</tbody></table></div><h2>Frequently asked questions</h2>${hubFaq.map(([q, a]) => `<p><strong>${q}</strong><br>${a}</p>`).join('')}</article>`;
const hubScripts = schema({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: 'Forecast', item: 'https://www.weathertell.com/' },
  { '@type': 'ListItem', position: 2, name: 'Weather by Month', item: 'https://www.weathertell.com/weather-by-month/' }
] }) + schema({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: hubFaq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
fs.writeFileSync(path.join(root, 'weather-by-month', 'index.html'), shell('../', 'Weather by Month: Where Is It Warm? | WeatherTell', `Weather by month for ${cities.length} cities: where it is warm, beach weather, Europe and cold places in every month, with temperature, rain, sea and daylight.`, '', hubScripts, `<a href="../">Forecast</a><span class="sep">/</span><span class="crumb-current" aria-current="page">Weather by Month</span>`, hubBody), 'utf8');

console.log(`Weather by month: 12 month pages and the hub for ${cities.length} cities (${regions.map(r => `${r} ${cities.filter(c => c.region === r).length}`).join(', ')})`);
