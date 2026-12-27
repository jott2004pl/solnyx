import { useState, useMemo } from 'react';
import { getMinutesInZone, formatTimeInZone, formatDurationHMS, minutesToHHMM } from '../utils/formatters';
import { useI18n } from '../i18n/index.jsx';

function segStyle(startMin, endMin, color) {
  if (startMin == null || endMin == null) return null;
  const s = Math.max(0, Math.min(1440, startMin));
  const e = Math.max(0, Math.min(1440, endMin));
  if (e <= s) return null;
  return {
    left: `${(s / 1440) * 100}%`,
    width: `${((e - s) / 1440) * 100}%`,
    background: color,
  };
}

function durationSec(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const diff = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000;
  return diff > 0 ? diff : null;
}

const BAND_GROUPS = [
  { key: 'night', labelKey: 'timeline.group.night', color: '#070b18', border: '1px solid #334155' },
  { key: 'astro', labelKey: 'timeline.group.astro', color: '#172554' },
  { key: 'naut', labelKey: 'timeline.group.naut', color: '#1d4ed8' },
  { key: 'civ', labelKey: 'timeline.group.civ', color: '#60a5fa' },
  { key: 'gold', labelKey: 'timeline.group.gold', color: '#f59e0b' },
  { key: 'day', labelKey: 'timeline.group.day', color: '#fde047' },
];

