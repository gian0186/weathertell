// Open-Meteo: via /api/om zodra OM_PROXY aan staat (nodig voor commercieel gebruik; zie api/om.js en om-proxy.mjs).
var OM_PROXY = false;
function om(url) { return OM_PROXY ? '/api/om?url=' + encodeURIComponent(url) : url; }
const FORECAST_DAYS = Number(document.body.dataset.forecastDays) || 14;
const siteHeader = document.querySelector('.site-header');
addEventListener('scroll', () => siteHeader.classList.toggle('is-stuck', scrollY > 4), { passive: true });

const searchForm = document.querySelector('#searchForm');
const searchInput = document.querySelector('#locationSearch');
const suggestions = document.querySelector('#suggestions');
const locationName = document.querySelector('#locationName');
const currentTemp = document.querySelector('#currentTemp');
const currentSymbol = document.querySelector('#currentSymbol');
const currentSummary = document.querySelector('#currentSummary');
const feelsLike = document.querySelector('#feelsLike');
const windSpeed = document.querySelector('#windSpeed');
const rainChance = document.querySelector('#rainChance');
const hourlyStrip = document.querySelector('#hourlyStrip');
const rainChart = document.querySelector('#rainChart');
const rainTooltip = document.querySelector('#rainTooltip');
const forecastGrid = document.querySelector('#forecastGrid');
const updatedText = document.querySelector('#updatedText');
const insightText = document.querySelector('#insightText');

const wxIcons = {
  sun: '<svg class="wx-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.5" fill="#fed00e"/><g stroke="#fed00e" stroke-width="1.8" stroke-linecap="round"><line x1="12" y1="1.5" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22.5"/><line x1="1.5" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22.5" y2="12"/><line x1="4.6" y1="4.6" x2="6.2" y2="6.2"/><line x1="17.8" y1="17.8" x2="19.4" y2="19.4"/><line x1="4.6" y1="19.4" x2="6.2" y2="17.8"/><line x1="17.8" y1="6.2" x2="19.4" y2="4.6"/></g></svg>',
  partlySunny: '<svg class="wx-icon" viewBox="0 0 24 24"><circle cx="9.5" cy="9" r="4.5" fill="#fed00e"/><g fill="#eef1ee" style="filter:drop-shadow(0 1px 0 rgba(23,37,34,.1))"><rect x="8" y="15.3" width="15" height="3.7" rx="1.85"/><circle cx="12.8" cy="14.4" r="4.1"/><circle cx="18.7" cy="14.8" r="3"/></g></svg>',
  moon: '<svg class="wx-icon" viewBox="0 0 24 24"><path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A8.5 8.5 0 0 1 15.5 3.5Z" fill="#cbd5f5"/><g fill="#fed00e"><circle cx="20" cy="5.5" r="1"/><circle cx="17" cy="9.5" r=".7"/><circle cx="21.5" cy="10.5" r=".6"/></g></svg>',
  partlyMoon: '<svg class="wx-icon" viewBox="0 0 24 24"><path d="M11 3.2a5.6 5.6 0 0 0 4.9 8.3 5.6 5.6 0 0 1-7.5 5.4A5.6 5.6 0 0 1 11 3.2Z" fill="#cbd5f5"/><g fill="#eef1ee" style="filter:drop-shadow(0 1px 0 rgba(23,37,34,.1))"><rect x="8" y="15.3" width="15" height="3.7" rx="1.85"/><circle cx="12.8" cy="14.4" r="4.1"/><circle cx="18.7" cy="14.8" r="3"/></g></svg>',
  cloudy: '<svg class="wx-icon" viewBox="0 0 24 24" style="filter:drop-shadow(0 1.5px 0 rgba(23,37,34,.12))"><g fill="#eef1ee"><rect x="1.1" y="9" width="21.8" height="4.5" rx="2.25"/><circle cx="8.3" cy="7.9" r="5.1"/><circle cx="16.1" cy="8.3" r="3.75"/></g></svg>',
  fog: '<svg class="wx-icon" viewBox="0 0 24 24" style="filter:drop-shadow(0 1.5px 0 rgba(23,37,34,.12))"><g fill="#eef1ee"><rect x="1.1" y="9" width="21.8" height="4.5" rx="2.25"/><circle cx="8.3" cy="7.9" r="5.1"/><circle cx="16.1" cy="8.3" r="3.75"/></g><g stroke="#8fa19c" stroke-width="1.6" stroke-linecap="round"><line x1="3" y1="17" x2="21" y2="17"/><line x1="5" y1="20.5" x2="19" y2="20.5"/></g></svg>',
  drizzle: '<svg class="wx-icon" viewBox="0 0 24 24" style="filter:drop-shadow(0 1.5px 0 rgba(23,37,34,.12))"><g fill="#eef1ee"><rect x="1.1" y="9" width="21.8" height="4.5" rx="2.25"/><circle cx="8.3" cy="7.9" r="5.1"/><circle cx="16.1" cy="8.3" r="3.75"/></g><g stroke="#0d54c9" stroke-width="1.6" stroke-linecap="round"><line x1="9" y1="16" x2="8" y2="19"/><line x1="14" y1="16" x2="13" y2="19"/></g></svg>',
  rain: '<svg class="wx-icon" viewBox="0 0 24 24" style="filter:drop-shadow(0 1.5px 0 rgba(23,37,34,.12))"><g fill="#c9d2ce"><rect x="1.1" y="9" width="21.8" height="4.5" rx="2.25"/><circle cx="8.3" cy="7.9" r="5.1"/><circle cx="16.1" cy="8.3" r="3.75"/></g><g stroke="#0d54c9" stroke-width="1.8" stroke-linecap="round"><line x1="7" y1="16" x2="6" y2="19.5"/><line x1="12" y1="16" x2="11" y2="19.5"/><line x1="17" y1="16" x2="16" y2="19.5"/></g></svg>',
  snow: '<svg class="wx-icon" viewBox="0 0 24 24" style="filter:drop-shadow(0 1.5px 0 rgba(23,37,34,.12))"><g fill="#eef1ee"><rect x="1.1" y="9" width="21.8" height="4.5" rx="2.25"/><circle cx="8.3" cy="7.9" r="5.1"/><circle cx="16.1" cy="8.3" r="3.75"/></g><g fill="#0d54c9"><circle cx="8" cy="17.5" r="1.1"/><circle cx="12.5" cy="19.5" r="1.1"/><circle cx="16" cy="17.5" r="1.1"/></g></svg>',
  showers: '<svg class="wx-icon" viewBox="0 0 24 24"><circle cx="8" cy="7" r="3.6" fill="#fed00e"/><g fill="#c9d2ce" style="filter:drop-shadow(0 1.2px 0 rgba(23,37,34,.12))"><rect x="4.5" y="12.5" width="17" height="4" rx="2"/><circle cx="10.7" cy="11.5" r="4.4"/><circle cx="17.7" cy="11.9" r="3.3"/></g><g stroke="#0d54c9" stroke-width="1.8" stroke-linecap="round"><line x1="10" y1="19" x2="9" y2="22.5"/><line x1="15" y1="19" x2="14" y2="22.5"/></g></svg>',
  thunder: '<svg class="wx-icon" viewBox="0 0 24 24" style="filter:drop-shadow(0 1.5px 0 rgba(23,37,34,.15))"><g fill="#9aa6a1"><rect x="1.1" y="9" width="21.8" height="4.5" rx="2.25"/><circle cx="8.3" cy="7.9" r="5.1"/><circle cx="16.1" cy="8.3" r="3.75"/></g><polygon points="13,13.5 9.5,18 11.7,18 10.3,22.5 15,16.5 12.6,16.5" fill="#e77b5e"/></svg>'
};
const weatherLabels = {
  0: ['Sunny', wxIcons.sun], 1: ['Mostly sunny', wxIcons.partlySunny], 2: ['Partly cloudy', wxIcons.partlySunny], 3: ['Cloudy', wxIcons.cloudy],
  45: ['Foggy', wxIcons.fog], 48: ['Foggy', wxIcons.fog], 51: ['Light drizzle', wxIcons.drizzle], 53: ['Drizzle', wxIcons.drizzle], 55: ['Drizzle', wxIcons.drizzle],
  61: ['Light rain', wxIcons.rain], 63: ['Rain', wxIcons.rain], 65: ['Heavy rain', wxIcons.rain], 71: ['Light snow', wxIcons.snow], 73: ['Snow', wxIcons.snow], 75: ['Heavy snow', wxIcons.snow],
  80: ['Showers', wxIcons.showers], 81: ['Showers', wxIcons.showers], 82: ['Heavy showers', wxIcons.showers], 95: ['Thunderstorm', wxIcons.thunder], 96: ['Thunderstorm', wxIcons.thunder], 99: ['Thunderstorm', wxIcons.thunder]
};
const nightWeatherLabels = {
  0: ['Clear', wxIcons.moon], 1: ['Mostly clear', wxIcons.partlyMoon], 2: ['Partly cloudy', wxIcons.partlyMoon]
};
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fullDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const locationPage = document.body.dataset.locationName;
let selectedPlace = {
  name: locationPage || 'London',
  admin1: document.body.dataset.locationRegion || 'England',
  latitude: Number(document.body.dataset.latitude) || 51.5074,
  longitude: Number(document.body.dataset.longitude) || -0.1278
};

