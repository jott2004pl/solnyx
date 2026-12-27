import { useState } from 'react';
import { Clock, TrendingUp, TrendingDown } from 'lucide-react';
import {
  formatDurationHMS,
  formatDurationReadable,
  formatSignedDelta,
  formatDayMonth,
  formatShortDate,
} from '../utils/formatters';
import { useI18n } from '../i18n/index.jsx';
import OptionSheet from './OptionSheet';

export default function DayLengthPanel({
  sunData,
  yesterdaySun,
  solstices,
  surroundingDays,
  rangeDays,
  onChangeRangeDays,
  selectedDate,
  onSelectDate,
}) {
  const { t, lang, locale } = useI18n();
  const [barScale, setBarScale] = useState('24h');
  const dayLen = sunData?.dayLength;
  const deltaYesterday =
    dayLen != null && yesterdaySun?.dayLength != null ? dayLen - yesterdaySun.dayLength : null;

  const diffShortest =
    dayLen != null && solstices?.shortest?.dayLength != null
      ? dayLen - solstices.shortest.dayLength
      : null;

  const diffLongest =
    dayLen != null && solstices?.longest?.dayLength != null
      ? dayLen - solstices.longest.dayLength
      : null;

  const yearRatio =
    dayLen != null && solstices?.shortest?.dayLength != null && solstices?.longest?.dayLength != null
      ? Math.max(
          0,
          Math.min(
            1,
            (dayLen - solstices.shortest.dayLength) /
              Math.max(1, solstices.longest.dayLength - solstices.shortest.dayLength),
          ),
        )
      : 0.5;

  const maxAbsDiff = Math.max(
    1,
    ...surroundingDays.map((d) =>
      dayLen != null && d.dayLength != null ? Math.abs(d.dayLength - dayLen) : 0,
    ),
  );

  return (
    <div className="card">
      <div className="card-title">
        <span className="card-title-left">
          <Clock size={16} color="var(--sun-bright)" />
          {t('daylen.title')}
        </span>
        {deltaYesterday != null && (
          <span className={`badge ${deltaYesterday >= 0 ? 'good' : 'mid'}`}>
            {deltaYesterday >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {formatSignedDelta(deltaYesterday, lang)} {t('daylen.vsYesterday')}
          </span>
        )}
      </div>

      <div className="day-length-big">{formatDurationHMS(dayLen)}</div>
      <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
        {t('daylen.subtitle')}
      </div>

      <div className="compare-grid">
        <div className="compare-box">
          <div className="compare-title">{t('daylen.longerThanShortest')}</div>
          <div className="compare-val" style={{ color: diffShortest > 0 ? 'var(--good)' : 'var(--text)' }}>
            {diffShortest != null ? formatDurationReadable(Math.max(0, diffShortest), lang) : '—'}
          </div>
          {solstices?.shortest && (
            <div className="compare-sub">
              {formatDayMonth(solstices.shortest.date, locale)} · {formatDurationHMS(solstices.shortest.dayLength)}
            </div>
          )}
        </div>
        <div className="compare-box">
          <div className="compare-title">{t('daylen.shorterThanLongest')}</div>
          <div className="compare-val" style={{ color: diffLongest < 0 ? 'var(--mid)' : 'var(--good)' }}>
            {diffLongest != null ? formatDurationReadable(Math.max(0, Math.abs(diffLongest)), lang) : '—'}
          </div>
          {solstices?.longest && (
            <div className="compare-sub">
              {formatDayMonth(solstices.longest.date, locale)} · {formatDurationHMS(solstices.longest.dayLength)}
            </div>
          )}
        </div>
      </div>

      {solstices && (
        <div className="year-bar-wrap">
          <div className="year-bar-labels">
            <span>{t('daylen.shortest')} ({formatDurationHMS(solstices.shortest.dayLength)})</span>
            <span>{Math.round(yearRatio * 100)}%</span>
            <span>{t('daylen.longest')} ({formatDurationHMS(solstices.longest.dayLength)})</span>
          </div>
          <div className="year-bar-track">
            <div className="year-bar-thumb" style={{ left: `${yearRatio * 100}%` }} />
          </div>
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        <div className="card-title" style={{ marginBottom: 6 }}>
          <span style={{ fontSize: '0.82rem' }}>{t('daylen.surrounding')}</span>
          <div className="range-controls">
            <span className="muted" style={{ fontSize: '0.72rem' }}>{t('daylen.range')}</span>
            <OptionSheet
              compact
              title={t('daylen.surrounding')}
              value={rangeDays}
              columns={2}
              options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({
                value: n,
                label: `±${n} ${n === 1 ? t('daylen.dayOne') : t('daylen.dayMany')}`,
              }))}
              onChange={(n) => onChangeRangeDays(Number(n))}
            />
          </div>
        </div>

        <div className="segmented-toggle compact">
          <button
            type="button"
            className={`seg-btn ${barScale === '24h' ? 'active' : ''}`}
            onClick={() => setBarScale('24h')}
          >
            {t('daylen.scale24h')}
          </button>
          <button
            type="button"
            className={`seg-btn ${barScale === 'diff' ? 'active' : ''}`}
            onClick={() => setBarScale('diff')}
          >
            {t('daylen.scaleDiff')}
          </button>
        </div>
        <div className="scale-hint">
          {barScale === '24h' ? t('daylen.hint24h') : t('daylen.hintDiff')}
        </div>

        <div className="days-list">
          {surroundingDays.map((item) => {
            const isSelected = item.date === selectedDate;
            const diffFromSelected =
              dayLen != null && item.dayLength != null ? item.dayLength - dayLen : null;
            const pct24h =
              item.dayLength != null ? Math.max(0, Math.min(100, (item.dayLength / 86400) * 100)) : 0;
            const halfPct =
              diffFromSelected != null && diffFromSelected !== 0
                ? Math.min(50, Math.max(4, (Math.abs(diffFromSelected) / maxAbsDiff) * 50))
                : 0;
            return (
              <div
                key={item.date}
                className={`day-row ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectDate(item.date)}
              >
                <span style={{ fontWeight: isSelected ? 700 : 500 }}>
                  {formatShortDate(item.date, locale)}
                </span>
                <div className="day-row-bar">
                  {barScale === '24h' ? (
                    <>
                      <div className="day-row-fill" style={{ width: `${pct24h}%` }} />
                      <span className="day-row-mid-tick" title="12 h" />
                    </>
                  ) : (
                    <>
                      {diffFromSelected != null && diffFromSelected > 0 && (
                        <div
                          className="day-row-diff-fill pos"
                          style={{ left: '50%', width: `${halfPct}%` }}
                        />
                      )}
                      {diffFromSelected != null && diffFromSelected < 0 && (
                        <div
                          className="day-row-diff-fill neg"
                          style={{ left: `${50 - halfPct}%`, width: `${halfPct}%` }}
                        />
                      )}
                      {(diffFromSelected == null || diffFromSelected === 0) && (
                        <span className="day-row-zero-dot" />
                      )}
                      <span className="day-row-mid-tick" />
                    </>
                  )}
                </div>
                <span style={{ textAlign: 'right', fontWeight: isSelected ? 700 : 500 }}>
                  {formatDurationHMS(item.dayLength)}
                </span>
                <span
                  style={{
                    textAlign: 'right',
                    color:
                      isSelected
                        ? 'var(--sun-bright)'
                        : diffFromSelected > 0
                          ? 'var(--good)'
                          : diffFromSelected < 0
                            ? 'var(--mid)'
                            : 'var(--text-dim)',
                  }}
                >
                  {isSelected
                    ? t('common.selected')
                    : diffFromSelected != null
                      ? formatSignedDelta(diffFromSelected, lang, true)
                      : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
