// Helper utilities for formatting dates, durations, deltas, moon phases, and weather codes across 10 languages

import { DURATION_UNITS, MOON_PHASES, WEATHER_GROUPS } from '../i18n/domainData.js';
import { getLocaleForLang } from '../i18n/index.jsx';

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(isoDate, delta) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function resolveLocale(langOrLocale) {
  if (!langOrLocale) return 'en-US';
  if (langOrLocale.includes('-')) return langOrLocale;
  return getLocaleForLang(langOrLocale);
}

export function formatPolishDate(isoDate, langOrLocale = 'pl') {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const locale = resolveLocale(langOrLocale);
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dt);
  } catch {
    return isoDate;
  }
}

export function formatShortDate(isoDate, langOrLocale = 'pl') {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const locale = resolveLocale(langOrLocale);
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(dt);
  } catch {
    return isoDate;
  }
}

export function formatDayMonth(isoDate, langOrLocale = 'pl') {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const locale = resolveLocale(langOrLocale);
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
    }).format(dt);
  } catch {
    return `${d}.${m}`;
  }
}

/**
 * Formats seconds as HH:MM:SS
 */
export function formatDurationHMS(totalSeconds) {
  if (totalSeconds == null || Number.isNaN(totalSeconds)) return '—';
  const clamped = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Formats seconds as localized readable string e.g. "7 godz. 42 min 24 s"
 */
export function formatDurationReadable(totalSeconds, lang = 'pl') {
  if (totalSeconds == null || Number.isNaN(totalSeconds)) return '—';
  const u = DURATION_UNITS[lang] || DURATION_UNITS.en;
  const abs = Math.abs(Math.round(totalSeconds));
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  if (h > 0) return `${h} ${u.h} ${m} ${u.m} ${s} ${u.s}`;
  if (m > 0) return `${m} ${u.m} ${s} ${u.s}`;
  return `${s} ${u.s}`;
}

/**
 * Formats a signed difference in seconds, e.g. "+2 min 15 s" or "-9 godz. 03 min 12 s"
 */
export function formatSignedDelta(deltaSeconds, lang = 'pl', compact = false) {
  if (deltaSeconds == null || Number.isNaN(deltaSeconds)) return '—';
  const u = DURATION_UNITS[lang] || DURATION_UNITS.en;
  const rounded = Math.round(deltaSeconds);
  if (rounded === 0) return `0 ${compact ? u.sShort : u.s}`;
  const sign = rounded > 0 ? '+' : '−';
  const abs = Math.abs(rounded);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const hUnit = compact ? u.hShort : u.h;
  const mUnit = compact ? u.mShort : u.m;
  const sUnit = compact ? u.sShort : u.s;
  if (h > 0) {
    return `${sign}${h}${compact ? '' : ' '}${hUnit} ${String(m).padStart(2, '0')}${compact ? '' : ' '}${mUnit} ${String(s).padStart(2, '0')} ${sUnit}`;
  }
  if (m > 0) {
    return `${sign}${m}${compact ? '' : ' '}${mUnit} ${String(s).padStart(2, '0')} ${sUnit}`;
  }
  return `${sign}${s} ${sUnit}`;
}

/**
 * Formats a UTC ISO timestamp in the given IANA timezone.
 */
export function formatTimeInZone(isoTimestamp, timeZone, withSeconds = false, langOrLocale = 'pl') {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '—';
  const locale = resolveLocale(langOrLocale);
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : {}),
      hour12: false,
      timeZone: timeZone || undefined,
    }).format(dt);
  } catch {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : {}),
      hour12: false,
    }).format(dt);
  }
}

/**
 * Converts a UTC ISO timestamp into minutes since midnight (0..1440) in the given timezone.
 */
export function getMinutesInZone(isoTimestamp, timeZone) {
  if (!isoTimestamp) return null;
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: timeZone || undefined,
    }).formatToParts(dt);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    const s = Number(parts.find((p) => p.type === 'second')?.value ?? 0);
    return h * 60 + m + s / 60;
  } catch {
    return dt.getHours() * 60 + dt.getMinutes() + dt.getSeconds() / 60;
  }
}

export function hhmmToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const match = hhmm.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToHHMM(minutes) {
  if (minutes == null || Number.isNaN(minutes)) return '—';
  const norm = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function translateMoonPhase(phase, lang = 'pl') {
  const dict = MOON_PHASES[lang] || MOON_PHASES.en;
  if (!phase) return dict.unknown;
  const p = phase.toLowerCase();
  if (p.includes('new moon')) return dict.new;
  if (p.includes('waxing crescent')) return dict.waxingCrescent;
  if (p.includes('first quarter')) return dict.firstQuarter;
  if (p.includes('waxing gibbous')) return dict.waxingGibbous;
  if (p.includes('full moon')) return dict.full;
  if (p.includes('waning gibbous')) return dict.waningGibbous;
  if (p.includes('last quarter') || p.includes('third quarter')) return dict.lastQuarter;
  if (p.includes('waning crescent')) return dict.waningCrescent;
  return phase;
}

export function moonPhaseEmoji(phase) {
  if (!phase) return '🌙';
  const p = phase.toLowerCase();
  if (p.includes('new moon')) return '🌑';
  if (p.includes('waxing crescent')) return '🌒';
  if (p.includes('first quarter')) return '🌓';
  if (p.includes('waxing gibbous')) return '🌔';
  if (p.includes('full moon')) return '🌕';
  if (p.includes('waning gibbous')) return '🌖';
  if (p.includes('last quarter') || p.includes('third quarter')) return '🌗';
  if (p.includes('waning crescent')) return '🌘';
  return '🌙';
}

export function describeWeatherCode(code, lang = 'pl') {
  const w = WEATHER_GROUPS[lang] || WEATHER_GROUPS.en;
  if (code == null) return w.unknown;
  if (code === 0) return w.clear;
  if (code === 1) return w.mostlyClear;
  if (code === 2) return w.partlyCloudy;
  if (code === 3) return w.overcast;
  if (code === 45 || code === 48) return w.fog;
  if (code >= 51 && code <= 55) return w.drizzle;
  if (code === 56 || code === 57) return w.freezingDrizzle;
  if (code >= 61 && code <= 65) return w.rain;
  if (code === 66 || code === 67) return w.freezingRain;
  if (code >= 71 && code <= 75) return w.snow;
  if (code === 77) return w.snowGrains;
  if (code >= 80 && code <= 82) return w.showers;
  if (code === 85 || code === 86) return w.snowShowers;
  if (code === 95) return w.thunder;
  if (code === 96 || code === 99) return w.thunderHail;
  return w.unknown;
}

export function skyObservationRating(cloudCover, visibilityMeters, t) {
  const lbl = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  if (cloudCover == null) return { label: lbl('events.ratingUnknown', 'Unknown'), tone: 'neutral' };
  const visKm = visibilityMeters != null ? visibilityMeters / 1000 : 20;
  if (cloudCover <= 15 && visKm >= 10) return { label: lbl('events.ratingGreat', 'Great'), tone: 'good' };
  if (cloudCover <= 40 && visKm >= 6) return { label: lbl('events.ratingGood', 'Good'), tone: 'good' };
  if (cloudCover <= 70) return { label: lbl('events.ratingMid', 'Moderate'), tone: 'mid' };
  return { label: lbl('events.ratingBad', 'Poor'), tone: 'bad' };
}

export function formatCoords(lat, lng) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}