async function reverseGeocode(latitude, longitude) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!response.ok) return null;
    const data = await response.json();
    const name = data.city || data.locality;
    return name ? { name, admin1: data.principalSubdivision || '' } : null;
  } catch (error) {
    return null;
  }
}

function applyResolvedName(place, latitude, longitude) {
  if (!place || selectedPlace.latitude !== latitude || selectedPlace.longitude !== longitude) return;
  const index = savedIndex(selectedPlace);
  selectedPlace.name = place.name;
  selectedPlace.admin1 = place.admin1;
  // Saved before the name was known: store the real name there too.
  if (index >= 0 && savedPlaces[index].name === 'My location') storePlaces(savedPlaces.map((p, i) => i === index ? { ...p, name: place.name, admin1: place.admin1 } : p));
  locationName.textContent = `${place.name}${place.admin1 ? `, ${place.admin1}` : ''}`;
  renderPlaces();
}

const sharedLocationParams = new URLSearchParams(window.location.search);
const sharedLat = parseFloat(sharedLocationParams.get('lat'));
const sharedLon = parseFloat(sharedLocationParams.get('lon'));
if (!locationPage && Number.isFinite(sharedLat) && Number.isFinite(sharedLon)) {
  selectedPlace = { name: 'My location', latitude: sharedLat, longitude: sharedLon };
  window.history.replaceState({}, '', window.location.pathname);
  // BigDataCloud's free client-side API may only be used for the device's own
  // location. These coordinates come from the "use my location" buttons on our
  // own pages, so only look up the place name when we arrive from one of them,
  // not for a hand-made or forwarded ?lat=&lon= link.
  const cameFromOwnSite = document.referrer.startsWith(window.location.origin + '/');
  if (cameFromOwnSite) reverseGeocode(sharedLat, sharedLon).then(place => applyResolvedName(place, sharedLat, sharedLon));
}