export default function DayTimeline24h({ sunData, lightWindows, timezone, isToday, nowMinutes }) {
  const { t, locale } = useI18n();
  const [selectedKey, setSelectedKey] = useState('gold-m');

  const segments = useMemo(() => {
    if (!sunData) return [];
    const astroB = getMinutesInZone(sunData.astroBegin, timezone);
    const nautB = getMinutesInZone(sunData.nauticalBegin, timezone);
    const civB = getMinutesInZone(sunData.civilBegin, timezone);
    const sr = getMinutesInZone(sunData.sunrise, timezone);
    const mgE = getMinutesInZone(lightWindows?.morningGoldenEnd, timezone);
    const egB = getMinutesInZone(lightWindows?.eveningGoldenBegin, timezone);
    const ss = getMinutesInZone(sunData.sunset, timezone);
    const civE = getMinutesInZone(sunData.civilEnd, timezone);
    const nautE = getMinutesInZone(sunData.nauticalEnd, timezone);
    const astroE = getMinutesInZone(sunData.astroEnd, timezone);

    const fmt = (iso) => formatTimeInZone(iso, timezone, false, locale);

    const list = [
      {
        key: 'night-m',
        group: 'night',
        titleKey: 'timeline.seg.nightM',
        color: '#070b18',
        style: segStyle(0, astroB ?? 0, '#070b18'),
        startLabel: '00:00',
        endLabel: fmt(sunData.astroBegin),
        duration: astroB != null ? astroB * 60 : null,
      },
      {
        key: 'astro-m',
        group: 'astro',
        titleKey: 'timeline.seg.astroM',
        color: '#172554',
        style: segStyle(astroB, nautB, '#172554'),
        startLabel: fmt(sunData.astroBegin),
        endLabel: fmt(sunData.nauticalBegin),
        duration: durationSec(sunData.astroBegin, sunData.nauticalBegin),
      },
      {
        key: 'naut-m',
        group: 'naut',
        titleKey: 'timeline.seg.nautM',
        color: '#1d4ed8',
        style: segStyle(nautB, civB, '#1d4ed8'),
        startLabel: fmt(sunData.nauticalBegin),
        endLabel: fmt(sunData.civilBegin),
        duration: durationSec(sunData.nauticalBegin, sunData.civilBegin),
      },
      {
        key: 'civ-m',
        group: 'civ',
        titleKey: 'timeline.seg.civM',
        color: '#60a5fa',
        style: segStyle(civB, sr, '#60a5fa'),
        startLabel: fmt(sunData.civilBegin),
        endLabel: fmt(sunData.sunrise),
        duration: durationSec(sunData.civilBegin, sunData.sunrise),
      },
      {
        key: 'gold-m',
        group: 'gold',
        titleKey: 'timeline.seg.goldM',
        color: '#f59e0b',
        style: segStyle(sr, mgE, '#f59e0b'),
        startLabel: fmt(lightWindows?.morningGoldenBegin),
        endLabel: fmt(lightWindows?.morningGoldenEnd),
        duration: durationSec(lightWindows?.morningGoldenBegin, lightWindows?.morningGoldenEnd),
      },
      {
        key: 'day',
        group: 'day',
        titleKey: 'timeline.seg.day',
        color: '#fde047',
        style: segStyle(mgE, egB, '#fde047'),
        startLabel: fmt(lightWindows?.morningGoldenEnd),
        endLabel: fmt(lightWindows?.eveningGoldenBegin),
        duration: durationSec(lightWindows?.morningGoldenEnd, lightWindows?.eveningGoldenBegin),
      },
      {
        key: 'gold-e',
        group: 'gold',
        titleKey: 'timeline.seg.goldE',
        color: '#f97316',
        style: segStyle(egB, ss, '#f97316'),
        startLabel: fmt(lightWindows?.eveningGoldenBegin),
        endLabel: fmt(lightWindows?.eveningGoldenEnd),
        duration: durationSec(lightWindows?.eveningGoldenBegin, lightWindows?.eveningGoldenEnd),
      },
      {
        key: 'civ-e',
        group: 'civ',
        titleKey: 'timeline.seg.civE',
        color: '#60a5fa',
        style: segStyle(ss, civE, '#60a5fa'),
        startLabel: fmt(sunData.sunset),
        endLabel: fmt(sunData.civilEnd),
        duration: durationSec(sunData.sunset, sunData.civilEnd),
      },
      {
        key: 'naut-e',
        group: 'naut',
        titleKey: 'timeline.seg.nautE',
        color: '#1d4ed8',
        style: segStyle(civE, nautE, '#1d4ed8'),
        startLabel: fmt(sunData.civilEnd),
        endLabel: fmt(sunData.nauticalEnd),
        duration: durationSec(sunData.civilEnd, sunData.nauticalEnd),
      },
      {
        key: 'astro-e',
        group: 'astro',
        titleKey: 'timeline.seg.astroE',
        color: '#172554',
        style: segStyle(nautE, astroE, '#172554'),
        startLabel: fmt(sunData.nauticalEnd),
        endLabel: fmt(sunData.astroEnd),
        duration: durationSec(sunData.nauticalEnd, sunData.astroEnd),
      },
      {
        key: 'night-e',
        group: 'night',
        titleKey: 'timeline.seg.nightE',
        color: '#070b18',
        style: segStyle(astroE ?? 1440, 1440, '#070b18'),
        startLabel: fmt(sunData.astroEnd),
        endLabel: '24:00',
        duration: astroE != null ? Math.max(0, (1440 - astroE) * 60) : null,
      },
    ];
    return list.filter((s) => s.style);
  }, [sunData, lightWindows, timezone, locale]);

  const activeSeg = segments.find((s) => s.key === selectedKey);
  const activeGroup = activeSeg?.group || (BAND_GROUPS.some((g) => g.key === selectedKey) ? selectedKey : null);
  const groupSegments = activeGroup ? segments.filter((s) => s.group === activeGroup) : [];

  const nowPct = Math.max(0, Math.min(100, (nowMinutes / 1440) * 100));
  const nowText = `${t('common.now')}: ${minutesToHHMM(nowMinutes)}`;

  return (
    <div>
      {isToday && (
        <div className="timeline-now-row">
          <span
            className="timeline-now-badge"
            style={{ left: `${Math.max(11, Math.min(89, nowPct))}%` }}
          >
            {nowText}
          </span>
        </div>
      )}
      <div className="timeline-track">
        {segments.map((s) => {
          const isHighlighted =
            s.key === selectedKey || (activeGroup === s.group && !activeSeg);
          const title = t(s.titleKey);
          return (
            <button
              key={s.key}
              type="button"
              className={`timeline-seg-btn ${isHighlighted ? 'selected' : ''}`}
              style={s.style}
              onClick={() => setSelectedKey(s.key)}
              aria-label={title}
              title={`${title}: ${s.startLabel} – ${s.endLabel}`}
            />
          );
        })}
        {isToday && (
          <div
            className="timeline-now"
            style={{ left: `${nowPct}%` }}
            title={nowText}
          />
        )}
      </div>

      <div className="timeline-hours">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>24:00</span>
      </div>

      <div className="legend-grid">
        {BAND_GROUPS.map((g) => {
          const isActive = activeGroup === g.key;
          return (
            <button
              key={g.key}
              type="button"
              className={`legend-chip ${isActive ? 'active' : ''}`}
              onClick={() => setSelectedKey(g.key)}
            >
              <i
                className="legend-dot"
                style={{ background: g.color, border: g.border || 'none' }}
              />
              {t(g.labelKey)}
            </button>
          );
        })}
      </div>

      {groupSegments.length > 0 && (
        <div className="timeline-detail-card">
          {groupSegments.map((seg) => (
            <div
              key={seg.key}
              className={`timeline-detail-row ${activeSeg?.key === seg.key ? 'active' : ''}`}
              onClick={() => setSelectedKey(seg.key)}
            >
              <div className="timeline-detail-head">
                <span className="legend-dot" style={{ background: seg.color, border: seg.group === 'night' ? '1px solid #334155' : 'none' }} />
                <span className="timeline-detail-title">{t(seg.titleKey)}</span>
              </div>
              <div className="timeline-detail-metrics">
                <div>
                  <span className="td-label">{t('timeline.start')}</span>
                  <span className="td-val">{seg.startLabel}</span>
                </div>
                <div>
                  <span className="td-label">{t('timeline.end')}</span>
                  <span className="td-val">{seg.endLabel}</span>
                </div>
                <div>
                  <span className="td-label">{t('timeline.duration')}</span>
                  <span className="td-val accent">{formatDurationHMS(seg.duration)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
