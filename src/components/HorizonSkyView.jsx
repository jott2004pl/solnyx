import { useState, useMemo, useEffect } from 'react';
import * as SunCalc from 'suncalc';
import { Compass, Activity, Globe, Maximize2, X } from 'lucide-react';
import { formatTimeInZone, minutesToHHMM, moonPhaseEmoji } from '../utils/formatters';
import { COMPASS_8, COMPASS_4 } from '../i18n/domainData.js';
import { useI18n } from '../i18n/index.jsx';
import WorldSunlightMap, { WorldSunlightControls, WorldSunlightLegend } from './WorldSunlightMap';

function normalizeBearing(deg) {
  return ((deg % 360) + 360) % 360;
}

function bearingToLabel(deg, lang) {
  const labels = COMPASS_8[lang] || COMPASS_8.en;
  const idx = Math.round(normalizeBearing(deg) / 45) % 8;
  return labels[idx];
}

function formatDeg(deg, locale) {
  const sign = deg > 0 ? '+' : deg < 0 ? '−' : '';
  const num = Math.abs(deg).toLocaleString(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${sign}${num}°`;
}

function buildDaySamples(isoDate, lat, lng, utcOffsetSeconds = 0) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const startUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - utcOffsetSeconds * 1000;
  const samples = [];
  for (let min = 0; min <= 1440; min += 10) {
    const dt = new Date(startUtcMs + min * 60000);
    const sun = SunCalc.getPosition(dt, lat, lng);
    const moon = SunCalc.getMoonPosition(dt, lat, lng);
    samples.push({
      min,
      sunAlt: sun.altitude,
      sunAz: normalizeBearing(sun.azimuth),
      moonAlt: moon.altitude,
      moonAz: normalizeBearing(moon.azimuth),
    });
  }
  return samples;
}

function buildMoonRadarPass(isoDate, lat, lng, utcOffsetSeconds, isToday, nowMinutes) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const startUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - utcOffsetSeconds * 1000;
  const anchorMin = isToday ? nowMinutes : 720;
  const anchorMs = startUtcMs + anchorMin * 60000;
  const STEP_MS = 10 * 60000;
  const MAX_STEPS = Math.ceil((26 * 60) / 10);

  const moonAt = (ms) => {
    const pos = SunCalc.getMoonPosition(new Date(ms), lat, lng);
    return { ms, alt: pos.altitude, az: normalizeBearing(pos.azimuth) };
  };

  const interpHorizon = (a, b) => {
    const denom = b.alt - a.alt;
    const t = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, -a.alt / denom)) : 0.5;
    const dAz = ((b.az - a.az + 540) % 360) - 180;
    return { alt: 0, az: normalizeBearing(a.az + dAz * t) };
  };

  let passStartMs = null;
  const anchor = moonAt(anchorMs);

  if (anchor.alt >= 0) {
    // Moon is currently above the horizon: walk backwards to find its rise
    let prev = anchor;
    for (let i = 1; i <= MAX_STEPS; i += 1) {
      const cur = moonAt(anchorMs - i * STEP_MS);
      if (cur.alt < 0) {
        passStartMs = cur.ms;
        break;
      }
      prev = cur;
    }
    if (passStartMs == null) passStartMs = prev.ms;
  } else {
    // Moon is below horizon: search forward for the next rise (fallback: backward for last pass)
    let prev = anchor;
    for (let i = 1; i <= MAX_STEPS; i += 1) {
      const cur = moonAt(anchorMs + i * STEP_MS);
      if (cur.alt >= 0) {
        passStartMs = prev.ms;
        break;
      }
      prev = cur;
    }
    if (passStartMs == null) {
      let foundAboveMs = null;
      for (let i = 1; i <= MAX_STEPS; i += 1) {
        const cur = moonAt(anchorMs - i * STEP_MS);
        if (cur.alt >= 0) {
          foundAboveMs = cur.ms;
          break;
        }
      }
      if (foundAboveMs == null) return [];
      for (let i = 1; i <= MAX_STEPS; i += 1) {
        const cur = moonAt(foundAboveMs - i * STEP_MS);
        if (cur.alt < 0) {
          passStartMs = cur.ms;
          break;
        }
      }
      if (passStartMs == null) passStartMs = foundAboveMs;
    }
  }

  // Walk forward from passStartMs through the complete above-horizon arc until set
  const pass = [];
  let prevPt = moonAt(passStartMs);
  let entered = prevPt.alt >= 0;
  if (entered) pass.push({ alt: prevPt.alt, az: prevPt.az });

  for (let i = 1; i <= MAX_STEPS * 2; i += 1) {
    const curPt = moonAt(passStartMs + i * STEP_MS);
    if (!entered) {
      if (curPt.alt >= 0) {
        pass.push(interpHorizon(prevPt, curPt));
        pass.push({ alt: curPt.alt, az: curPt.az });
        entered = true;
      }
    } else if (curPt.alt < 0) {
      pass.push(interpHorizon(prevPt, curPt));
      break;
    } else {
      pass.push({ alt: curPt.alt, az: curPt.az });
    }
    prevPt = curPt;
  }

  return pass;
}

function HorizonCrossSection({ samples, nowSample, nowMinutes, isToday, expanded = false, t }) {
  const width = expanded ? 560 : 340;
  const height = expanded ? 290 : 202;
  const padL = 34;
  const padR = 12;
  const padT = expanded ? 24 : 22;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const clipId = expanded ? 'sunAboveClipExp' : 'sunAboveClip';
  const gradId = expanded ? 'sunFillGradExp' : 'sunFillGrad';

  const allAlts = samples.flatMap((s) => [s.sunAlt, s.moonAlt]);
  const minData = Math.min(...allAlts, -22);
  const maxData = Math.max(...allAlts, 22);
  const altMin = Math.max(-90, Math.floor((minData - 8) / 10) * 10);
  const altMax = Math.min(90, Math.ceil((maxData + 8) / 10) * 10);

  const xOf = (min) => padL + (min / 1440) * plotW;
  const yOf = (alt) => {
    const clamped = Math.max(altMin, Math.min(altMax, alt));
    return padT + ((altMax - clamped) / Math.max(1, altMax - altMin)) * plotH;
  };

  const horizonY = yOf(0);
  const sunPath = samples.map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(s.min).toFixed(1)},${yOf(s.sunAlt).toFixed(1)}`).join(' ');
  const moonPath = samples.map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(s.min).toFixed(1)},${yOf(s.moonAlt).toFixed(1)}`).join(' ');

  const guides = [60, 30, 0, -6, -12, -18, -30, -60]
    .filter((deg) => deg >= altMin && deg <= altMax)
    .map((deg) => ({
      deg,
      label: `${deg}°`,
      color:
        deg === 0
          ? 'var(--chart-horizon-line)'
          : deg === -6
            ? 'var(--chart-twilight-6)'
            : deg === -12
              ? 'var(--chart-twilight-12)'
              : deg === -18
                ? 'var(--chart-twilight-18)'
                : 'var(--chart-grid)',
      dash: deg === 0 ? '' : '2 4',
    }));

  const nowX = isToday ? xOf(nowMinutes) : null;
  const nowLabel = minutesToHHMM(nowMinutes);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <clipPath id={clipId}>
          <rect x={padL} y={padT} width={plotW} height={Math.max(0, horizonY - padT)} />
        </clipPath>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      <rect x={padL} y={padT} width={plotW} height={Math.max(0, horizonY - padT)} fill="var(--chart-sky-above)" />
      <rect x={padL} y={horizonY} width={plotW} height={Math.max(0, padT + plotH - horizonY)} fill="var(--chart-sky-below)" />

      {[0, 6, 12, 18, 24].map((h) => (
        <line
          key={`vg-${h}`}
          x1={xOf(h * 60)}
          y1={padT}
          x2={xOf(h * 60)}
          y2={padT + plotH}
          stroke="var(--chart-grid)"
          strokeWidth="0.9"
          strokeDasharray="2 3"
        />
      ))}

      <path
        d={`${sunPath} L ${xOf(1440)},${horizonY} L ${xOf(0)},${horizonY} Z`}
        fill={`url(#${gradId})`}
        clipPath={`url(#${clipId})`}
      />

      {guides.map((g) => {
        const y = yOf(g.deg);
        return (
          <g key={g.deg}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke={g.color}
              strokeWidth={g.deg === 0 ? 1.5 : 0.9}
              strokeDasharray={g.dash || undefined}
            />
            <text
              x={padL - 5}
              y={y + 3}
              fill={g.deg === 0 ? 'var(--chart-label-strong)' : 'var(--chart-label-muted)'}
              fontSize={expanded ? '10' : '8'}
              textAnchor="end"
              fontWeight={g.deg === 0 ? '700' : '400'}
            >
              {g.label}
            </text>
          </g>
        );
      })}

      <text x={width - padR - 4} y={horizonY - 4} fill="var(--chart-horizon-text)" fontSize={expanded ? '9.5' : '7.5'} textAnchor="end">
        {t('sky.horizonLabel')}
      </text>

      <path d={moonPath} fill="none" stroke="var(--chart-moon-line)" strokeWidth={expanded ? '2.2' : '1.8'} strokeDasharray="4 3" opacity="0.92" />
      <path d={sunPath} fill="none" stroke="var(--chart-sun-line)" strokeWidth={expanded ? '3' : '2.4'} strokeLinecap="round" />

      {isToday && nowSample && nowX != null && (
        <g>
          <line x1={nowX} y1={padT} x2={nowX} y2={padT + plotH} stroke="var(--chart-now-line)" strokeWidth="1.2" strokeDasharray="3 3" />
          <text
            x={Math.max(padL + 28, Math.min(width - padR - (expanded ? 28 : 52), nowX))}
            y={padT - 7}
            fill="var(--chart-label-strong)"
            fontSize={expanded ? '11' : '9.5'}
            fontWeight="700"
            textAnchor="middle"
          >
            {t('common.now')}: {nowLabel}
          </text>
          <circle cx={nowX} cy={yOf(nowSample.moonAlt)} r={expanded ? '10' : '7.5'} fill="var(--chart-moon-halo)" />
          <circle
            cx={nowX}
            cy={yOf(nowSample.moonAlt)}
            r={expanded ? '5.5' : '4.2'}
            fill={nowSample.moonAlt >= 0 ? 'var(--chart-moon-dot-above)' : 'var(--chart-moon-dot-below)'}
            stroke="var(--radar-dot-stroke)"
            strokeWidth="1.3"
          />
          <circle cx={nowX} cy={yOf(nowSample.sunAlt)} r={expanded ? '11' : '8.5'} fill="rgba(251,191,36,0.26)" />
          <circle
            cx={nowX}
            cy={yOf(nowSample.sunAlt)}
            r={expanded ? '6' : '4.8'}
            fill={nowSample.sunAlt >= 0 ? '#fde047' : '#f97316'}
            stroke="var(--radar-dot-stroke)"
            strokeWidth="1.4"
          />
        </g>
      )}

      {[0, 3, 6, 9, 12, 15, 18, 21, 24]
        .filter((h) => expanded || h % 6 === 0)
        .map((h) => (
          <text key={h} x={xOf(h * 60)} y={height - 7} fill="var(--chart-label-muted)" fontSize={expanded ? '10' : '8.5'} textAnchor="middle">
            {String(h).padStart(2, '0')}:00
          </text>
        ))}
    </svg>
  );
}

