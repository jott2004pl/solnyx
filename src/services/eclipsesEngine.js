import * as Astronomy from 'astronomy-engine';
import { toISODate } from '../utils/formatters';

export const AVG_MOON_DISTANCE_KM = 384400;
export const MIN_MOON_DISTANCE_KM = 356400;
export const MAX_MOON_DISTANCE_KM = 406700;
export const KM_PER_AU = 149597870.7;

const MOON_DIAMETER_KM = 3474.8;
const eventsCache = new Map();

export function getMoonDistanceKm(date) {
  const vec = Astronomy.GeoVector(Astronomy.Body.Moon, date, true);
  return vec.Length() * KM_PER_AU;
}

export function getMoonMetrics(date) {
  const distanceKm = getMoonDistanceKm(date);
  const diffFromAvgKm = distanceKm - AVG_MOON_DISTANCE_KM;
  const diameterRatio = AVG_MOON_DISTANCE_KM / distanceKm;
  const diameterDiffPct = (diameterRatio - 1) * 100;
  const areaDiffPct = (Math.pow(diameterRatio, 2) - 1) * 100;
  const angularArcmin = 2 * Math.atan(MOON_DIAMETER_KM / (2 * distanceKm)) * (180 / Math.PI) * 60;
  return {
    distanceKm,
    diffFromAvgKm,
    diameterRatio,
    diameterDiffPct,
    areaDiffPct,
    angularArcmin,
  };
}

export function getMoonHorizon(date, observer) {
  const eq = Astronomy.Equator(Astronomy.Body.Moon, date, observer, true, true);
  const hor = Astronomy.Horizon(date, observer, eq.ra, eq.dec, 'normal');
  return { altitude: hor.altitude, azimuth: hor.azimuth };
}

export function formatKm(km, locale = 'en-US') {
  if (km == null || Number.isNaN(km)) return '—';
  return `${Math.round(km).toLocaleString(locale)} km`;
}

export function formatSignedKm(km, locale = 'en-US') {
  if (km == null || Number.isNaN(km)) return '—';
  const rounded = Math.round(km);
  if (rounded === 0) return '0 km';
  const sign = rounded > 0 ? '+' : '−';
  return `${sign}${Math.abs(rounded).toLocaleString(locale)} km`;
}

export function formatCountdownLocalized(targetDate, t, nowDate = new Date()) {
  const diffMs = targetDate.getTime() - nowDate.getTime();
  const totalDays = Math.round(diffMs / 86400000);
  if (totalDays <= 0) return t('eclipses.countdownToday');
  if (totalDays === 1) return t('eclipses.countdownTomorrow');
  if (totalDays < 30) return t('eclipses.countdownDays', { n: totalDays });
  const years = Math.floor(totalDays / 365);
  const months = Math.floor((totalDays % 365) / 30);
  if (years > 0) {
    return months > 0
      ? t('eclipses.countdownYearsMonths', { y: years, m: months })
      : t('eclipses.countdownYears', { y: years });
  }
  return t('eclipses.countdownMonths', { n: months });
}

export function getIsoDateInZone(date, timeZone) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: timeZone || undefined,
    }).format(date);
  } catch {
    return toISODate(date);
  }
}

export function getYearMonthInZone(date, timeZone) {
  return getIsoDateInZone(date, timeZone).slice(0, 7);
}

function calendarDayDiff(isoA, isoB) {
  const [y1, m1, d1] = isoA.split('-').map(Number);
  const [y2, m2, d2] = isoB.split('-').map(Number);
  return Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86400000);
}

export function classifyRegionKey(lat, lng) {
  if (lat >= 66) return 'arctic';
  if (lat <= -60) return 'antarctica';
  if (lat >= 35 && lat <= 71 && lng >= -12 && lng <= 45) return 'europe';
  if (lat >= 15 && lat < 35 && lng >= -17 && lng <= 52) return 'northAfricaME';
  if (lat >= -36 && lat < 15 && lng >= -18 && lng <= 52) return 'africa';
  if (lat >= 8 && lat <= 72 && lng > 45 && lng <= 150) return 'asia';
  if (lat >= -50 && lat < 8 && lng >= 110 && lng <= 180) return 'oceania';
  if (lat >= 15 && lat <= 72 && lng >= -170 && lng <= -50) return 'northAmerica';
  if (lat >= -56 && lat < 15 && lng >= -95 && lng <= -34) return 'southAmerica';
  if (lng >= -68 && lng < -10 && lat > -60 && lat < 66) return 'atlantic';
  if (lng >= 52 && lng < 110 && lat < 15 && lat > -60) return 'indianOcean';
  return 'pacific';
}

