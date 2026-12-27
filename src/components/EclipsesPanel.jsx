import { useState, useMemo, useEffect } from 'react';
import { Moon, Sun, Globe, Eye, MapPin, ChevronDown, ChevronUp } from 'lucide-react';
import SolarEclipseMap from './SolarEclipseMap';
import { reverseGeocodePlaceOrOcean } from '../services/astronomyApi';
import {
  AVG_MOON_DISTANCE_KM,
  MIN_MOON_DISTANCE_KM,
  MAX_MOON_DISTANCE_KM,
  computeAstronomyEvents,
  formatKm,
  formatSignedKm,
  formatCountdownLocalized,
} from '../services/eclipsesEngine';
import { formatPolishDate, formatTimeInZone, formatCoords, toISODate } from '../utils/formatters';
import { REGIONS } from '../i18n/domainData.js';
import { useI18n } from '../i18n/index.jsx';

function formatEventDate(date, timeZone, locale) {
  if (!date) return '—';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: timeZone || undefined,
    }).format(date);
    return formatPolishDate(parts, locale);
  } catch {
    return formatPolishDate(toISODate(date), locale);
  }
}

function formatEventTime(date, timeZone, locale) {
  if (!date) return '—';
  return formatTimeInZone(date.toISOString(), timeZone, false, locale);
}

function solarKindLabel(kind, t) {
  if (kind === 'total') return t('eclipses.solarTotal');
  if (kind === 'annular') return t('eclipses.solarAnnular');
  return t('eclipses.solarPartial');
}

function lunarBadgeMeta(type, t) {
  switch (type) {
    case 'blood':
      return { cls: 'blood', label: t('eclipses.typeBlood') };
    case 'lunar-partial':
      return { cls: 'mid', label: t('eclipses.typePartial') };
    case 'lunar-penumbral':
      return { cls: 'neutral', label: t('eclipses.typePenumbral') };
    case 'supermoon':
      return { cls: 'good', label: t('eclipses.typeSuper') };
    case 'micromoon':
      return { cls: 'micro', label: t('eclipses.typeMicro') };
    case 'bluemoon':
      return { cls: 'blue', label: t('eclipses.typeBlue') };
    case 'blackmoon':
      return { cls: 'dark-moon', label: t('eclipses.typeBlack') };
    default:
      return { cls: 'neutral', label: t('nav.events') };
  }
}

function visibilityLabel(code, t) {
  switch (code) {
    case 'peak':
      return t('eclipses.visPeak');
    case 'partial':
      return t('eclipses.visPartial');
    case 'hidden':
      return t('eclipses.visHidden');
    case 'worldwide':
      return t('eclipses.visWorldwide');
    case 'darksky':
      return t('eclipses.visDarksky');
    default:
      return '';
  }
}

function extraTagLabel(key, t) {
  if (key === 'supermoon') return t('eclipses.typeSuper');
  if (key === 'micromoon') return t('eclipses.typeMicro');
  if (key === 'bluemoon') return t('eclipses.typeBlue');
  return key;
}

