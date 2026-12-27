import * as Astronomy from 'astronomy-engine';
import { toISODate } from '../utils/formatters';

export const AVG_MOON_DISTANCE_KM = 384400;
export const MIN_MOON_DISTANCE_KM = 356400;
export const MAX_MOON_DISTANCE_KM = 406700;
export const KM_PER_AU = 149597870.7;

const MOON_DIAMETER_KM = 3474.8;
const EARTH_RADIUS_KM = 6371;
const SUN_RADIUS_KM = 695700;
const MOON_RADIUS_KM = 1737.4;
const DEG2RAD = Math.PI / 180;
const eventsCache = new Map();
const solarMapCache = new Map();

function wrapLngDeg(deg) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/**
 * Computes the solar eclipse visibility footprint (180x90 max obscuration grid),
 * central total/annular path segments (split cleanly at the antimeridian),
 * global start/peak/end timestamps, peak coordinates, and a smart 2:1 zoom bounding box.
 */
export function computeSolarEclipseMapData(peakDate, kind = 'partial', knownLat = null, knownLng = null) {
  const key = peakDate instanceof Date ? peakDate.toISOString() : String(peakDate);
  if (solarMapCache.has(key)) return solarMapCache.get(key);

  const peakMs = peakDate instanceof Date ? peakDate.getTime() : new Date(peakDate).getTime();
  const isCentral = kind === 'total' || kind === 'annular';

  // 1. Central path (every 3 minutes)
  const rawPath = [];
  let centralBegin = null;
  let centralEnd = null;

  if (isCentral) {
    for (let m = -210; m <= 210; m += 3) {
      const dt = new Date(peakMs + m * 60000);
      const rot = Astronomy.Rotation_EQJ_EQD(dt);
      const sv = Astronomy.RotateVector(rot, Astronomy.GeoVector(Astronomy.Body.Sun, dt, false));
      const mv = Astronomy.RotateVector(rot, Astronomy.GeoVector(Astronomy.Body.Moon, dt, false));
      const sx = sv.x * KM_PER_AU;
      const sy = sv.y * KM_PER_AU;
      const sz = sv.z * KM_PER_AU;
      const mx = mv.x * KM_PER_AU;
      const my = mv.y * KM_PER_AU;
      const mz = mv.z * KM_PER_AU;
      const dx = mx - sx;
      const dy = my - sy;
      const dz = mz - sz;
      const dl = Math.hypot(dx, dy, dz);
      const ux = dx / dl;
      const uy = dy / dl;
      const uz = dz / dl;
      const b = 2 * (mx * ux + my * uy + mz * uz);
      const c = mx * mx + my * my + mz * mz - EARTH_RADIUS_KM * EARTH_RADIUS_KM;
      const disc = b * b - 4 * c;
      if (disc >= 0) {
        const s = (-b - Math.sqrt(disc)) / 2;
        const px = mx + s * ux;
        const py = my + s * uy;
        const pz = mz + s * uz;
        const gast = Astronomy.SiderealTime(dt);
        const lat = Math.asin(Math.max(-1, Math.min(1, pz / EARTH_RADIUS_KM))) / DEG2RAD;
        const lng = wrapLngDeg(Math.atan2(py, px) / DEG2RAD - gast * 15);
        if (!centralBegin) centralBegin = dt;
        centralEnd = dt;
        rawPath.push({ lat, lng });
      }
    }
  }

  // Split central path at antimeridian jumps > 180°
  const centralPathSegments = [];
  let currentSeg = [];
  for (let i = 0; i < rawPath.length; i += 1) {
    const pt = rawPath[i];
    if (currentSeg.length > 0 && Math.abs(pt.lng - currentSeg[currentSeg.length - 1].lng) > 180) {
      if (currentSeg.length >= 2) centralPathSegments.push(currentSeg);
      currentSeg = [];
    }
    currentSeg.push(pt);
  }
  if (currentSeg.length >= 2) centralPathSegments.push(currentSeg);

  // Pick up to 4 evenly spaced path samples for country lookup
  const pathSamples = [];
  if (rawPath.length > 0) {
    const count = Math.min(4, rawPath.length);
    for (let i = 0; i < count; i += 1) {
      const idx =
        count === 1
          ? Math.floor(rawPath.length / 2)
          : Math.round(((i + 0.5) / count) * (rawPath.length - 1));
      pathSamples.push(rawPath[idx]);
    }
  }

  // 2. Global partial visibility grid (180x90, 2° resolution, every 6 min)
  const gridW = 180;
  const gridH = 90;
  const maxObs = new Float32Array(gridW * gridH);
  const sinLat = new Float32Array(gridH);
  const cosLat = new Float32Array(gridH);
  for (let y = 0; y < gridH; y += 1) {
    const latRad = (89 - y * 2) * DEG2RAD;
    sinLat[y] = Math.sin(latRad);
    cosLat[y] = Math.cos(latRad);
  }

  const cosTh = new Float32Array(gridW);
  const sinTh = new Float32Array(gridW);
  let globalBegin = null;
  let globalEnd = null;
  let bestObs = 0;
  let bestLat = 0;
  let bestLng = 0;

  for (let m = -210; m <= 210; m += 6) {
    const dt = new Date(peakMs + m * 60000);
    const rot = Astronomy.Rotation_EQJ_EQD(dt);
    const sv = Astronomy.RotateVector(rot, Astronomy.GeoVector(Astronomy.Body.Sun, dt, false));
    const mv = Astronomy.RotateVector(rot, Astronomy.GeoVector(Astronomy.Body.Moon, dt, false));
    const sx = sv.x * KM_PER_AU;
    const sy = sv.y * KM_PER_AU;
    const sz = sv.z * KM_PER_AU;
    const mx = mv.x * KM_PER_AU;
    const my = mv.y * KM_PER_AU;
    const mz = mv.z * KM_PER_AU;
    const gastRad = Astronomy.SiderealTime(dt) * 15 * DEG2RAD;

    for (let x = 0; x < gridW; x += 1) {
      const th = (x * 2 + 1 - 180) * DEG2RAD + gastRad;
      cosTh[x] = Math.cos(th);
      sinTh[x] = Math.sin(th);
    }

    for (let y = 0; y < gridH; y += 1) {
      const ez = EARTH_RADIUS_KM * sinLat[y];
      const cLat = EARTH_RADIUS_KM * cosLat[y];
      const row = y * gridW;
      for (let x = 0; x < gridW; x += 1) {
        const ex = cLat * cosTh[x];
        const ey = cLat * sinTh[x];
        const vsx = sx - ex;
        const vsy = sy - ey;
        const vsz = sz - ez;
        if (vsx * ex + vsy * ey + vsz * ez <= 0) continue;

        const vmx = mx - ex;
        const vmy = my - ey;
        const vmz = mz - ez;
        const dS = Math.hypot(vsx, vsy, vsz);
        const dM = Math.hypot(vmx, vmy, vmz);
        const cosSep = Math.max(-1, Math.min(1, (vsx * vmx + vsy * vmy + vsz * vmz) / (dS * dM)));
        if (cosSep < 0.99935) continue;

        const sep = Math.acos(cosSep);
        const rS = SUN_RADIUS_KM / dS;
        const rM = MOON_RADIUS_KM / dM;
        if (sep >= rS + rM) continue;

        let obs;
        if (sep <= Math.abs(rM - rS)) {
          obs = rM >= rS ? 1 : (rM / rS) * (rM / rS);
        } else {
          const p1 = rS * rS * Math.acos(Math.max(-1, Math.min(1, (sep * sep + rS * rS - rM * rM) / (2 * sep * rS))));
          const p2 = rM * rM * Math.acos(Math.max(-1, Math.min(1, (sep * sep + rM * rM - rS * rS) / (2 * sep * rM))));
          const p3 = 0.5 * Math.sqrt(Math.max(0, (-sep + rS + rM) * (sep + rS - rM) * (sep - rS + rM) * (sep + rS + rM)));
          obs = (p1 + p2 - p3) / (Math.PI * rS * rS);
        }

        if (obs > 0.005) {
          if (!globalBegin) globalBegin = dt;
          globalEnd = dt;
        }
        if (obs > maxObs[row + x]) maxObs[row + x] = obs;
        if (obs > bestObs) {
          bestObs = obs;
          bestLat = 89 - y * 2;
          bestLng = x * 2 + 1 - 180;
        }
      }
    }
  }

  // 3. Smart 2:1 zoom bounding box in equirectangular 360x180 coords
  let minX = 360;
  let maxX = 0;
  let minY = 180;
  let maxY = 0;
  let hasLeft = false;
  let hasRight = false;

  for (let y = 0; y < gridH; y += 1) {
    const row = y * gridW;
    for (let x = 0; x < gridW; x += 1) {
      if (maxObs[row + x] > 0.01) {
        const px = x * 2 + 1;
        const py = y * 2 + 1;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (x <= 2) hasLeft = true;
        if (x >= gridW - 3) hasRight = true;
      }
    }
  }

  for (const pt of rawPath) {
    const px = pt.lng + 180;
    const py = 90 - pt.lat;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
    if (px <= 6) hasLeft = true;
    if (px >= 354) hasRight = true;
  }

  let bbox = { x: 0, y: 0, w: 360, h: 180 };
  if (!(hasLeft && hasRight) && maxX > minX && maxY > minY) {
    const pad = 16;
    let w = Math.max(110, maxX - minX + pad * 2);
    let h = Math.max(55, maxY - minY + pad * 2);
    if (w / h > 2) h = w / 2;
    else w = h * 2;
    if (w >= 355 || h >= 178) {
      bbox = { x: 0, y: 0, w: 360, h: 180 };
    } else {
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const bx = Math.max(0, Math.min(360 - w, cx - w / 2));
      const by = Math.max(0, Math.min(180 - h, cy - h / 2));
      bbox = { x: Number(bx.toFixed(1)), y: Number(by.toFixed(1)), w: Number(w.toFixed(1)), h: Number(h.toFixed(1)) };
    }
  }

  const peakLat = Number.isFinite(knownLat) ? knownLat : bestLat;
  const peakLng = Number.isFinite(knownLng) ? knownLng : bestLng;

  const result = {
    gridW,
    gridH,
    maxObs,
    centralPathSegments,
    pathSamples,
    centralBegin,
    centralEnd,
    globalBegin: globalBegin || centralBegin || new Date(peakMs - 2 * 3600000),
    globalEnd: globalEnd || centralEnd || new Date(peakMs + 2 * 3600000),
    peakLat,
    peakLng,
    peakObscurationPct: Math.round(bestObs * 100),
    bbox,
  };

  solarMapCache.set(key, result);
  return result;
}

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

    const kindG = String(solarCursor.kind || '').toLowerCase();
    let latG = typeof solarCursor.latitude === 'number' ? solarCursor.latitude : null;
    let lngG = typeof solarCursor.longitude === 'number' ? solarCursor.longitude : null;
    let rawObs =
      typeof solarCursor.obscuration === 'number' ? Math.round(solarCursor.obscuration * 100) : null;

    if (latG == null || lngG == null) {
      const fallbackMap = computeSolarEclipseMapData(peakDate, kindG, null, null);
      latG = fallbackMap.peakLat;
      lngG = fallbackMap.peakLng;
      if (rawObs == null && fallbackMap.peakObscurationPct > 0) {
        rawObs = fallbackMap.peakObscurationPct;
      }
    }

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