const sharedQuery = sharedLocationParams.get('q');
let handledByQuery = false;
if (!locationPage && sharedQuery && sharedQuery.trim().length >= 2) {
  handledByQuery = true;
  searchInput.value = sharedQuery;
  window.history.replaceState({}, '', window.location.pathname);
  findPlaces(sharedQuery)
    .then(places => { if (places[0]) { searchInput.value = places[0].name; loadWeather(places[0]); } else { loadWeather(selectedPlace); } })
    .catch(() => loadWeather(selectedPlace));
}

function getWeatherLabel(code, isDay = 1) { return (isDay === 0 && nightWeatherLabels[code]) || weatherLabels[code] || ['Changeable', wxIcons.partlySunny]; }
function formatHour(iso) { return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
function formatDay(iso, index) { return index === 0 ? 'Today' : fullDays[new Date(`${iso}T12:00:00`).getDay()]; }
const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDayDate(iso) { const d = new Date(`${iso}T12:00:00`); return `${d.getDate()} ${shortMonths[d.getMonth()]}`; }
function windDirection(degrees) { const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']; return points[Math.round(degrees / 45) % 8]; }
function safeNumber(value, fallback = '--') { return Number.isFinite(value) ? Math.round(value) : fallback; }

function renderHourly(data) {
  const start = currentHourIndex(data);
  hourlyStrip.innerHTML = data.hourly.time.slice(start, start + 8).map((time, offset) => {
    const index = start + offset;
    const [label, icon] = getWeatherLabel(data.hourly.weather_code[index], data.hourly.is_day[index]);
    return `<div class="hour ${offset === 0 ? 'current' : ''}"><span>${offset === 0 ? 'Now' : formatHour(time)}</span><b title="${label}">${icon}</b><strong>${safeNumber(data.hourly.temperature_2m[index])}°</strong></div>`;
  }).join('');
}

// Rain chart: 3, 8 or 24 hours. 24 hours is hourly, from the same data as the rest of the page.
// 3 and 8 hours use 15-minute values where a model really provides them: HRRR in the contiguous US and ICON-D2 in
// central Europe. Elsewhere Open-Meteo only spreads hourly values evenly, so there we offer 8 and 24 hours per hour.
// Open-Meteo gives precipitation for the hour or quarter before the timestamp, so each slot takes the next value.
function currentHourIndex(data) {
  const nowHour = data.current && data.current.time ? data.current.time.slice(0, 13) + ':00' : null;
  const idx = nowHour ? data.hourly.time.findIndex(t => t >= nowHour) : 0;
  return idx > 0 ? idx : 0;
}
function quarterModel({ latitude: a, longitude: b }) {
  if (a >= 25 && a <= 49.4 && b >= -124.8 && b <= -67) return ['gfs_hrrr', 'HRRR'];
  if ((a >= 47 && a <= 55.5 && b >= 2.5 && b <= 15) || (a >= 50.5 && a <= 52.5 && b >= -0.6 && b < 2.5)) return ['icon_d2', 'ICON-D2'];
  return null;
}
let rainRequest = 0;
const RAIN_LEVELS = [{ upTo: 2, key: 'light', label: 'Light' }, { upTo: 8, key: 'moderate', label: 'Medium' }, { upTo: Infinity, key: 'heavy', label: 'Heavy' }];
const rainLevel = v => RAIN_LEVELS.findIndex(l => v < l.upTo);

function renderRainChart(data) {
  if (!rainChart) return;
  const request = ++rainRequest;
  const place = selectedPlace;
  const section = rainChart.closest('.rain-section');
  const heading = section && section.querySelector('.section-heading-row');
  const kicker = section && section.querySelector('.section-kicker');
  const oldSwitch = section && section.querySelector('.rain-range');
  if (oldSwitch) oldSwitch.remove();

  const source = place && quarterModel(place);
  const hasQuarters = Boolean(source), quarterSource = source && source[1];
  const start = currentHourIndex(data);
  const hourly = data.hourly.time.slice(start, start + 24).map((time, i) => {
    const v = data.hourly.precipitation[start + i + 1];
    return { time, value: Number.isFinite(v) ? v : 0 };
  });
  const snowHours = new Set(data.hourly.time.filter((t, i) => [71, 73, 75, 77, 85, 86].includes(data.hourly.weather_code[i])).map(t => t.slice(0, 13)));
  const draw = (list, hours, minutes) => {
    if (kicker) kicker.textContent = `next ${hours} hours`;
    drawRainChart(list, hours, minutes, snowHours, quarterSource);
  };
  draw(hourly, 24, 60);
  if (!heading || !place) return;

  const rangeSwitch = document.createElement('div');
  rangeSwitch.className = 'rain-range';
  rangeSwitch.setAttribute('role', 'group');
  rangeSwitch.setAttribute('aria-label', 'Hours shown in the rain chart');
  rangeSwitch.innerHTML = (hasQuarters ? [3, 8, 24] : [8, 24]).map(h => `<button type="button" data-range="${h}" aria-pressed="${h === 24}">${h} hours</button>`).join('');
  heading.appendChild(rangeSwitch);

  let quarters = null, chosen = 24;
  const choose = h => { chosen = h; rangeSwitch.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.range) === h))); };
  rangeSwitch.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const hours = Number(button.dataset.range);
    if (hours === chosen) return;
    choose(hours);
    if (hours === 24 || !hasQuarters) { draw(hourly.slice(0, hours), hours, 60); return; }
    try {
      // Fetch again after 15 minutes so that "Now" stays correct.
      if (!quarters || Date.now() - quarters.fetched > 15 * 60000) {
        const response = await fetch(om(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&minutely_15=precipitation&forecast_minutely_15=33&timezone=auto&models=${source[0]}`));
        if (!response.ok) throw new Error('No 15-minute values');
        const { time, precipitation } = (await response.json()).minutely_15;
        if (time.length < 33 || !precipitation.every(Number.isFinite)) throw new Error('No 15-minute values');
        quarters = { list: time.slice(0, 32).map((t, i) => ({ time: t, value: precipitation[i + 1] * 4 })), fetched: Date.now() };
      }
      if (request === rainRequest && chosen === hours) draw(quarters.list.slice(0, hours * 4), hours, 15);
    } catch (error) {
      if (request !== rainRequest) return;
      choose(24);
      draw(hourly, 24, 60);
      const hint = section.querySelector('.rain-hint');
      if (hint) hint.textContent = 'The 15-minute forecast is not available right now. This is the hourly forecast.';
    }
  });
}

// "overnight", "tomorrow afternoon" and so on, seen from the start of the chart.
function dayPart(iso, nowIso) {
  const hour = Number(iso.slice(11, 13));
  const part = hour < 6 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3;
  if (iso.slice(0, 10) === nowIso.slice(0, 10)) return ['tonight', 'this morning', 'this afternoon', 'this evening'][part];
  return [Number(nowIso.slice(11, 13)) < 6 ? 'tomorrow night' : 'overnight', 'tomorrow morning', 'tomorrow afternoon', 'tomorrow evening'][part];
}

function rainSummary(list, hours, minutes, snowHours) {
  // Wet spells with at most an hour between them count as one.
  const periods = [];
  list.forEach((p, i) => {
    if (p.value < 0.1) return;
    const last = periods[periods.length - 1];
    if (last && (i - last.end) * minutes <= 60) last.end = i + 1; else periods.push({ start: i, end: i + 1 });
  });
  if (!periods.length) return ['Staying dry', `No rain or snow expected in the next ${hours} hours.`];
  const now = list[0].time;
  const what = p => {
    const part = list.slice(p.start, p.end);
    const kind = ['light', 'moderate', 'heavy'][rainLevel(Math.max(...part.map(x => x.value)))];
    return `${kind} ${part.some(x => snowHours.has(x.time.slice(0, 13))) ? 'precipitation' : 'rain'}`;
  };
  const at = i => formatHour(list[i].time);
  const [first, next] = periods;
  const open = first.end >= list.length;
  let title = what(first);
  title = title[0].toUpperCase() + title.slice(1);
  if (first.start === 0) title += open ? ' now and for the next few hours' : ` now, until about ${at(first.end)}`;
  else title += ` ${dayPart(list[first.start].time, now)}` + (open ? ` from ${at(first.start)}` : `, ${at(first.start)} to ${at(first.end)}`);
  const total = list.reduce((sum, p) => sum + p.value * minutes / 60, 0);
  const inches = total / 25.4;
  const later = next ? `More ${what(next)} ${dayPart(list[next.start].time, now)} from ${at(next.start)}. ` : '';
  return [title, `${first.start > 0 ? 'Dry until then. ' : ''}${later}About ${total.toFixed(1)} mm (${inches < 0.01 ? 'under 0.01' : inches.toFixed(2)} in) in total over ${hours} hours.`];
}

function drawRainChart(list, hours, minutes, snowHours, quarterSource) {
  // The heaviest class present decides how the height is divided, so that a light shower is easy to see too.
  // Within "light" the height rises faster at first: 0.5 mm/h is already noticeable outside.
  const peak = Math.max(...list.map(p => p.value));
  const top = Math.max(30, peak);
  const share = [[64, 22, 14], [42, 42, 16], [34, 33, 33]][rainLevel(peak)];
  const heightOf = v => { const i = rainLevel(v); const from = [0, 2, 8][i], to = [2, 8, top][i]; const part = (v - from) / (to - from); return share.slice(0, i).reduce((a, b) => a + b, 0) + share[i] * (i ? part : Math.pow(part, .6)); };
  const [title, detail] = rainSummary(list, hours, minutes, snowHours);
  const every = { 3: 4, 8: minutes === 15 ? 8 : 2, 24: 6 }[hours];
  const ticks = list.map((p, i) => i % every ? '' : `<span style="left:${(i / list.length * 100).toFixed(2)}%">${i ? formatHour(p.time) : 'Now'}</span>`).join('');
  const bars = list.map(p => `<i><b class="rain-${RAIN_LEVELS[rainLevel(p.value)].key}" style="height:${p.value > 0 ? Math.max(heightOf(p.value), 3).toFixed(1) : 0}%"></b></i>`).join('');
  rainChart.innerHTML = `<div class="rain-summary"><strong>${title}</strong><span>${detail}</span></div>
    <div class="rain-plot" tabindex="0" role="img" aria-label="Rainfall per ${minutes === 15 ? '15 minutes' : 'hour'}. ${title}. ${detail}">
      <div class="rain-levels" style="grid-template-rows:${share.slice().reverse().map(x => `${x}fr`).join(' ')}">${RAIN_LEVELS.slice().reverse().map(l => `<span>${l.label}</span>`).join('')}</div>
      <div class="rain-bars">${bars}</div>
      <div class="rain-ticks">${ticks}</div>
    </div>`;

  const hint = rainChart.closest('.rain-section') && rainChart.closest('.rain-section').querySelector('.rain-hint');
  if (hint) hint.textContent = minutes === 15
    ? `In 15-minute steps, from the ${quarterSource} weather model. This is not radar: a shower can arrive earlier or later, or just miss you.`
    : 'Hourly forecast. Tap a bar to see the amount.';

  const plot = rainChart.querySelector('.rain-plot');
  const barBox = rainChart.querySelector('.rain-bars');
  let active = -1;
  const hide = () => { if (active >= 0) barBox.children[active].classList.remove('active'); active = -1; rainTooltip.hidden = true; };
  const show = index => {
    hide();
    active = Math.max(0, Math.min(list.length - 1, index));
    const bar = barBox.children[active];
    bar.classList.add('active');
    const { time, value } = list[active];
    const end = new Date(new Date(time).getTime() + minutes * 60000);
    rainTooltip.innerHTML = `<strong>${formatHour(time)} – ${formatHour(end)}</strong><span>${value > 0 ? `${value.toFixed(1)} mm/h` : 'Dry'}</span>`;
    rainTooltip.hidden = false;
    const wrap = rainTooltip.offsetParent.getBoundingClientRect(), box = bar.getBoundingClientRect(), fill = bar.firstElementChild.getBoundingClientRect();
    rainTooltip.style.left = `${Math.min(Math.max(box.left + box.width / 2 - wrap.left, 58), wrap.width - 58)}px`;
    rainTooltip.style.top = `${fill.top - wrap.top - 8}px`;
  };
  const fromPointer = event => { const r = barBox.getBoundingClientRect(); show(Math.floor((event.clientX - r.left) / r.width * list.length)); };
  rainTooltip.hidden = true;
  barBox.addEventListener('pointermove', fromPointer);
  barBox.addEventListener('pointerdown', fromPointer);
  barBox.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') hide(); });
  plot.addEventListener('blur', hide);
  plot.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(active + (event.key === 'ArrowRight' ? 1 : -1));
  });
}

function formatMm(value) {
  if (!Number.isFinite(value) || value <= 0) return '';
  return `${value.toFixed(1)} mm`;
}

function formatMmPlain(value) {
  return `${(Number.isFinite(value) ? value : 0).toFixed(1)} mm`;
}

function formatFullDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return `${fullDays[d.getDay()]} ${d.getDate()} ${shortMonths[d.getMonth()]}`;
}

function renderNarrative(data, cityName) {
  const narrativeNow = document.querySelector('#narrativeNow');
  if (!narrativeNow) return;
  const current = data.current;
  const [label] = getWeatherLabel(current.weather_code, current.is_day);
  const humidity = safeNumber(current.relative_humidity_2m);
  const windDir = windDirection(current.wind_direction_10m);
  const windKmh = safeNumber(current.wind_speed_10m);
  const todayMax = safeNumber(data.daily.temperature_2m_max[0]);
  const todayMin = safeNumber(data.daily.temperature_2m_min[0]);
  const todaySunHours = (data.daily.sunshine_duration ? data.daily.sunshine_duration[0] : 0) || 0;
  const todayDayName = fullDays[new Date().getDay()];

  narrativeNow.innerHTML = `Right now in ${cityName} it's ${safeNumber(current.temperature_2m)}°C with ${label.toLowerCase()}. The feels-like temperature is ${safeNumber(current.apparent_temperature)}°C, humidity is ${humidity}%, and wind is blowing from the ${windDir} at ${windKmh} km/h.<br><br>Today (${todayDayName}) will reach a high of ${todayMax}°C and a low of ${todayMin}°C, with ${formatMmPlain(data.daily.precipitation_sum ? data.daily.precipitation_sum[0] : 0)} of rain and ${(todaySunHours / 3600).toFixed(1)} hours of sunshine.`;

  const tomorrowEl = document.querySelector('#narrativeTomorrow');
  if (tomorrowEl && data.daily.time[1]) {
    const tMax = safeNumber(data.daily.temperature_2m_max[1]);
    const tMin = safeNumber(data.daily.temperature_2m_min[1]);
    const tSun = ((data.daily.sunshine_duration ? data.daily.sunshine_duration[1] : 0) || 0) / 3600;
    const tChance = safeNumber(data.daily.precipitation_probability_max[1], 0);
    const tomorrowDayName = fullDays[(new Date().getDay() + 1) % 7];
    tomorrowEl.innerHTML = `Tomorrow (${tomorrowDayName}), the high in ${cityName} will be ${tMax}°C and the low ${tMin}°C. ${formatMmPlain(data.daily.precipitation_sum ? data.daily.precipitation_sum[1] : 0)} of rain is expected with ${tSun.toFixed(1)} hours of sunshine. The chance of rain is ${tChance}%. This data is updated several times a day via Open-Meteo.`;
  }

  const weekendEl = document.querySelector('#narrativeWeekend');
  if (weekendEl) weekendEl.innerHTML = weekendNarrative(data, cityName);

  const weekEl = document.querySelector('#narrativeWeek');
  if (weekEl) {
    const days7Max = data.daily.temperature_2m_max.slice(0, 7).filter(Number.isFinite);
    const days7Min = data.daily.temperature_2m_min.slice(0, 7).filter(Number.isFinite);
    const avgMax = days7Max.length ? Math.round(days7Max.reduce((a, b) => a + b, 0) / days7Max.length) : '--';
    const avgMin = days7Min.length ? Math.round(days7Min.reduce((a, b) => a + b, 0) / days7Min.length) : '--';
    const precipSum7 = (data.daily.precipitation_sum || []).slice(0, 7);
    const totalRain = precipSum7.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
    const rainDays = precipSum7.filter(v => Number.isFinite(v) && v >= 1).length;
    const sunnyDays = (data.daily.sunshine_duration || []).slice(0, 7).filter(v => Number.isFinite(v) && v / 3600 >= 6).length;
    weekEl.innerHTML = `Over the coming week, the average high in ${cityName} is expected to be around ${avgMax}°C and the average low around ${avgMin}°C. ${formatMmPlain(totalRain)} of rain is expected, spread across ${rainDays} day${rainDays === 1 ? '' : 's'}, with ${sunnyDays} mostly sunny day${sunnyDays === 1 ? '' : 's'}.`;
  }

  const extremesEl = document.querySelector('#narrativeExtremes');
  if (extremesEl) {
    const maxes = data.daily.temperature_2m_max.slice(0, FORECAST_DAYS);
    const mins = data.daily.temperature_2m_min.slice(0, FORECAST_DAYS);
    let warmIdx = 0, coldIdx = 0;
    maxes.forEach((v, i) => { if (Number.isFinite(v) && (!Number.isFinite(maxes[warmIdx]) || v > maxes[warmIdx])) warmIdx = i; });
    mins.forEach((v, i) => { if (Number.isFinite(v) && (!Number.isFinite(mins[coldIdx]) || v < mins[coldIdx])) coldIdx = i; });
    extremesEl.innerHTML = `The warmest day in the ${FORECAST_DAYS}-day forecast for ${cityName} is ${formatFullDate(data.daily.time[warmIdx])} at ${safeNumber(maxes[warmIdx])}°C. The coldest night falls on ${formatFullDate(data.daily.time[coldIdx])} at ${safeNumber(mins[coldIdx])}°C. Click a day for hourly details.`;
  }

  document.querySelectorAll('.narrative-city-name').forEach(el => { el.textContent = cityName; });
}

// Weekend forecast text for the weekend page (#narrativeWeekend): Saturday and Sunday of the coming weekend,
// or, on a Sunday, today plus next weekend.
function weekendDayText(d, i) {
  const [label] = getWeatherLabel(d.weather_code[i], 1);
  const sun = Math.round((d.sunshine_duration[i] || 0) / 3600);
  const mm = d.precipitation_sum[i];
  const mx = d.temperature_2m_max[i], mn = d.temperature_2m_min[i];
  return `<strong>${formatFullDate(d.time[i])}:</strong> ${label.toLowerCase()}, a high of ${safeNumber(mx)}°C (${safeNumber(mx * 9 / 5 + 32)}°F) and a low of ${safeNumber(mn)}°C (${safeNumber(mn * 9 / 5 + 32)}°F). ${safeNumber(d.precipitation_probability_max[i], 0)}% chance of rain${Number.isFinite(mm) && mm >= 0.1 ? `, about ${formatMmPlain(mm)}` : ''}, wind up to ${safeNumber(d.wind_speed_10m_max[i] * 0.621)} mph and ${sun} hours of sunshine.`;
}
function weekendNarrative(data, cityName) {
  const d = data.daily;
  const dow = i => new Date(`${d.time[i]}T12:00:00`).getDay();
  const parts = [];
  if (dow(0) === 0) parts.push(`It is still the weekend in ${cityName} today. ${weekendDayText(d, 0)}`);
  const sat = d.time.findIndex((t, i) => dow(i) === 6);
  if (sat >= 0 && d.time[sat + 1]) {
    const days = [sat, sat + 1];
    const score = i => (d.precipitation_probability_max[i] || 0) - ((d.sunshine_duration[i] || 0) / 3600) * 5;
    const best = score(days[0]) <= score(days[1]) ? days[0] : days[1];
    const intro = dow(0) === 0 ? `Next weekend in ${cityName}:` : (sat === 0 ? `This weekend in ${cityName}:` : `The coming weekend in ${cityName}:`);
    const note = sat >= 5 ? ' The weekend is still several days away, so the forecast may change.' : '';
    parts.push(`${intro} ${days.map(i => weekendDayText(d, i)).join(' ')} The better day to be outdoors looks like ${fullDays[dow(best)]}.${note}`);
  }
  return parts.join('</p><p>');
}

function renderForecast(data) {
  const maxes = data.daily.temperature_2m_max.slice(0, FORECAST_DAYS);
  const mins = data.daily.temperature_2m_min.slice(0, FORECAST_DAYS);
  const finiteMaxes = maxes.filter(Number.isFinite);
  const finiteMins = mins.filter(Number.isFinite);
  const globalMax = finiteMaxes.length ? Math.max(...finiteMaxes) : 20;
  const globalMin = finiteMins.length ? Math.min(...finiteMins) : 0;
  const span = Math.max(1, globalMax - globalMin);
  forecastGrid.innerHTML = data.daily.time.slice(0, FORECAST_DAYS).map((date, index) => {
    const [label, icon] = getWeatherLabel(data.daily.weather_code[index]);
    const rain = safeNumber(data.daily.precipitation_probability_max[index], 0);
    const wind = safeNumber(data.daily.wind_speed_10m_max[index], 0);
    const dayMax = maxes[index];
    const dayMin = mins[index];
    const fromPct = Number.isFinite(dayMin) ? ((dayMin - globalMin) / span) * 100 : 0;
    const toPct = Number.isFinite(dayMax) ? ((dayMax - globalMin) / span) * 100 : 100;

    const hourStart = index * 24;
    const hourTimes = data.hourly.time.slice(hourStart, hourStart + 24);
    const hourBlocks = hourTimes.map((time, hourIndex) => {
      const i = hourStart + hourIndex;
      const [, hourIcon] = getWeatherLabel(data.hourly.weather_code[i], data.hourly.is_day[i]);
      const mm = formatMm(data.hourly.precipitation[i]);
      return `<div class="hour-block"><span class="hour-time">${formatHour(time)}</span><b>${hourIcon}</b><strong>${safeNumber(data.hourly.temperature_2m[i])}°</strong><span class="hour-rain">${mm}</span></div>`;
    }).join('');

    return `<article class="forecast-row"><button type="button" class="forecast-summary" aria-expanded="false"><span class="day">${formatDay(date, index)}<small>${formatDayDate(date)}</small></span><div class="forecast-icon" title="${label}">${icon}</div><p class="forecast-desc">${label}</p><div class="temp-range" title="${safeNumber(dayMax)}° / ${safeNumber(dayMin)}°"><strong>${safeNumber(dayMax)}°</strong><span class="range-track"><span class="range-fill" style="left:${fromPct.toFixed(1)}%;right:${(100 - toPct).toFixed(1)}%"></span></span><span class="range-min">${safeNumber(dayMin)}°</span></div><div class="forecast-meta"><div class="rain-meter" title="${rain}% chance of rain"><span class="rain-track"><span class="rain-fill" style="width:${rain}%"></span></span><span class="rain-value">${rain}%</span></div><span class="wind-value">Wind ${wind} km/h</span></div><span class="expand-icon" aria-hidden="true">⌄</span></button><div class="forecast-hourly" hidden><div class="hourly-scroll">${hourBlocks}</div></div></article>`;
  }).join('');

  if (FORECAST_DAYS > 7) {
    let toggle = forecastGrid.parentElement.querySelector('.forecast-toggle');
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.className = 'forecast-toggle';
      toggle.type = 'button';
      toggle.textContent = `Show ${FORECAST_DAYS} days`;
      forecastGrid.parentElement.append(toggle);
      toggle.addEventListener('click', () => {
        const expanded = forecastGrid.classList.toggle('show-all');
        toggle.textContent = expanded ? 'Show less' : `Show ${FORECAST_DAYS} days`;
      });
    }
  }
}

forecastGrid.addEventListener('click', event => {
  const summary = event.target.closest('.forecast-summary');
  if (!summary) return;
  const row = summary.closest('.forecast-row');
  const panel = row.querySelector('.forecast-hourly');
  const isOpen = row.classList.contains('is-open');
  forecastGrid.querySelectorAll('.forecast-row.is-open').forEach(openRow => {
    if (openRow !== row) {
      openRow.classList.remove('is-open');
      openRow.querySelector('.forecast-summary').setAttribute('aria-expanded', 'false');
      openRow.querySelector('.forecast-hourly').hidden = true;
    }
  });
  row.classList.toggle('is-open', !isOpen);
  summary.setAttribute('aria-expanded', String(!isOpen));
  panel.hidden = isOpen;
});

function renderWeather(data) {
  const current = data.current;
  const [label, icon] = getWeatherLabel(current.weather_code, current.is_day);
  const rainProbability = safeNumber(data.daily.precipitation_probability_max[0], 0);
  locationName.textContent = `${selectedPlace.name}, ${selectedPlace.admin1 || selectedPlace.country || ''}`.replace(/, $/, '');
  currentTemp.textContent = `${safeNumber(current.temperature_2m)}°`;
  currentSymbol.innerHTML = icon;
  currentSummary.textContent = label;
  feelsLike.textContent = `${safeNumber(current.apparent_temperature)}°`;
  windSpeed.textContent = `${windDirection(current.wind_direction_10m)} ${Math.round(current.wind_speed_10m * 0.621)} mph`;
  rainChance.textContent = `${rainProbability}%`;
  updatedText.textContent = `Updated at ${formatHour(current.time)}`;
  const daylightEl = document.querySelector('#daylightText');
  if (daylightEl && data.daily.sunrise && data.daily.sunset) daylightEl.textContent = `${data.daily.sunrise[0].slice(11, 16)} — ${data.daily.sunset[0].slice(11, 16)}`;
  insightText.innerHTML = `${rainProbability < 30 ? 'It should stay mostly dry today.' : "An umbrella isn't a bad idea today."} The best hours to be outside are between <strong>11:00 and 16:00</strong>.`;
  renderHourly(data);
  renderRainChart(data);
  renderForecast(data);
  renderNarrative(data, locationPage || selectedPlace.name);
}

async function loadWeather(place) {
  if (place !== selectedPlace) placeNote.textContent = '';
  selectedPlace = place;
  renderPlaces();
  locationName.textContent = `${place.name}${place.admin1 ? `, ${place.admin1}` : ''}`;
  updatedText.textContent = 'Loading forecast...';
  try {
    const params = new URLSearchParams({ latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: FORECAST_DAYS, current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,is_day,relative_humidity_2m', hourly: 'temperature_2m,weather_code,precipitation,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,precipitation_sum,sunshine_duration,sunrise,sunset' });
    const response = await fetch(om(`https://api.open-meteo.com/v1/forecast?${params}`));
    if (!response.ok) throw new Error('Weather data unavailable');
    const data = await response.json();
    // Another place was chosen in the meantime: drop this answer.
    if (selectedPlace !== place) return;
    renderWeather(data);
  } catch (error) {
    if (selectedPlace !== place) return;
    updatedText.textContent = 'Could not load the forecast';
    console.error(error);
  }
}

async function findPlaces(query) {
  if (query.trim().length < 2) return [];
  const response = await fetch(om(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`));
  const result = await response.json();
  return result.results || [];
}

function showSuggestions(places) {
  suggestions.innerHTML = places.map((place, index) => `<button class="suggestion" type="button" data-place-index="${index}"><span>${place.name}</span><small>${place.admin1 || place.country || ''}</small></button>`).join('');
  suggestions.hidden = places.length === 0;
  suggestions.querySelectorAll('.suggestion').forEach(button => button.addEventListener('click', () => {
    const place = places[Number(button.dataset.placeIndex)];
    searchInput.value = place.name;
    suggestions.hidden = true;
    loadWeather(place);
  }));
}

let searchTimer;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    try { showSuggestions(await findPlaces(searchInput.value)); } catch { suggestions.hidden = true; }
  }, 250);
});
searchForm.addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const places = await findPlaces(searchInput.value);
    if (places[0]) { searchInput.value = places[0].name; suggestions.hidden = true; loadWeather(places[0]); }
  } catch { updatedText.textContent = 'Search temporarily unavailable'; }
});
document.addEventListener('click', event => { if (!searchForm.contains(event.target)) suggestions.hidden = true; });
document.querySelector('#locationButton').addEventListener('click', () => {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(async position => {
    const { latitude, longitude } = position.coords;
    loadWeather({ name: 'My location', latitude, longitude });
    applyResolvedName(await reverseGeocode(latitude, longitude), latitude, longitude);
  }, () => { updatedText.textContent = 'Could not determine your location'; });
});
// Saved places live only in localStorage on the visitor's own device.
// The first place in the list is the one the homepage opens with.
const PLACES_KEY = 'wt-places';
const MAX_PLACES = 8;
const isHomePage = window.location.pathname === '/' || window.location.pathname === '/index.html';
const placeTemps = new Map();

function readPlaces() {
  try {
    const list = JSON.parse(localStorage.getItem(PLACES_KEY));
    return Array.isArray(list) ? list.filter(p => p && typeof p.name === 'string' && Number.isFinite(p.latitude) && Number.isFinite(p.longitude)).slice(0, MAX_PLACES) : [];
  } catch (error) { return []; }
}
let savedPlaces = readPlaces();

function storePlaces(list) {
  try { localStorage.setItem(PLACES_KEY, JSON.stringify(list)); } catch (error) { return false; }
  savedPlaces = list;
  return true;
}

// Search can return slightly different coordinates than the location page for the same place.
function samePlace(a, b) {
  const dLat = Math.abs(a.latitude - b.latitude), dLon = Math.abs(a.longitude - b.longitude);
  return (dLat < 0.005 && dLon < 0.005) || (a.name === b.name && dLat < 0.1 && dLon < 0.15);
}
const savedIndex = place => savedPlaces.findIndex(p => samePlace(p, place));
const placeKey = place => `${place.latitude},${place.longitude}`;

const savedRow = document.createElement('div');
savedRow.className = 'saved-places';
savedRow.setAttribute('role', 'group');
savedRow.setAttribute('aria-label', 'My places');
searchForm.after(savedRow);
const placeActions = document.createElement('div');
placeActions.className = 'place-actions';
placeActions.innerHTML = '<button type="button" class="place-save"></button><button type="button" class="place-first" hidden>Open the site with this</button><span class="place-note" role="status"></span>';
locationName.after(placeActions);
const saveButton = placeActions.querySelector('.place-save');
const firstButton = placeActions.querySelector('.place-first');
const placeNote = placeActions.querySelector('.place-note');

function renderPlaces() {
  const index = savedIndex(selectedPlace);
  saveButton.innerHTML = `<span aria-hidden="true">${index >= 0 ? '★' : '☆'}</span> ${index >= 0 ? 'Saved' : 'Save place'}`;
  saveButton.setAttribute('aria-pressed', String(index >= 0));
  firstButton.hidden = index < 1;
  document.body.classList.toggle('has-places', savedPlaces.length > 0);
  savedRow.hidden = savedPlaces.length === 0;
  savedRow.replaceChildren(...savedPlaces.map((place, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(i === index));
    const name = document.createElement('span');
    name.textContent = place.name;
    button.append(name);
    if (placeTemps.has(placeKey(place))) {
      const temp = document.createElement('strong');
      temp.textContent = `${placeTemps.get(placeKey(place))}°`;
      button.append(temp);
    }
    button.addEventListener('click', () => {
      searchInput.value = place.name;
      suggestions.hidden = true;
      loadWeather({ ...place });
      savedRow.children[i].focus({ preventScroll: true });
    });
    return button;
  }));
}

// Current temperature on the buttons.
async function loadPlaceTemps() {
  const todo = savedPlaces.filter(p => !placeTemps.has(placeKey(p)));
  if (!todo.length) return;
  try {
    const params = new URLSearchParams({ latitude: todo.map(p => p.latitude).join(','), longitude: todo.map(p => p.longitude).join(','), current: 'temperature_2m' });
    const response = await fetch(om(`https://api.open-meteo.com/v1/forecast?${params}`));
    if (!response.ok) return;
    [].concat(await response.json()).forEach((item, i) => {
      if (item.current && Number.isFinite(item.current.temperature_2m)) placeTemps.set(placeKey(todo[i]), safeNumber(item.current.temperature_2m));
    });
    renderPlaces();
  } catch (error) { /* the buttons also work without a temperature */ }
}

saveButton.addEventListener('click', () => {
  const index = savedIndex(selectedPlace);
  if (index >= 0) {
    if (storePlaces(savedPlaces.filter((p, i) => i !== index))) placeNote.textContent = 'Place removed.';
  } else if (savedPlaces.length >= MAX_PLACES) {
    placeNote.textContent = `You can save ${MAX_PLACES} places. Remove one first.`;
  } else {
    const { name, admin1, country } = selectedPlace;
    const place = { name, admin1: admin1 || '', country: country || '', latitude: Number(selectedPlace.latitude.toFixed(4)), longitude: Number(selectedPlace.longitude.toFixed(4)) };
    if (!storePlaces([...savedPlaces, place])) placeNote.textContent = 'Saving does not work in this browser.';
    else placeNote.textContent = savedPlaces.length === 1 ? `The homepage now opens with ${name}.` : '';
    loadPlaceTemps();
  }
  renderPlaces();
});
firstButton.addEventListener('click', () => {
  const index = savedIndex(selectedPlace);
  if (index < 1) return;
  const place = savedPlaces[index];
  if (storePlaces([place, ...savedPlaces.filter((p, i) => i !== index)])) placeNote.textContent = `The homepage now opens with ${place.name}.`;
  renderPlaces();
  saveButton.focus({ preventScroll: true });
});

if (isHomePage && savedPlaces.length && !handledByQuery && selectedPlace.name !== 'My location') {
  selectedPlace = { ...savedPlaces[0] };
  searchInput.value = selectedPlace.name;
  // The text in the HTML is about London, so do not leave it under another name.
  currentSummary.textContent = '';
  [windSpeed, rainChance, document.querySelector('#daylightText')].forEach(el => { if (el) el.textContent = '--'; });
}
loadPlaceTemps();
if (!handledByQuery) loadWeather(selectedPlace);