export function LunarEventVisualSvg({ event, uid, mini = false }) {
  const { t } = useI18n();
  const type = event?.type || 'supermoon';
  const pct =
    type === 'blood'
      ? 100
      : type === 'lunar-partial'
        ? Math.max(0, Math.min(100, event?.obscurationPct ?? 50))
        : Math.max(35, Math.min(95, event?.penumbralCoverPct ?? 65));

  const cx = 70;
  const cy = mini ? 52 : 50;
  const r = mini ? 30 : 28;
  const umbraR = mini ? 34 : 33;
  const penR = mini ? 52 : 51;

  let shadowCx = cx;
  let shadowCy = cy;
  if (type === 'blood') {
    shadowCx = cx - 2;
    shadowCy = cy;
  } else if (type === 'lunar-partial') {
    shadowCx = cx - (r + umbraR - (pct / 100) * (2 * r));
    shadowCy = cy - 4;
  } else if (type === 'lunar-penumbral') {
    shadowCx = cx - (r + umbraR + 10);
    shadowCy = cy - 6;
  }

  const clipId = `lv-clip-${uid}`;
  const moonGradId = `lv-moon-${uid}`;
  const bloodGradId = `lv-blood-${uid}`;
  const blueGradId = `lv-blue-${uid}`;
  const superGradId = `lv-super-${uid}`;
  const penGradId = `lv-pen-${uid}`;
  const vb = mini ? '16 6 108 92' : '0 0 140 112';

  const isEclipse = type === 'blood' || type === 'lunar-partial' || type === 'lunar-penumbral';
  const baseFill =
    type === 'blood'
      ? `url(#${bloodGradId})`
      : type === 'bluemoon'
        ? `url(#${blueGradId})`
        : type === 'supermoon'
          ? `url(#${superGradId})`
          : type === 'blackmoon'
            ? '#0b1220'
            : `url(#${moonGradId})`;

  const drawR = type === 'micromoon' ? r * 0.82 : r;

  return (
    <svg viewBox={vb} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <clipPath id={clipId}>
          <circle cx={cx} cy={cy} r={drawR} />
        </clipPath>
        <radialGradient id={moonGradId} cx="36%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor="#dbe4f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </radialGradient>
        <radialGradient id={superGradId} cx="38%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="62%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
        <radialGradient id={bloodGradId} cx="42%" cy="38%" r="72%">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="46%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#450a0a" />
        </radialGradient>
        <radialGradient id={blueGradId} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </radialGradient>
        <linearGradient id={penGradId} x1="0" y1="0" x2="1" y2="0.25">
          <stop offset="0%" stopColor="#0f172a" stopOpacity="0.74" />
          <stop offset="55%" stopColor="#0f172a" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="140" height="112" rx={mini ? 16 : 8} fill="#050a14" />
      <circle cx="18" cy="18" r="1" fill="#e2e8f0" opacity="0.6" />
      <circle cx="122" cy="22" r="1.2" fill="#e2e8f0" opacity="0.5" />
      <circle cx="116" cy="76" r="0.9" fill="#e2e8f0" opacity="0.45" />
      <circle cx="24" cy="80" r="1" fill="#e2e8f0" opacity="0.35" />

      {isEclipse && (
        <g>
          <circle cx={shadowCx} cy={shadowCy} r={penR} fill="rgba(148,163,184,0.16)" stroke="rgba(203,213,225,0.45)" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx={shadowCx} cy={shadowCy} r={umbraR} fill="rgba(127,29,29,0.42)" stroke="rgba(248,113,113,0.75)" strokeWidth="1.2" />
        </g>
      )}

      {type === 'blood' && <circle cx={cx} cy={cy} r={drawR + 7} fill="rgba(239,68,68,0.28)" />}
      {type === 'supermoon' && <circle cx={cx} cy={cy} r={drawR + 9} fill="rgba(251,191,36,0.22)" />}
      {type === 'bluemoon' && <circle cx={cx} cy={cy} r={drawR + 8} fill="rgba(56,189,248,0.24)" />}
      {type === 'micromoon' && (
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(148,163,184,0.5)" strokeWidth="1.2" strokeDasharray="3 3" />
      )}

      <circle cx={cx} cy={cy} r={drawR} fill={baseFill} />

      {type !== 'blackmoon' && (
        <g clipPath={`url(#${clipId})`} opacity={type === 'blood' ? '0.28' : '0.16'}>
          <circle cx={cx - 8} cy={cy - 6} r="7" fill="#334155" />
          <circle cx={cx + 7} cy={cy - 8} r="5.5" fill="#334155" />
          <circle cx={cx + 9} cy={cy + 6} r="8" fill="#334155" />
          <circle cx={cx - 5} cy={cy + 10} r="5" fill="#334155" />
        </g>
      )}

      {type === 'lunar-partial' && (
        <g clipPath={`url(#${clipId})`}>
          <circle cx={shadowCx} cy={shadowCy} r={umbraR} fill="rgba(127,29,29,0.92)" stroke="#fb923c" strokeWidth="2.2" />
        </g>
      )}
      {type === 'lunar-penumbral' && (
        <g clipPath={`url(#${clipId})`}>
          <rect x={cx - drawR} y={cy - drawR} width={drawR * 2} height={drawR * 2} fill={`url(#${penGradId})`} />
        </g>
      )}

      {type === 'blackmoon' && (
        <circle cx={cx} cy={cy} r={drawR} fill="none" stroke="rgba(226,232,240,0.55)" strokeWidth="1.4" strokeDasharray="4 2" />
      )}

      {type !== 'blackmoon' && (
        <circle cx={cx} cy={cy} r={drawR} fill="none" stroke={type === 'blood' ? 'rgba(251,146,60,0.8)' : 'rgba(255,255,255,0.42)'} strokeWidth="1" />
      )}

      {!mini && isEclipse && (
        <>
          <text x="10" y="13" fill="rgba(203,213,225,0.75)" fontSize="7.5">{t('eclipses.svgPenumbra')}</text>
          <text x="10" y="22" fill="rgba(248,113,113,0.9)" fontSize="7.5">{t('eclipses.svgUmbra')}</text>
        </>
      )}

      {!mini && (
        <text x={cx} y={104} fill="#e2e8f0" fontSize="9.2" fontWeight="700" textAnchor="middle">
          {type === 'blood'
            ? t('eclipses.svgCover', { pct: 100 })
            : type === 'lunar-partial'
              ? t('eclipses.svgCover', { pct })
              : type === 'lunar-penumbral'
                ? t('eclipses.svgPenumbra')
                : type === 'blackmoon'
                  ? t('eclipses.svgNewMoon')
                  : t('eclipses.svgFullMoon')}
        </text>
      )}
    </svg>
  );
}