function SkyRadar({ samples, moonPass = [], nowSample, isToday, expanded = false, t, lang, locale }) {
  const size = expanded ? 340 : 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = expanded ? 116 : 94;
  const belowR = expanded ? 142 : 114;
  const domeGradId = expanded ? 'skyDomeGradExp' : 'skyDomeGrad';
  const cardinals = COMPASS_4[lang] || COMPASS_4.en;

  const project = (altDeg, azDeg) => {
    const r =
      altDeg >= 0
        ? ((90 - Math.min(90, altDeg)) / 90) * maxR
        : maxR + Math.min(1, Math.abs(altDeg) / 70) * (belowR - maxR);
    const rad = ((azDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad), above: altDeg >= 0 };
  };

  const buildSegments = (altKey, azKey) => {
    const segs = [];
    let current = [];
    for (const s of samples) {
      if (s[altKey] >= 0) {
        const p = project(s[altKey], s[azKey]);
        current.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      } else if (current.length > 0) {
        if (current.length > 1) segs.push(current.join(' '));
        current = [];
      }
    }
    if (current.length > 1) segs.push(current.join(' '));
    return segs;
  };

  const sunSegs = buildSegments('sunAlt', 'sunAz');
  const moonPassPoints =
    moonPass.length > 1
      ? moonPass
          .map((p) => {
            const pt = project(p.alt, p.az);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          })
          .join(' ')
      : '';

  const sunNowPt = isToday && nowSample ? project(nowSample.sunAlt, nowSample.sunAz) : null;
  const moonNowPt = isToday && nowSample ? project(nowSample.moonAlt, nowSample.moonAz) : null;

  const labelOffset = (pt, text) => {
    const right = pt.x < cx - maxR * 0.55 ? true : pt.x > cx + maxR * 0.55 ? false : pt.x >= cx;
    const clampedY = Math.max(24, Math.min(size - 20, pt.y + 3.5));
    return {
      x: pt.x + (right ? 9 : -9),
      y: clampedY,
      anchor: right ? 'start' : 'end',
      text,
    };
  };

  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ width: '100%', maxWidth: expanded ? 360 : 290, margin: '0 auto', display: 'block' }}>
      <defs>
        <radialGradient id={domeGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--radar-dome-0)" stopOpacity="1" />
          <stop offset="70%" stopColor="var(--radar-dome-70)" stopOpacity="1" />
          <stop offset="100%" stopColor="var(--radar-dome-100)" stopOpacity="1" />
        </radialGradient>
      </defs>

      <circle cx={cx} cy={cy} r={belowR} fill="var(--radar-below-fill)" stroke="var(--chart-grid-strong)" strokeDasharray="3 3" />
      <circle cx={cx} cy={cy} r={maxR} fill={`url(#${domeGradId})`} stroke="var(--chart-horizon-line)" strokeWidth="1.6" />
      <circle cx={cx} cy={cy} r={(60 / 90) * maxR} fill="none" stroke="var(--chart-grid-strong)" strokeDasharray="3 3" />
      <circle cx={cx} cy={cy} r={(30 / 90) * maxR} fill="none" stroke="var(--chart-grid-strong)" strokeDasharray="3 3" />

      <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="var(--chart-grid-strong)" />
      <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="var(--chart-grid-strong)" />

      <circle cx={cx} cy={cy} r="2.5" fill="var(--chart-horizon-text)" />
      <text x={cx + 5} y={cy - 4} fill="var(--chart-horizon-text)" fontSize="8">{t('sky.zenithLabel')}</text>
      <text x={cx + 4} y={cy - (30 / 90) * maxR + 9} fill="var(--chart-label-muted)" fontSize="8">60°</text>
      <text x={cx + 4} y={cy - (60 / 90) * maxR + 9} fill="var(--chart-label-muted)" fontSize="8">30°</text>

      <text x={cx} y={14} fill="var(--chart-label-strong)" fontSize="11" fontWeight="700" textAnchor="middle">{cardinals.n}</text>
      <text x={cx} y={size - 6} fill="var(--chart-sun-line)" fontSize="11" fontWeight="700" textAnchor="middle">{cardinals.s}</text>
      <text x={size - 6} y={cy + 4} fill="var(--chart-label-muted)" fontSize="10.5" fontWeight="700" textAnchor="end">{cardinals.e}</text>
      <text x={6} y={cy + 4} fill="var(--chart-label-muted)" fontSize="10.5" fontWeight="700" textAnchor="start">{cardinals.w}</text>

      {moonPassPoints && (
        <polyline fill="none" stroke="var(--chart-moon-line)" strokeWidth="1.9" strokeDasharray="4 3" opacity="0.88" points={moonPassPoints} />
      )}
      {sunSegs.map((pts, i) => (
        <polyline key={`s-${i}`} fill="none" stroke="var(--chart-sun-line)" strokeWidth="2.8" strokeLinecap="round" points={pts} />
      ))}

      {moonNowPt && (() => {
        const lbl = labelOffset(moonNowPt, `${t('common.moon')} ${formatDeg(nowSample.moonAlt, locale)}`);
        return (
          <g>
            <line x1={cx} y1={cy} x2={moonNowPt.x} y2={moonNowPt.y} stroke="var(--chart-grid-strong)" strokeWidth="1" strokeDasharray="2 3" />
            <circle cx={moonNowPt.x} cy={moonNowPt.y} r="9" fill={moonNowPt.above ? 'var(--chart-moon-halo)' : 'rgba(148,163,184,0.14)'} />
            <circle cx={moonNowPt.x} cy={moonNowPt.y} r="5" fill={moonNowPt.above ? 'var(--chart-moon-dot-above)' : 'var(--chart-moon-dot-below)'} stroke="var(--radar-dot-stroke)" strokeWidth="1.4" />
            <text x={lbl.x} y={lbl.y} fill="var(--chart-label-strong)" fontSize="9" fontWeight="700" textAnchor={lbl.anchor} stroke="var(--radar-label-halo)" strokeWidth="2.5" paintOrder="stroke">
              {lbl.text}
            </text>
          </g>
        );
      })()}

      {sunNowPt && (() => {
        const lbl = labelOffset(sunNowPt, `${t('common.sun')} ${formatDeg(nowSample.sunAlt, locale)}`);
        return (
          <g>
            <line x1={cx} y1={cy} x2={sunNowPt.x} y2={sunNowPt.y} stroke="rgba(251,191,36,0.35)" strokeWidth="1" strokeDasharray="2 3" />
            <circle cx={sunNowPt.x} cy={sunNowPt.y} r="10" fill={sunNowPt.above ? 'rgba(251,191,36,0.28)' : 'rgba(249,115,22,0.18)'} />
            <circle cx={sunNowPt.x} cy={sunNowPt.y} r="5.5" fill={sunNowPt.above ? '#fde047' : '#f97316'} stroke="var(--radar-dot-stroke)" strokeWidth="1.4" />
            <text x={lbl.x} y={lbl.y} fill={sunNowPt.above ? 'var(--chart-sun-label-above)' : 'var(--chart-sun-label-below)'} fontSize="9" fontWeight="700" textAnchor={lbl.anchor} stroke="var(--radar-label-halo)" strokeWidth="2.5" paintOrder="stroke">
              {lbl.text}
            </text>
          </g>
        );
      })()}
    </svg>
  );
}

