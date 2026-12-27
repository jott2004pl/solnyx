// External free API service (no API keys required):
// - Sun & twilight: https://api.sunrise-sunset.org/json
// - Moon rise/set/phase/illumination: https://aa.usno.navy.mil/api/rstt/oneday
// - Weather, cloud cover, visibility & timezone: https://api.open-meteo.com/v1/forecast
// - Reverse geocoding: https://api.bigdatacloud.net/data/reverse-geocode-client
// - City search: https://geocoding-api.open-meteo.com/v1/search

import * as SunCalc from 'suncalc';
import { addDays } from '../utils/formatters';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toIsoSafe(d) {
  return d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
}

function computeSunFallback(lat, lng, isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const t = SunCalc.getTimes(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)), lat, lng);
  const sunrise = toIsoSafe(t.sunrise);
  const sunset = toIsoSafe(t.sunset);
  const dayLength =
    sunrise && sunset ? Math.round((t.sunset.getTime() - t.sunrise.getTime()) / 1000) : null;
  return {
    date: isoDate,
    sunrise,
    sunset,
    solarNoon: toIsoSafe(t.solarNoon),
    dayLength: dayLength != null && dayLength >= 0 ? dayLength : null,
    civilBegin: toIsoSafe(t.dawn),
    civilEnd: toIsoSafe(t.dusk),
    nauticalBegin: toIsoSafe(t.nauticalDawn),
    nauticalEnd: toIsoSafe(t.nauticalDusk),
    astroBegin: toIsoSafe(t.nightEnd),
    astroEnd: toIsoSafe(t.night),
  };
}

const CACHE_PREFIX = 'dzien_api_v1_';
const memoryCache = new Map();