function buildLunarEclipseEvent(ecl, observer) {
  const kind = String(ecl.kind || '').toLowerCase(); // 'total' | 'partial' | 'penumbral'
  const peakDate = ecl.peak.date;
  const sdPenum = ecl.sd_penum || 0;
  const sdPartial = ecl.sd_partial || 0;
  const sdTotal = ecl.sd_total || 0;

  const shiftMin = (m) => new Date(peakDate.getTime() + m * 60000);
  const penumbralBegin = sdPenum > 0 ? shiftMin(-sdPenum) : null;
  const penumbralEnd = sdPenum > 0 ? shiftMin(sdPenum) : null;
  const partialBegin = sdPartial > 0 ? shiftMin(-sdPartial) : null;
  const partialEnd = sdPartial > 0 ? shiftMin(sdPartial) : null;
  const totalBegin = sdTotal > 0 ? shiftMin(-sdTotal) : null;
  const totalEnd = sdTotal > 0 ? shiftMin(sdTotal) : null;

  const peakAlt = getMoonHorizon(peakDate, observer).altitude;
  const partialBeginAlt = partialBegin ? getMoonHorizon(partialBegin, observer).altitude : -90;
  const partialEndAlt = partialEnd ? getMoonHorizon(partialEnd, observer).altitude : -90;
  const penBeginAlt = penumbralBegin ? getMoonHorizon(penumbralBegin, observer).altitude : -90;
  const penEndAlt = penumbralEnd ? getMoonHorizon(penumbralEnd, observer).altitude : -90;

  const visibleLocally =
    peakAlt > 0 ||
    (sdPartial > 0 ? partialBeginAlt > 0 || partialEndAlt > 0 : penBeginAlt > 0 || penEndAlt > 0);

  const visibilityCode = peakAlt > 0 ? 'peak' : visibleLocally ? 'partial' : 'hidden';

  const obscurationPct = Math.max(0, Math.min(100, Math.round((ecl.obscuration ?? 0) * 100)));
  const penumbralCoverPct = Math.min(95, Math.max(35, Math.round((sdPenum / 150) * 100)));

  const type = kind === 'total' ? 'blood' : kind === 'partial' ? 'lunar-partial' : 'lunar-penumbral';
  const titleKey =
    kind === 'total'
      ? 'eclipses.titleBlood'
      : kind === 'partial'
        ? 'eclipses.titleLunarPartial'
        : 'eclipses.titleLunarPenumbral';
  const subtitleKey =
    kind === 'total'
      ? 'eclipses.subBlood'
      : kind === 'partial'
        ? 'eclipses.subLunarPartial'
        : 'eclipses.subLunarPenumbral';

  return {
    category: 'eclipse',
    kind,
    type,
    titleKey,
    subtitleKey,
    date: peakDate,
    peakDate,
    peakAltitude: peakAlt,
    penumbralBegin,
    penumbralEnd,
    partialBegin,
    partialEnd,
    totalBegin,
    totalEnd,
    obscurationPct,
    penumbralCoverPct,
    visibleLocally,
    visibilityCode,
    moonMetrics: getMoonMetrics(peakDate),
    extraTagKeys: [],
  };
}

function buildLocalSolarEntry(localSolar) {
  const kind = String(localSolar.kind || '').toLowerCase(); // 'total' | 'annular' | 'partial'
  const peakDate = localSolar.peak?.time?.date;
  if (!peakDate) return null;

  const rawObs = typeof localSolar.obscuration === 'number' ? localSolar.obscuration * 100 : null;
  const obscurationPct =
    rawObs != null
      ? Math.max(0, Math.min(100, Math.round(rawObs)))
      : kind === 'total'
        ? 100
        : kind === 'annular'
          ? 92
          : 0;

  return {
    category: 'solar',
    kind,
    type: `solar-${kind}`,
    titleKey:
      kind === 'total'
        ? 'eclipses.solarTitleTotal'
        : kind === 'annular'
          ? 'eclipses.solarTitleAnnular'
          : 'eclipses.solarTitlePartial',
    date: peakDate,
    peakDate,
    peakAltitude: localSolar.peak?.altitude ?? null,
    partialBegin: localSolar.partial_begin?.time?.date || null,
    totalBegin: localSolar.total_begin?.time?.date || null,
    totalEnd: localSolar.total_end?.time?.date || null,
    partialEnd: localSolar.partial_end?.time?.date || null,
    obscurationPct,
    visibleLocally: true,
    moonMetrics: getMoonMetrics(peakDate),
  };
}