export function MoonSizeCompareSvg({ moonMetrics, variant = 'supermoon', uid }) {
  const { t, locale } = useI18n();
  const cx = 70;
  const cy = 50;
  const avgR = 35;
  const eventR = avgR * (moonMetrics?.diameterRatio || 1);

  const leftClipId = `ms-left-${uid}`;
  const rightClipId = `ms-right-${uid}`;
  const avgGradId = `ms-avg-${uid}`;
  const evtGradId = `ms-evt-${uid}`;

  const isBlood = variant === 'blood';
  const isBlue = variant === 'bluemoon';
  const isBlack = variant === 'blackmoon';
  const isSuper = variant === 'supermoon';
  const sign = moonMetrics.diameterDiffPct >= 0 ? '+' : '−';
  const pctStr = `${sign}${Math.abs(moonMetrics.diameterDiffPct).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

  const evtTop = isBlood ? '#fb923c' : isBlue ? '#bae6fd' : isBlack ? '#334155' : isSuper ? '#fef3c7' : '#f1f5f9';
  const evtMid = isBlood ? '#dc2626' : isBlue ? '#38bdf8' : isBlack ? '#0f172a' : isSuper ? '#fbbf24' : '#cbd5e1';
  const evtEdge = isBlood ? '#450a0a' : isBlue ? '#1e3a8a' : isBlack ? '#020617' : isSuper ? '#b45309' : '#475569';

  return (
    <svg viewBox="0 0 140 112" style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <clipPath id={leftClipId}>
          <rect x="0" y="0" width={cx} height="100" />
        </clipPath>
        <clipPath id={rightClipId}>
          <rect x={cx} y="0" width={cx} height="100" />
        </clipPath>
        <radialGradient id={avgGradId} cx="35%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="68%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </radialGradient>
        <radialGradient id={evtGradId} cx="65%" cy="35%" r="70%">
          <stop offset="0%" stopColor={evtTop} />
          <stop offset="62%" stopColor={evtMid} />
          <stop offset="100%" stopColor={evtEdge} />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="140" height="112" rx="8" fill="#050a14" />
      <circle cx={cx} cy={cy} r={avgR} fill={`url(#${avgGradId})`} clipPath={`url(#${leftClipId})`} />
      <circle
        cx={cx}
        cy={cy}
        r={eventR}
        fill={`url(#${evtGradId})`}
        stroke={isBlack ? 'rgba(226,232,240,0.65)' : 'none'}
        strokeWidth="1.2"
        clipPath={`url(#${rightClipId})`}
      />
      <circle cx={cx} cy={cy} r={avgR} fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 2" clipPath={`url(#${rightClipId})`} />
      <line x1={cx} y1={10} x2={cx} y2={90} stroke="rgba(226,232,240,0.7)" strokeWidth="1" strokeDasharray="3 2" />

      <text x={35} y={98} fill="#7dd3fc" fontSize="8" fontWeight="700" textAnchor="middle">{t('eclipses.svgTypical')}</text>
      <text x={35} y={108} fill="#94a3b8" fontSize="7.4" textAnchor="middle">{t('eclipses.svgTypicalDist')}</text>
      <text x={105} y={98} fill={isBlood ? '#fb923c' : isBlue ? '#7dd3fc' : '#fde68a'} fontSize="8" fontWeight="700" textAnchor="middle">{t('eclipses.svgEvent')}</text>
      <text x={105} y={108} fill="#e2e8f0" fontSize="7.2" textAnchor="middle">{pctStr} {t('eclipses.svgDiam')}</text>
    </svg>
  );
}