function readCache(key, maxAgeMs = 1000 * 60 * 60 * 12) {
  if (memoryCache.has(key)) {
    const entry = memoryCache.get(key);
    if (Date.now() - entry.ts < maxAgeMs) return entry.data;
  }
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (Date.now() - entry.ts < maxAgeMs) {
      memoryCache.set(key, entry);
      return entry.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCache(key, data) {
  const entry = { ts: Date.now(), data };
  memoryCache.set(key, entry);
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
}

async function fetchJson(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

function roundCoord(v) {
  return Number(v).toFixed(3);
}

/**
 * Fetches exact UTC sun & twilight data from sunrise-sunset.org
 */
export async function fetchSunData(lat, lng, isoDate) {
  const key = `sun_${roundCoord(lat)}_${roundCoord(lng)}_${isoDate}`;
  const cached = readCache(key, 1000 * 60 * 60 * 24 * 30);
  if (cached) return cached;

  const url = `https://api.sunrise-sunset.org/json?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&date=${isoDate}&formatted=0`;
  let json = null;
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      json = await fetchJson(url);
      if (json.status !== 'OK' || !json.results) {
        throw new Error('Nie udało się pobrać danych słonecznych');
      }
      lastErr = null;
      break;
    } catch (err) {
      lastErr = err;
      if (attempt < 2) {
        await sleep(350);
      }
    }
  }
  if (lastErr || !json?.results) {
    throw lastErr || new Error('Nie udało się pobrać danych słonecznych');
  }
  const r = json.results;
  const result = {
    date: isoDate,
    sunrise: r.sunrise,
    sunset: r.sunset,
    solarNoon: r.solar_noon,
    dayLength: typeof r.day_length === 'number' ? r.day_length : null,
    civilBegin: r.civil_twilight_begin,
    civilEnd: r.civil_twilight_end,
    nauticalBegin: r.nautical_twilight_begin,
    nauticalEnd: r.nautical_twilight_end,
    astroBegin: r.astronomical_twilight_begin,
    astroEnd: r.astronomical_twilight_end,
  };
  writeCache(key, result);
  return result;
}

/**
 * Fetches moonrise, moonset, upper transit, current phase & illumination from USNO API
 */
export async function fetchMoonData(lat, lng, isoDate, utcOffsetHours = 1) {
  const tz = Math.round(utcOffsetHours * 2) / 2;
  const key = `moon_${roundCoord(lat)}_${roundCoord(lng)}_${isoDate}_${tz}`;
  const cached = readCache(key, 1000 * 60 * 60 * 24 * 7);
  if (cached) return cached;

  const url = `https://aa.usno.navy.mil/api/rstt/oneday?date=${isoDate}&coords=${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}&tz=${tz}`;
  const json = await fetchJson(url);
  const d = json?.properties?.data;
  if (!d) throw new Error('Nie udało się pobrać danych księżycowych');

  const findPhen = (name) => d.moondata?.find((m) => m.phen?.toLowerCase() === name.toLowerCase())?.time || null;

  const result = {
    date: isoDate,
    moonrise: findPhen('Rise'),
    moonset: findPhen('Set'),
    upperTransit: findPhen('Upper Transit'),
    currentPhase: d.curphase || d.closestphase?.phase || null,
    illumination: d.fracillum || null,
    closestPhase: d.closestphase
      ? {
          phase: d.closestphase.phase,
          date: `${d.closestphase.year}-${String(d.closestphase.month).padStart(2, '0')}-${String(d.closestphase.day).padStart(2, '0')}`,
          time: d.closestphase.time,
        }
      : null,
    tz: d.tz,
  };
  writeCache(key, result);
  return result;
}

/**
 * Fetches current weather, cloud cover, visibility, and timezone from Open-Meteo
 */
export async function fetchWeatherAndTimezone(lat, lng) {
  const key = `wx_${roundCoord(lat)}_${roundCoord(lng)}`;
  const cached = readCache(key, 1000 * 60 * 15);
  if (cached) return cached;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${Number(lat).toFixed(4)}&longitude=${Number(lng).toFixed(4)}` +
    `&current=temperature_2m,apparent_temperature,cloud_cover,visibility,weather_code,wind_speed_10m` +
    `&timezone=auto&forecast_days=1`;
  const json = await fetchJson(url);
  const c = json.current || {};
  const result = {
    timezone: json.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    utcOffsetSeconds: typeof json.utc_offset_seconds === 'number' ? json.utc_offset_seconds : -new Date().getTimezoneOffset() * 60,
    elevation: json.elevation ?? null,
    temperature: c.temperature_2m ?? null,
    apparentTemperature: c.apparent_temperature ?? null,
    cloudCover: c.cloud_cover ?? null,
    visibility: c.visibility ?? null,
    weatherCode: c.weather_code ?? null,
    windSpeed: c.wind_speed_10m ?? null,
    updatedAt: c.time || new Date().toISOString(),
  };
  writeCache(key, result);
  return result;
}

/**
 * Finds the shortest and longest day of the given year for the location
 * by querying sunrise-sunset.org around June 21 and December 21.
 */
export async function fetchSolsticeExtremes(lat, lng, year) {
  const key = `solstice_${roundCoord(lat)}_${roundCoord(lng)}_${year}`;
  const cached = readCache(key, 1000 * 60 * 60 * 24 * 90);
  if (cached) return cached;

  const juneDates = [`${year}-06-20`, `${year}-06-21`, `${year}-06-22`];
  const decDates = [`${year}-12-20`, `${year}-12-21`, `${year}-12-22`];

  const juneResults = await Promise.all(
    juneDates.map((d) => fetchSunData(lat, lng, d).catch(() => computeSunFallback(lat, lng, d))),
  );
  await sleep(120);
  const decResults = await Promise.all(
    decDates.map((d) => fetchSunData(lat, lng, d).catch(() => computeSunFallback(lat, lng, d))),
  );

  const all = [...juneResults, ...decResults].filter((r) => typeof r.dayLength === 'number');
  if (all.length === 0) {
    throw new Error('Brak danych przesileń');
  }

  let shortest = all[0];
  let longest = all[0];
  for (const item of all) {
    if (item.dayLength < shortest.dayLength) shortest = item;
    if (item.dayLength > longest.dayLength) longest = item;
  }

  const result = {
    year,
    shortest: { date: shortest.date, dayLength: shortest.dayLength },
    longest: { date: longest.date, dayLength: longest.dayLength },
  };
  writeCache(key, result);
  return result;
}

/**
 * Fetches day lengths for a range of dates [-rangeDays .. +rangeDays] around isoDate.
 */
export async function fetchSurroundingDays(lat, lng, isoDate, rangeDays = 7) {
  const dates = [];
  for (let i = -rangeDays; i <= rangeDays; i += 1) {
    dates.push(addDays(isoDate, i));
  }
  const BATCH_SIZE = 3;
  const results = [];
  for (let i = 0; i < dates.length; i += BATCH_SIZE) {
    const batch = dates.slice(i, i + BATCH_SIZE);
    const hasUncached = batch.some(
      (d) => !readCache(`sun_${roundCoord(lat)}_${roundCoord(lng)}_${d}`, 1000 * 60 * 60 * 24 * 30),
    );
    const batchResults = await Promise.all(
      batch.map(async (d) => {
        try {
          const sun = await fetchSunData(lat, lng, d);
          return { date: d, dayLength: sun.dayLength, sunrise: sun.sunrise, sunset: sun.sunset };
        } catch {
          const fb = computeSunFallback(lat, lng, d);
          return { date: d, dayLength: fb.dayLength, sunrise: fb.sunrise, sunset: fb.sunset };
        }
      }),
    );
    results.push(...batchResults);
    if (hasUncached && i + BATCH_SIZE < dates.length) {
      await sleep(120);
    }
  }
  return results;
}

/**
 * Reverse geocoding in the requested language (no key required, CORS friendly).
 */
export async function reverseGeocode(lat, lng, lang = 'en') {
  const safeLang = encodeURIComponent(lang || 'en');
  const key = `rev_${Number(lat).toFixed(2)}_${Number(lng).toFixed(2)}_${safeLang}`;
  const cached = readCache(key, 1000 * 60 * 60 * 24 * 7);
  if (cached) return cached;

  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${Number(lat).toFixed(4)}&longitude=${Number(lng).toFixed(4)}&localityLanguage=${safeLang}`;
    const json = await fetchJson(url, 7000);
    const name =
      json.city ||
      json.locality ||
      json.principalSubdivision ||
      json.countryName ||
      '—';
    const region = [json.principalSubdivision, json.countryName]
      .filter((p) => p && p !== name)
      .join(', ');
    const result = { name, region: region || '' };
    writeCache(key, result);
    return result;
  } catch {
    return { name: `${Number(lat).toFixed(2)}°, ${Number(lng).toFixed(2)}°`, region: '' };
  }
}