export default function HorizonSkyView({
  sunData,
  moonData,
  timezone,
  selectedDate,
  lat,
  lng,
  utcOffsetSeconds = 0,
  isToday,
  nowMinutes,
  theme = 'dark',
  locationName = '',
}) {
  const { t, lang, locale } = useI18n();
  const [mode, setMode] = useState('horizon');
  const [zoomed, setZoomed] = useState(false);
  const [worldMinutes, setWorldMinutes] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Reset world map time scrubber & playback when switching dates
  useEffect(() => {
    setWorldMinutes(null);
    setIsPlaying(false);
  }, [selectedDate]);

  // Animate Earth's day/night terminator (+10 min per 60ms)
  useEffect(() => {
    if (!isPlaying) return undefined;
    const base = isToday ? nowMinutes : 720;
    const timer = setInterval(() => {
      setWorldMinutes((prev) => ((prev == null ? base : prev) + 10) % 1440);
    }, 60);
    return () => clearInterval(timer);
  }, [isPlaying, isToday, nowMinutes]);

  const effectiveWorldMinutes = worldMinutes != null ? worldMinutes : (isToday ? nowMinutes : 720);
  const isWorldLive = worldMinutes == null && isToday;
  const worldTimeLabel = minutesToHHMM(effectiveWorldMinutes);

  const samples = useMemo(
    () => buildDaySamples(selectedDate, lat, lng, utcOffsetSeconds),
    [selectedDate, lat, lng, utcOffsetSeconds],
  );

  const nowBucket = Math.floor(nowMinutes / 10);
  const moonRadarPass = useMemo(
    () => buildMoonRadarPass(selectedDate, lat, lng, utcOffsetSeconds, isToday, nowMinutes),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, lat, lng, utcOffsetSeconds, isToday, nowBucket],
  );

  const nowSample = useMemo(() => {
    const dt = new Date();
    const sun = SunCalc.getPosition(dt, lat, lng);
    const moon = SunCalc.getMoonPosition(dt, lat, lng);
    return {
      sunAlt: sun.altitude,
      sunAz: normalizeBearing(sun.azimuth),
      moonAlt: moon.altitude,
      moonAz: normalizeBearing(moon.azimuth),
    };
  }, [lat, lng, nowMinutes]);

  const nowLabel = minutesToHHMM(nowMinutes);
  const fmt = (iso) => formatTimeInZone(iso, timezone, false, locale);

  const renderReadouts = () => (
    <div className="horizon-readouts">
      <div className="stat-box readout-box">
        <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <i className="legend-dot" style={{ background: nowSample.sunAlt >= 0 ? '#fde047' : '#f97316', borderRadius: '50%' }} />
          {t('common.sun')} {isToday ? t('sky.nowSuffix') : ''}
        </div>
        <div className="readout-alt sun">{formatDeg(nowSample.sunAlt, locale)}</div>
        <div className="readout-az">{Math.round(nowSample.sunAz)}° ({bearingToLabel(nowSample.sunAz, lang)})</div>
        <div className="dim" style={{ fontSize: '0.68rem' }}>
          {nowSample.sunAlt >= 0 ? t('common.aboveHorizon') : t('common.belowHorizon')}
        </div>
      </div>

      <div className="stat-box readout-box">
        <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <i className="legend-dot" style={{ background: nowSample.moonAlt >= 0 ? 'var(--chart-moon-dot-above)' : 'var(--chart-moon-dot-below)', borderRadius: '50%' }} />
          {t('common.moon')} {isToday ? t('sky.nowSuffix') : ''}
        </div>
        <div className="readout-alt moon">{formatDeg(nowSample.moonAlt, locale)}</div>
        <div className="readout-az">{Math.round(nowSample.moonAz)}° ({bearingToLabel(nowSample.moonAz, lang)})</div>
        <div className="dim" style={{ fontSize: '0.68rem' }}>
          {nowSample.moonAlt >= 0 ? t('common.aboveHorizon') : t('common.belowHorizon')}
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <div className="segmented-toggle three">
        <button
          type="button"
          className={`seg-btn ${mode === 'horizon' ? 'active' : ''}`}
          onClick={() => { setMode('horizon'); setIsPlaying(false); }}
        >
          <Activity size={13} />
          <span>{t('sky.horizonTab')}</span>
        </button>
        <button
          type="button"
          className={`seg-btn ${mode === 'radar' ? 'active' : ''}`}
          onClick={() => { setMode('radar'); setIsPlaying(false); }}
        >
          <Compass size={13} />
          <span>{t('sky.radarTab')}</span>
        </button>
        <button
          type="button"
          className={`seg-btn ${mode === 'world' ? 'active' : ''}`}
          onClick={() => setMode('world')}
        >
          <Globe size={13} />
          <span>{t('sky.worldTab')}</span>
        </button>
      </div>

      <div className="sky-chart-frame">
        {mode === 'radar' && isToday && (
          <span className="chart-now-pill">{t('common.now')}: {nowLabel}</span>
        )}
        {mode === 'world' && (
          <span className="chart-now-pill">
            {isWorldLive ? `${t('common.now')}: ${worldTimeLabel}` : worldTimeLabel}
          </span>
        )}
        <button
          type="button"
          className="chart-zoom-btn"
          onClick={() => setZoomed(true)}
          title={t('sky.zoom')}
          aria-label={t('sky.zoom')}
        >
          <Maximize2 size={14} />
        </button>
        {mode === 'horizon' && (
          <HorizonCrossSection samples={samples} nowSample={nowSample} nowMinutes={nowMinutes} isToday={isToday} t={t} />
        )}
        {mode === 'radar' && (
          <SkyRadar samples={samples} moonPass={moonRadarPass} nowSample={nowSample} isToday={isToday} t={t} lang={lang} locale={locale} />
        )}
        {mode === 'world' && (
          <WorldSunlightMap
            selectedDate={selectedDate}
            displayMinutes={effectiveWorldMinutes}
            utcOffsetSeconds={utcOffsetSeconds}
            lat={lat}
            lng={lng}
            locationName={locationName}
            theme={theme}
          />
        )}
      </div>

      {mode === 'world' && (
        <WorldSunlightControls
          displayMinutes={effectiveWorldMinutes}
          isLive={isWorldLive}
          isPlaying={isPlaying}
          onChangeMinutes={(m) => { setIsPlaying(false); setWorldMinutes(m); }}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onResetNow={() => { setIsPlaying(false); setWorldMinutes(null); }}
        />
      )}

      {mode === 'world' ? (
        <>
          <WorldSunlightLegend />
          <div className="muted" style={{ fontSize: '0.7rem', marginTop: 6, lineHeight: 1.4 }}>
            {t('sky.hintWorld')}
          </div>
        </>
      ) : (
        <>
          <div className="legend-grid" style={{ justifyContent: 'center', marginTop: 8 }}>
            <span className="legend-item">
              <i className="legend-dot" style={{ background: nowSample.sunAlt >= 0 ? '#fde047' : '#f97316', borderRadius: '50%' }} />
              {t('common.sun')} ({nowSample.sunAlt >= 0 ? t('common.aboveShort') : t('common.belowShort')})
            </span>
            <span className="legend-item">
              <i className="legend-dot" style={{ background: nowSample.moonAlt >= 0 ? 'var(--chart-moon-dot-above)' : 'var(--chart-moon-dot-below)', borderRadius: '50%' }} />
              {t('common.moon')} ({nowSample.moonAlt >= 0 ? t('common.aboveShort') : t('common.belowShort')})
            </span>
          </div>

          <div className="muted" style={{ fontSize: '0.7rem', marginTop: 6, lineHeight: 1.4 }}>
            {mode === 'horizon' ? t('sky.hintHorizon') : t('sky.hintRadar')}
          </div>
        </>
      )}

      <div className="arc-times-grid">
        <div className="arc-times-row">
          <span className="arc-times-name" style={{ color: 'var(--sun-bright)' }}>☀ {t('common.sun')}</span>
          <span className="arc-times-cell"><small>{t('sky.rise')}</small><span className="arc-times-val">{fmt(sunData?.sunrise)}</span></span>
          <span className="arc-times-cell"><small>{t('sky.culmination')}</small><span className="arc-times-val">{fmt(sunData?.solarNoon)}</span></span>
          <span className="arc-times-cell"><small>{t('sky.set')}</small><span className="arc-times-val">{fmt(sunData?.sunset)}</span></span>
        </div>
        <div className="arc-times-row">
          <span className="arc-times-name" style={{ color: 'var(--moon)' }}>☾ {t('common.moon')}</span>
          <span className="arc-times-cell"><small>{t('sky.rise')}</small><span className="arc-times-val">{moonData?.moonrise || '—'}</span></span>
          <span className="arc-times-cell"><small>{t('sky.culmination')}</small><span className="arc-times-val">{moonData?.upperTransit || '—'}</span></span>
          <span className="arc-times-cell"><small>{t('sky.set')}</small><span className="arc-times-val">{moonData?.moonset || '—'}</span></span>
        </div>
      </div>

      <div className="hero-stats">
        <div className="stat-box">
          <div className="stat-label">{t('sky.sunriseL1')}<br />{t('sky.sunriseL2')}</div>
          <div className="stat-value sun">{fmt(sunData?.sunrise)}</div>
        </div>
        <div className="stat-box">
          <div className="stat-label">{t('sky.sunsetL1')}<br />{t('sky.sunsetL2')}</div>
          <div className="stat-value sun">{fmt(sunData?.sunset)}</div>
        </div>
        <div className="stat-box">
          <div className="stat-label">{t('sky.moonPhaseL1')}<br />{t('sky.moonPhaseL2')}</div>
          <div className="stat-value moon">
            {moonData ? `${moonPhaseEmoji(moonData.currentPhase)} ${moonData.illumination || ''}` : '—'}
          </div>
        </div>
      </div>

      {renderReadouts()}

      {zoomed && (
        <div className="chart-modal-backdrop" onClick={() => setZoomed(false)}>
          <div className="chart-modal" onClick={(e) => e.stopPropagation()}>
            <div className="card-title" style={{ marginBottom: 10 }}>
              <span className="card-title-left">
                {mode === 'horizon'
                  ? t('sky.horizonZoomTitle')
                  : mode === 'radar'
                    ? t('sky.radarZoomTitle')
                    : t('sky.worldZoomTitle')}
              </span>
              <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setZoomed(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="sky-chart-frame">
              {mode === 'radar' && isToday && (
                <span className="chart-now-pill">{t('common.now')}: {nowLabel}</span>
              )}
              {mode === 'world' && (
                <span className="chart-now-pill">
                  {isWorldLive ? `${t('common.now')}: ${worldTimeLabel}` : worldTimeLabel}
                </span>
              )}
              {mode === 'horizon' && (
                <HorizonCrossSection samples={samples} nowSample={nowSample} nowMinutes={nowMinutes} isToday={isToday} expanded t={t} />
              )}
              {mode === 'radar' && (
                <SkyRadar samples={samples} moonPass={moonRadarPass} nowSample={nowSample} isToday={isToday} expanded t={t} lang={lang} locale={locale} />
              )}
              {mode === 'world' && (
                <WorldSunlightMap
                  selectedDate={selectedDate}
                  displayMinutes={effectiveWorldMinutes}
                  utcOffsetSeconds={utcOffsetSeconds}
                  lat={lat}
                  lng={lng}
                  locationName={locationName}
                  theme={theme}
                  expanded
                />
              )}
            </div>
            {mode === 'world' ? (
              <>
                <WorldSunlightControls
                  displayMinutes={effectiveWorldMinutes}
                  isLive={isWorldLive}
                  isPlaying={isPlaying}
                  onChangeMinutes={(m) => { setIsPlaying(false); setWorldMinutes(m); }}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onResetNow={() => { setIsPlaying(false); setWorldMinutes(null); }}
                />
                <WorldSunlightLegend />
              </>
            ) : (
              renderReadouts()
            )}
          </div>
        </div>
      )}
    </div>
  );
}