export function SolarEclipseSvg({ kind, obscurationPct, uid, mini = false }) {
  const { t } = useI18n();
  const cx = 75;
  const cy = 54;
  const sunR = 32;
  const pct = kind === 'total' ? 100 : Math.max(0, Math.min(100, obscurationPct ?? 55));

  const coronaId = `solar-corona-${uid}`;
  const sunId = `solar-disc-${uid}`;

  const moonR = kind === 'annular' ? 28 : kind === 'total' ? 33 : 32;
  const moonOffset =
    kind === 'total' || kind === 'annular'
      ? 0
      : 2 * sunR * (1 - (pct / 100) * 0.92);

  const vb = mini ? '26 10 98 88' : '0 0 150 112';

  return (
    <svg viewBox={vb} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <radialGradient id={coronaId} cx="50%" cy="50%" r="50%">
          <stop offset="52%" stopColor={kind === 'total' ? '#fef3c7' : '#fbbf24'} stopOpacity={kind === 'total' ? '0.72' : '0.45'} />
          <stop offset="78%" stopColor="#f59e0b" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={sunId} cx="42%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="65%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ea580c" />
        </radialGradient>
      </defs>

      {mini && <rect x="26" y="10" width="98" height="88" rx="14" fill="#050a14" />}
      <circle cx={cx} cy={cy} r={sunR + 20} fill={`url(#${coronaId})`} />
      <circle cx={cx} cy={cy} r={sunR} fill={`url(#${sunId})`} />
      <circle
        cx={cx + moonOffset}
        cy={cy - (kind === 'partial' ? 6 : 0)}
        r={moonR}
        fill="#070c18"
        stroke={kind === 'total' ? 'rgba(254,243,199,0.75)' : 'rgba(251,191,36,0.42)'}
        strokeWidth={kind === 'total' ? '1.3' : '0.8'}
      />

      {!mini && (
        <text x={cx} y={104} fill="#fde047" fontSize="9.5" fontWeight="700" textAnchor="middle">
          {t('eclipses.svgCover', { pct: kind === 'total' ? 100 : pct })}
        </text>
      )}
    </svg>
  );
}

function DistanceBar({ moonMetrics }) {
  const { t, locale } = useI18n();
  const span = MAX_MOON_DISTANCE_KM - MIN_MOON_DISTANCE_KM;
  const pct = (km) => Math.max(0, Math.min(100, ((km - MIN_MOON_DISTANCE_KM) / span) * 100));
  const avgPct = pct(AVG_MOON_DISTANCE_KM);
  const dotPct = pct(moonMetrics.distanceKm);

  return (
    <div className="distance-bar-wrap">
      <div className="distance-bar-labels">
        <span>{t('eclipses.distNear')}</span>
        <span>{t('eclipses.distAvgShort')}</span>
        <span>{t('eclipses.distFar')}</span>
      </div>
      <div className="distance-bar-track">
        <span className="distance-bar-avg" style={{ left: `${avgPct}%` }} />
        <span className="distance-bar-dot" style={{ left: `${dotPct}%` }} />
      </div>
      <div className="distance-stats-line">
        <span>{t('eclipses.distTypical')} <strong>{formatKm(AVG_MOON_DISTANCE_KM, locale)}</strong></span>
        <span>
          {t('eclipses.distEvent')} <strong>{formatKm(moonMetrics.distanceKm, locale)}</strong>{' '}
          <small className="muted">({formatSignedKm(moonMetrics.diffFromAvgKm, locale)})</small>
        </span>
      </div>
    </div>
  );
}