/**
 * Reverse geocode coordinates to a localized country name or ocean/sea name
 * for global solar eclipse cards. Cached for 30 days. Never throws.
 */
export async function reverseGeocodePlaceOrOcean(lat, lng, lang = 'en') {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const safeLang = encodeURIComponent(lang || 'en');
  const key = `geo_ecl_${Number(lat).toFixed(2)}_${Number(lng).toFixed(2)}_${safeLang}`;
  const cached = readCache(key, 1000 * 60 * 60 * 24 * 30);
  if (cached) return cached;

  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${Number(lat).toFixed(4)}&longitude=${Number(lng).toFixed(4)}&localityLanguage=${safeLang}`;
    const json = await fetchJson(url, 7000);
    if (json?.countryName && String(json.countryName).trim()) {
      const result = { label: String(json.countryName).trim(), isOcean: false };
      writeCache(key, result);
      return result;
    }

    const info = Array.isArray(json?.localityInfo?.informative) ? json.localityInfo.informative : [];
    const waterMatch = info.find((item) => {
      const desc = String(item?.description || '').toLowerCase();
      const name = String(item?.name || '').trim();
      return name && (desc.includes('ocean') || desc.includes('sea') || desc.includes('gulf') || desc.includes('bay') || /ocean|morze|sea|zalew|zatoka|meer|ozean|moře|more|óceán|tenger|океан|море/i.test(name));
    });
    const fallbackInfo = info.find((item) => {
      const name = String(item?.name || '').trim();
      return (
        name &&
        item?.order <= 3 &&
        !/^\d[\d\s-]*$/.test(name) &&
        !/^(earth|ziemia|erde|země|zem|земля|föld|zemlja|world)$/i.test(name)
      );
    });
    const chosen = waterMatch?.name || fallbackInfo?.name || '';
    if (chosen) {
      const result = { label: String(chosen).trim(), isOcean: true };
      writeCache(key, result);
      return result;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves up to 4 evenly spaced points along an eclipse centerline to unique country names.
 * Cached for 30 days. Never throws.
 */
export async function fetchCountriesAlongPath(points, lang = 'en', cacheId = '') {
  if (!Array.isArray(points) || points.length === 0) return [];
  const safeLang = encodeURIComponent(lang || 'en');
  const key = cacheId ? `geo_path_${cacheId}_${safeLang}` : null;
  if (key) {
    const cached = readCache(key, 1000 * 60 * 60 * 24 * 30);
    if (Array.isArray(cached)) return cached;
  }

  const samples = points.slice(0, 4);
  const countries = [];
  for (let i = 0; i < samples.length; i += 1) {
    const pt = samples[i];
    const res = await reverseGeocodePlaceOrOcean(pt.lat, pt.lng, lang);
    if (res && !res.isOcean && res.label && !countries.includes(res.label)) {
      countries.push(res.label);
    }
    if (i < samples.length - 1) {
      await sleep(90);
    }
  }
  if (key) writeCache(key, countries);
  return countries;
}

/**
 * Search locations by name using Open-Meteo Geocoding API in the requested language.
 */
export async function searchLocations(query, lang = 'en') {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const safeLang = encodeURIComponent(lang || 'en');
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=${safeLang}&format=json`;
  const json = await fetchJson(url, 7000);
  if (!json.results) return [];
  return json.results.map((r) => ({
    id: `${r.latitude.toFixed(4)},${r.longitude.toFixed(4)}`,
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lng: r.longitude,
  }));
}

/**
 * Computes golden hour & blue hour windows anchored directly to sunrise-sunset.org API timestamps.
 */
export function deriveLightWindows(sun) {
  if (!sun?.sunrise || !sun?.sunset) return null;
  const sr = new Date(sun.sunrise).getTime();
  const ss = new Date(sun.sunset).getTime();
  const cb = sun.civilBegin ? new Date(sun.civilBegin).getTime() : sr - 30 * 60000;
  const ce = sun.civilEnd ? new Date(sun.civilEnd).getTime() : ss + 30 * 60000;
  const goldenSpanMs = Math.max(25, Math.min(60, Math.round((sr - cb) * 1.15 / 60000))) * 60000;

  return {
    morningBlueBegin: new Date(cb).toISOString(),
    morningBlueEnd: new Date(sr).toISOString(),
    morningGoldenBegin: new Date(sr).toISOString(),
    morningGoldenEnd: new Date(sr + goldenSpanMs).toISOString(),
    eveningGoldenBegin: new Date(ss - goldenSpanMs).toISOString(),
    eveningGoldenEnd: new Date(ss).toISOString(),
    eveningBlueBegin: new Date(ss).toISOString(),
    eveningBlueEnd: new Date(ce).toISOString(),
  };
}