export function computeAstronomyEvents(lat, lng, fromDate = new Date(), timeZone) {
  const cacheKey = `${Number(lat).toFixed(2)},${Number(lng).toFixed(2)},${toISODate(fromDate)},${timeZone || 'local'}`;
  if (eventsCache.has(cacheKey)) return eventsCache.get(cacheKey);

  const observer = new Astronomy.Observer(lat, lng, 0);
  const startOfFromDate = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const searchStart = new Date(startOfFromDate.getTime() - 2 * 86400000);

  const allLunarEvents = [];
  const eclipsesOnly = [];

  // 1. Collect up to 16 upcoming lunar eclipses (~6 years)
  let lunarCursor = Astronomy.SearchLunarEclipse(searchStart);
  for (let i = 0; i < 16 && lunarCursor; i += 1) {
    const entry = buildLunarEclipseEvent(lunarCursor, observer);
    allLunarEvents.push(entry);
    eclipsesOnly.push(entry);
    lunarCursor = Astronomy.NextLunarEclipse(lunarCursor.peak);
  }

  // 2. Scan full moons for Superksiężyc, Mikroksiężyc, Niebieski Księżyc
  let fullCursor = new Date(startOfFromDate.getTime() - 35 * 86400000);
  let prevFullYm = null;
  for (let i = 0; i < 36; i += 1) {
    const fm = Astronomy.SearchMoonPhase(180, fullCursor, 40);
    if (!fm) break;
    const d = fm.date;
    const ym = getYearMonthInZone(d, timeZone);
    const isBlue = prevFullYm === ym;
    prevFullYm = ym;
    fullCursor = new Date(d.getTime() + 25 * 86400000);

    if (d < searchStart) continue;

    const metrics = getMoonMetrics(d);
    const isSuper = metrics.distanceKm <= 362000;
    const isMicro = metrics.distanceKm >= 404000;
    if (!isSuper && !isMicro && !isBlue) continue;

    // Merge with an eclipse if within ±18 hours
    const matchingEclipse = eclipsesOnly.find(
      (ec) => Math.abs(ec.date.getTime() - d.getTime()) < 18 * 3600000,
    );
    if (matchingEclipse) {
      if (isSuper && !matchingEclipse.extraTagKeys.includes('supermoon')) {
        matchingEclipse.extraTagKeys.push('supermoon');
      }
      if (isMicro && !matchingEclipse.extraTagKeys.includes('micromoon')) {
        matchingEclipse.extraTagKeys.push('micromoon');
      }
      if (isBlue && !matchingEclipse.extraTagKeys.includes('bluemoon')) {
        matchingEclipse.extraTagKeys.push('bluemoon');
      }
      continue;
    }

    const extraTagKeys = [];
    let type = 'supermoon';
    let titleKey = 'eclipses.titleSuper';
    let subtitleKey = 'eclipses.subSuper';

    if (isBlue && isSuper) {
      type = 'bluemoon';
      titleKey = 'eclipses.titleSuperBlue';
      subtitleKey = 'eclipses.subSuperBlue';
      extraTagKeys.push('supermoon');
    } else if (isBlue && isMicro) {
      type = 'bluemoon';
      titleKey = 'eclipses.titleMicroBlue';
      subtitleKey = 'eclipses.subMicroBlue';
      extraTagKeys.push('micromoon');
    } else if (isBlue) {
      type = 'bluemoon';
      titleKey = 'eclipses.titleBlue';
      subtitleKey = 'eclipses.subBlue';
    } else if (isSuper) {
      type = 'supermoon';
      titleKey = 'eclipses.titleSuper';
      subtitleKey = 'eclipses.subSuper';
    } else if (isMicro) {
      type = 'micromoon';
      titleKey = 'eclipses.titleMicro';
      subtitleKey = 'eclipses.subMicro';
    }

    allLunarEvents.push({
      category: 'phase',
      type,
      titleKey,
      subtitleKey,
      date: d,
      peakDate: d,
      visibleLocally: true,
      visibilityCode: 'worldwide',
      moonMetrics: metrics,
      extraTagKeys,
    });
  }

  // 3. Scan new moons for Czarny Księżyc (2nd new moon in a calendar month)
  let newCursor = new Date(startOfFromDate.getTime() - 35 * 86400000);
  let prevNewYm = null;
  for (let i = 0; i < 36; i += 1) {
    const nm = Astronomy.SearchMoonPhase(0, newCursor, 40);
    if (!nm) break;
    const d = nm.date;
    const ym = getYearMonthInZone(d, timeZone);
    const isBlack = prevNewYm === ym;
    prevNewYm = ym;
    newCursor = new Date(d.getTime() + 25 * 86400000);

    if (d < searchStart || !isBlack) continue;

    allLunarEvents.push({
      category: 'phase',
      type: 'blackmoon',
      titleKey: 'eclipses.titleBlack',
      subtitleKey: 'eclipses.subBlack',
      date: d,
      peakDate: d,
      visibleLocally: true,
      visibilityCode: 'darksky',
      moonMetrics: getMoonMetrics(d),
      extraTagKeys: [],
    });
  }

  allLunarEvents.sort((a, b) => a.date.getTime() - b.date.getTime());

  const fromNowLunar = allLunarEvents.filter((e) => e.date >= startOfFromDate);
  const upcomingLocalLunarEvents = fromNowLunar.filter((e) => e.visibleLocally).slice(0, 5);
  const upcomingGlobalLunarEvents = fromNowLunar.slice(0, 5);

  // 4. Nearest local solar eclipse
  let nextLocalSolar = null;
  try {
    const ls = Astronomy.SearchLocalSolarEclipse(startOfFromDate, observer);
    if (ls) nextLocalSolar = buildLocalSolarEntry(ls);
  } catch {
    nextLocalSolar = null;
  }

  // 5. Next 5 global solar eclipses with local visibility check
  const globalSolarEclipses = [];
  let solarCursor = Astronomy.SearchGlobalSolarEclipse(startOfFromDate);
  for (let i = 0; i < 5 && solarCursor; i += 1) {
    const peakDate = solarCursor.peak.date;
    let visibleLocally = false;
    let localKind = null;
    let localObscurationPct = null;
    try {
      const checkStart = new Date(peakDate.getTime() - 24 * 3600000);
      const localCheck = Astronomy.SearchLocalSolarEclipse(checkStart, observer);
      if (
        localCheck?.peak?.time?.date &&
        Math.abs(localCheck.peak.time.date.getTime() - peakDate.getTime()) < 12 * 3600000
      ) {
        visibleLocally = true;
        const built = buildLocalSolarEntry(localCheck);
        localKind = built?.kind || null;
        localObscurationPct = built?.obscurationPct ?? null;
      }
    } catch {
      visibleLocally = false;
    }

    const latG = typeof solarCursor.latitude === 'number' ? solarCursor.latitude : 0;
    const lngG = typeof solarCursor.longitude === 'number' ? solarCursor.longitude : 0;
    const kindG = String(solarCursor.kind || '').toLowerCase();
    const rawObs =
      typeof solarCursor.obscuration === 'number' ? Math.round(solarCursor.obscuration * 100) : null;

    globalSolarEclipses.push({
      kind: kindG,
      peakDate,
      latitude: latG,
      longitude: lngG,
      regionKey: classifyRegionKey(latG, lngG),
      distanceKmFromCenter: solarCursor.distance ?? null,
      obscurationPct: rawObs,
      visualObscurationPct:
        rawObs != null && rawObs > 0
          ? rawObs
          : kindG === 'total'
            ? 100
            : kindG === 'annular'
              ? 88
              : 55,
      visibleLocally,
      localKind,
      localObscurationPct,
    });
    solarCursor = Astronomy.NextGlobalSolarEclipse(solarCursor.peak);
  }

  const result = {
    allLunarEvents,
    upcomingLocalLunarEvents,
    upcomingGlobalLunarEvents,
    nextLocalSolar,
    globalSolarEclipses,
  };

  eventsCache.set(cacheKey, result);
  return result;
}