function LunarEventExpanded({ entry, uid, timezone }) {
  const { t, locale } = useI18n();
  const badge = lunarBadgeMeta(entry.type, t);
  const isEclipse = entry.category === 'eclipse';
  const startTime = entry.partialBegin || entry.penumbralBegin;
  const endTime = entry.partialEnd || entry.penumbralEnd;

  return (
    <div className="lunar-event-expanded">
      <div className="card-title" style={{ marginBottom: 4 }}>
        <span className="card-title-left" style={{ fontSize: '0.9rem' }}>{t(entry.titleKey)}</span>
        <span className={`badge ${badge.cls}`}>{badge.label}</span>
      </div>

      {entry.extraTagKeys?.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
          {entry.extraTagKeys.map((k) => (
            <span key={k} className="badge good">{extraTagLabel(k, t)}</span>
          ))}
        </div>
      )}

      <div style={{ marginBottom: 8 }}>
        <div style={{ fontWeight: 700, fontSize: '0.9rem', textTransform: 'capitalize' }}>
          {formatEventDate(entry.date, timezone, locale)} · {formatEventTime(entry.date, timezone, locale)}
        </div>
        <div className="muted" style={{ fontSize: '0.72rem' }}>
          {formatCountdownLocalized(entry.date, t)} · {visibilityLabel(entry.visibilityCode, t)}
          {isEclipse && entry.peakAltitude > 0 ? ` (${Math.round(entry.peakAltitude)}°)` : ''}
        </div>
        <div className="dim" style={{ fontSize: '0.7rem', marginTop: 2 }}>{t(entry.subtitleKey)}</div>
      </div>

      <div className="eclipse-visual-grid">
        <div className="eclipse-visual-box">
          <div className="eclipse-visual-caption">
            {isEclipse ? t('eclipses.capShadow') : t('eclipses.capAppearance')}
          </div>
          <LunarEventVisualSvg event={entry} uid={uid} />
        </div>
        <div className="eclipse-visual-box">
          <div className="eclipse-visual-caption">{t('eclipses.capCompare')}</div>
          <MoonSizeCompareSvg moonMetrics={entry.moonMetrics} variant={entry.type} uid={uid} />
        </div>
      </div>

      <DistanceBar moonMetrics={entry.moonMetrics} />

      {isEclipse && (
        <>
          <div className="eclipse-times-row">
            <div className="stat-box" style={{ padding: '7px 6px' }}>
              <div className="stat-label">{entry.partialBegin ? t('eclipses.beginPartial') : t('eclipses.begin')}</div>
              <div className="stat-value moon" style={{ fontSize: '0.88rem' }}>{formatEventTime(startTime, timezone, locale)}</div>
            </div>
            <div className="stat-box" style={{ padding: '7px 6px' }}>
              <div className="stat-label">{t('eclipses.peak')}</div>
              <div className="stat-value sun" style={{ fontSize: '0.88rem' }}>{formatEventTime(entry.peakDate, timezone, locale)}</div>
            </div>
            <div className="stat-box" style={{ padding: '7px 6px' }}>
              <div className="stat-label">{entry.partialEnd ? t('eclipses.endPartial') : t('eclipses.end')}</div>
              <div className="stat-value moon" style={{ fontSize: '0.88rem' }}>{formatEventTime(endTime, timezone, locale)}</div>
            </div>
          </div>

          {entry.totalBegin && entry.totalEnd && (
            <div className="muted" style={{ fontSize: '0.72rem', marginTop: 6, textAlign: 'center' }}>
              {t('eclipses.totality')}{' '}
              <strong>
                {formatEventTime(entry.totalBegin, timezone, locale)} – {formatEventTime(entry.totalEnd, timezone, locale)}
              </strong>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function EclipsesPanel({ lat, lng, locationName, timezone, theme = 'dark' }) {
  const { t, lang, locale } = useI18n();
  const [lunarScope, setLunarScope] = useState('local');
  const [expandedIndex, setExpandedIndex] = useState(0);
  const [expandedSolarIndex, setExpandedSolarIndex] = useState(null);
  const [placeLabels, setPlaceLabels] = useState({});

  const events = useMemo(
    () => computeAstronomyEvents(lat, lng, new Date(), timezone),
    [lat, lng, timezone],
  );

  // Resolve localized country / ocean names for the 5 global solar eclipses
  useEffect(() => {
    let active = true;
    const list = events.globalSolarEclipses || [];
    if (list.length === 0) return undefined;

    (async () => {
      for (let i = 0; i < list.length; i += 1) {
        const g = list[i];
        const key = `${g.peakDate.toISOString()}_${lang}`;
        const res = await reverseGeocodePlaceOrOcean(g.latitude, g.longitude, lang);
        if (!active) return;
        if (res?.label) {
          setPlaceLabels((prev) => (prev[key] ? prev : { ...prev, [key]: res }));
        }
        if (i < list.length - 1) {
          await new Promise((r) => setTimeout(r, 80));
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [events.globalSolarEclipses, lang]);

  const lunarList =
    lunarScope === 'local'
      ? events.upcomingLocalLunarEvents
      : events.upcomingGlobalLunarEvents;

  const regionDict = REGIONS[lang] || REGIONS.en;

  const handleScopeChange = (nextScope) => {
    setLunarScope(nextScope);
    setExpandedIndex(0);
  };

  return (
    <>
      <div className="card">
        <div className="card-title">
          <span className="card-title-left">
            <Moon size={16} color="var(--moon)" />
            {t('eclipses.lunarCardTitle')}
          </span>
          <span className="muted" style={{ fontSize: '0.72rem' }}>{locationName}</span>
        </div>

        <div className="segmented-toggle compact" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className={`seg-btn ${lunarScope === 'local' ? 'active' : ''}`}
            onClick={() => handleScopeChange('local')}
          >
            {t('eclipses.scopeLocal')}
          </button>
          <button
            type="button"
            className={`seg-btn ${lunarScope === 'global' ? 'active' : ''}`}
            onClick={() => handleScopeChange('global')}
          >
            {t('eclipses.scopeGlobal')}
          </button>
        </div>

        <div className="lunar-events-list">
          {lunarList.map((entry, idx) => {
            const isOpen = expandedIndex === idx;
            const badge = lunarBadgeMeta(entry.type, t);
            const uid = `lunar-${lunarScope}-${idx}`;
            if (isOpen) {
              return (
                <div key={`${entry.type}-${entry.date.toISOString()}`}>
                  {idx > 0 && (
                    <button
                      type="button"
                      className="lunar-collapse-btn"
                      onClick={() => setExpandedIndex(-1)}
                    >
                      <ChevronUp size={13} /> {t('common.collapse')}
                    </button>
                  )}
                  <LunarEventExpanded entry={entry} uid={uid} timezone={timezone} />
                </div>
              );
            }
            return (
              <div
                key={`${entry.type}-${entry.date.toISOString()}`}
                className="lunar-compact-row"
                onClick={() => setExpandedIndex(idx)}
              >
                <div className="lunar-mini-thumb">
                  <LunarEventVisualSvg event={entry} uid={uid} mini />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t(entry.titleKey)}</span>
                    <span className={`badge ${badge.cls}`}>{badge.label}</span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.72rem', textTransform: 'capitalize' }}>
                    {formatEventDate(entry.date, timezone, locale)} · {formatCountdownLocalized(entry.date, t)}
                  </div>
                  <div className="dim" style={{ fontSize: '0.68rem' }}>
                    {formatKm(entry.moonMetrics.distanceKm, locale)} ({formatSignedKm(entry.moonMetrics.diffFromAvgKm, locale)})
                  </div>
                </div>
                <ChevronDown size={17} color="var(--text-dim)" />
              </div>
            );
          })}
        </div>
      </div>

      {events.nextLocalSolar && (
        <div className="card">
          <div className="card-title">
            <span className="card-title-left">
              <Sun size={16} color="var(--sun-bright)" />
              {t('eclipses.solarLocalTitle')} · {locationName}
            </span>
            <span className={`badge ${events.nextLocalSolar.kind === 'total' ? 'blood' : 'mid'}`}>
              {solarKindLabel(events.nextLocalSolar.kind, t)}
            </span>
          </div>

          <div style={{ marginBottom: 8 }}>
            <div style={{ fontWeight: 700, fontSize: '0.94rem', textTransform: 'capitalize' }}>
              {formatEventDate(events.nextLocalSolar.peakDate, timezone, locale)}
            </div>
            <div className="muted" style={{ fontSize: '0.73rem' }}>
              {formatCountdownLocalized(events.nextLocalSolar.peakDate, t)} · {t('eclipses.solarSunAlt')}{' '}
              {events.nextLocalSolar.peakAltitude != null ? `${Math.round(events.nextLocalSolar.peakAltitude)}°` : '—'}
            </div>
          </div>

          <div className="eclipse-visual-box" style={{ maxWidth: 220, margin: '0 auto 8px' }}>
            <div className="eclipse-visual-caption">{t('eclipses.capSolarLocal')}</div>
            <SolarEclipseSvg
              kind={events.nextLocalSolar.kind}
              obscurationPct={events.nextLocalSolar.obscurationPct}
              uid="solar-local"
            />
          </div>

          <div className="eclipse-times-row">
            <div className="stat-box" style={{ padding: '7px 6px' }}>
              <div className="stat-label">{t('eclipses.begin')}</div>
              <div className="stat-value sun" style={{ fontSize: '0.88rem' }}>
                {formatEventTime(events.nextLocalSolar.partialBegin, timezone, locale)}
              </div>
            </div>
            <div className="stat-box" style={{ padding: '7px 6px' }}>
              <div className="stat-label">{t('eclipses.peak')}</div>
              <div className="stat-value sun" style={{ fontSize: '0.88rem' }}>
                {formatEventTime(events.nextLocalSolar.peakDate, timezone, locale)}
              </div>
            </div>
            <div className="stat-box" style={{ padding: '7px 6px' }}>
              <div className="stat-label">{t('eclipses.end')}</div>
              <div className="stat-value sun" style={{ fontSize: '0.88rem' }}>
                {formatEventTime(events.nextLocalSolar.partialEnd, timezone, locale)}
              </div>
            </div>
          </div>

          <div className="muted" style={{ fontSize: '0.72rem', marginTop: 8, textAlign: 'center' }}>
            {t('eclipses.solarMoonDist')} <strong>{formatKm(events.nextLocalSolar.moonMetrics.distanceKm, locale)}</strong>{' '}
            ({formatSignedKm(events.nextLocalSolar.moonMetrics.diffFromAvgKm, locale)})
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-title">
          <span className="card-title-left">
            <Globe size={16} color="var(--accent)" />
            {t('eclipses.solarGlobalTitle')}
          </span>
        </div>

        <div className="global-eclipse-list">
          {events.globalSolarEclipses.map((g, idx) => {
            const isExpanded = expandedSolarIndex === idx;
            const regionLabel = regionDict[g.regionKey] || g.regionKey;
            const placeKey = `${g.peakDate.toISOString()}_${lang}`;
            const resolvedPlace = placeLabels[placeKey];
            const placeLine = resolvedPlace?.label
              ? `${resolvedPlace.label} · ${regionLabel}`
              : regionLabel;

            return (
              <div
                key={`${g.peakDate.toISOString()}-${idx}`}
                className={`global-eclipse-item clickable ${isExpanded ? 'expanded' : ''}`}
                onClick={() => setExpandedSolarIndex(isExpanded ? null : idx)}
              >
                <div className="global-eclipse-row-inner">
                  <div className="global-solar-thumb">
                    <SolarEclipseSvg
                      kind={g.kind}
                      obscurationPct={g.obscurationPct ?? g.visualObscurationPct}
                      uid={`global-solar-${idx}`}
                      mini
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="global-eclipse-top" style={{ alignItems: 'center' }}>
                      <div className="global-eclipse-place" style={{ flex: 1, minWidth: 0 }}>
                        <MapPin size={13} className="global-place-icon" />
                        <span>{placeLine}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <span className={`badge ${g.kind === 'total' ? 'blood' : g.kind === 'annular' ? 'mid' : 'neutral'}`}>
                          {solarKindLabel(g.kind, t)}
                        </span>
                        {isExpanded ? (
                          <ChevronUp size={16} color="var(--text-dim)" />
                        ) : (
                          <ChevronDown size={16} color="var(--text-dim)" />
                        )}
                      </div>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.82rem', textTransform: 'capitalize', marginTop: 3 }}>
                      {formatEventDate(g.peakDate, timezone, locale)} · {formatEventTime(g.peakDate, timezone, locale)}
                    </div>
                    <div className="dim" style={{ fontSize: '0.69rem' }}>
                      {formatCountdownLocalized(g.peakDate, t)} · {t('eclipses.maxLabel')} {formatCoords(g.latitude, g.longitude)}
                    </div>
                    <div style={{ marginTop: 5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {g.visibleLocally ? (
                        <span className="badge good">
                          <Eye size={11} />
                          {t('eclipses.visibleLocally')}{g.localObscurationPct != null ? ` · ${g.localObscurationPct}%` : ''}
                        </span>
                      ) : (
                        <span className="badge neutral">{t('eclipses.notVisibleLocally')}</span>
                      )}
                      {!isExpanded && (
                        <span className="dim" style={{ fontSize: '0.67rem' }}>{t('eclipses.mapTapHint')}</span>
                      )}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <SolarEclipseMap
                    eclipse={g}
                    userLat={lat}
                    userLng={lng}
                    timezone={timezone}
                    theme={theme}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="muted" style={{ fontSize: '0.68rem', marginTop: 8, textAlign: 'center' }}>
          {t('eclipses.footerEngine')}
        </div>
      </div>
    </>
  );
}