/**
 * Finds special locally visible phenomena falling on or near selectedDateIso (YYYY-MM-DD).
 * - activeEvents: dayDiff in [-1, 1] (selected day or adjacent night)
 * - upcomingSoonEvents: dayDiff in [2, 7]
 */
export function getEventsNearSelectedDate(lat, lng, selectedDateIso, timeZone) {
  const [y, m, d] = selectedDateIso.split('-').map(Number);
  const queryStart = new Date(y, m - 1, d - 2);
  const data = computeAstronomyEvents(lat, lng, queryStart, timeZone);

  const candidates = [
    ...data.allLunarEvents.filter((e) => e.visibleLocally),
    ...(data.nextLocalSolar ? [data.nextLocalSolar] : []),
  ];

  const activeEvents = [];
  const upcomingSoonEvents = [];
  const seen = new Set();

  for (const ev of candidates) {
    const evIso = getIsoDateInZone(ev.date, timeZone);
    const key = `${ev.type}_${evIso}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const dayDiff = calendarDayDiff(evIso, selectedDateIso);
    if (dayDiff >= -1 && dayDiff <= 1) {
      activeEvents.push({ ...ev, dayDiff, eventIso: evIso });
    } else if (dayDiff >= 2 && dayDiff <= 7) {
      upcomingSoonEvents.push({ ...ev, dayDiff, eventIso: evIso });
    }
  }

  activeEvents.sort((a, b) => a.date.getTime() - b.date.getTime());
  upcomingSoonEvents.sort((a, b) => a.date.getTime() - b.date.getTime());

  return { activeEvents, upcomingSoonEvents };
}
