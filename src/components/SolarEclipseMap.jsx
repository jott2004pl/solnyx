import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { WORLD_LAND_PATH } from '../data/worldLand';
import { computeSolarEclipseMapData } from '../services/eclipsesEngine';
import { fetchCountriesAlongPath } from '../services/astronomyApi';
import { formatTimeInZone } from '../utils/formatters';
import { useI18n } from '../i18n/index.jsx';

const MAP_W = 360;
const MAP_H = 180;
const WORLD_BOX = { x: 0, y: 0, w: 360, h: 180 };

function buildObsOffscreenCanvas(gridW, gridH, maxObs, theme) {
  const off = document.createElement('canvas');
  off.width = gridW;
  off.height = gridH;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const img = ctx.createImageData(gridW, gridH);
  const data = img.data;
  const isLight = theme === 'light';

  for (let i = 0; i < maxObs.length; i += 1) {
    const obs = maxObs[i];
    if (obs <= 0.01) continue;
    const p = i * 4;
    if (obs >= 0.8) {
      data[p] = isLight ? 220 : 239;
      data[p + 1] = isLight ? 38 : 68;
      data[p + 2] = isLight ? 38 : 68;
      data[p + 3] = isLight ? 168 : 178;
    } else if (obs >= 0.5) {
      data[p] = 249;
      data[p + 1] = 115;
      data[p + 2] = 22;
      data[p + 3] = isLight ? 128 : 132;
    } else {
      data[p] = isLight ? 245 : 251;
      data[p + 1] = isLight ? 158 : 191;
      data[p + 2] = isLight ? 11 : 36;
      data[p + 3] = isLight ? 86 : 82;
    }
  }
  ctx.putImageData(img, 0, 0);
  return off;
}

function EclipseMapGraphic({ mapData, eclipseKind, userLat, userLng, box, theme, expanded = false }) {
  const canvasRef = useRef(null);
  const sc = box.w / MAP_W;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const off = buildObsOffscreenCanvas(mapData.gridW, mapData.gridH, mapData.maxObs, theme);
    ctx.clearRect(0, 0, MAP_W, MAP_H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const sx = (box.x / MAP_W) * mapData.gridW;
    const sy = (box.y / MAP_H) * mapData.gridH;
    const sw = (box.w / MAP_W) * mapData.gridW;
    const sh = (box.h / MAP_H) * mapData.gridH;
    ctx.drawImage(off, sx, sy, sw, sh, 0, 0, MAP_W, MAP_H);
  }, [mapData, box, theme]);

  const peakX = mapData.peakLng + 180;
  const peakY = 90 - mapData.peakLat;
  const userX = userLng + 180;
  const userY = 90 - userLat;

  const isTotal = eclipseKind === 'total';
  const pathGlowColor = isTotal ? 'rgba(239, 68, 68, 0.82)' : 'rgba(249, 115, 22, 0.86)';
  const pathCoreColor = isTotal ? '#fde047' : '#fef08a';

  return (
    <div className={`world-map-wrap ${expanded ? 'expanded' : ''}`}>
      {/* Base SVG: ocean, graticule, land */}
      <svg
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        className="world-map-layer"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="var(--world-ocean)" />
        {[30, 60, 90, 120, 150].map((y) => (
          <line
            key={`lat-${y}`}
            x1="0"
            y1={y}
            x2={MAP_W}
            y2={y}
            stroke="var(--world-graticule)"
            strokeWidth={(y === 90 ? 0.6 : 0.35) * sc}
            strokeDasharray={`${2.5 * sc} ${2 * sc}`}
          />
        ))}
        {[60, 120, 180, 240, 300].map((x) => (
          <line
            key={`lng-${x}`}
            x1={x}
            y1="0"
            x2={x}
            y2={MAP_H}
            stroke="var(--world-graticule)"
            strokeWidth={(x === 180 ? 0.55 : 0.35) * sc}
            strokeDasharray={`${2 * sc} ${2.5 * sc}`}
          />
        ))}
        <path d={WORLD_LAND_PATH} fill="var(--world-land)" />
      </svg>

      {/* Middle Canvas: smooth eclipse obscuration zones */}
      <canvas
        ref={canvasRef}
        width={MAP_W}
        height={MAP_H}
        className="world-map-canvas"
      />

      {/* Top SVG: coastlines, central totality/annularity path, peak & user markers */}
      <svg
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        className="world-map-layer"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          d={WORLD_LAND_PATH}
          fill="none"
          stroke="var(--world-coast)"
          strokeWidth={0.48 * sc}
          strokeLinejoin="round"
        />

        {mapData.centralPathSegments.map((seg, idx) => {
          const d = seg
            .map((pt, i) => `${i === 0 ? 'M' : 'L'}${(pt.lng + 180).toFixed(1)},${(90 - pt.lat).toFixed(1)}`)
            .join(' ');
          return (
            <g key={`path-${idx}`}>
              <path
                d={d}
                fill="none"
                stroke={pathGlowColor}
                strokeWidth={4.2 * sc}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={d}
                fill="none"
                stroke={pathCoreColor}
                strokeWidth={1.35 * sc}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {/* Maximum eclipse point */}
        <g transform={`translate(${peakX}, ${peakY})`}>
          <circle r={6.8 * sc} fill="rgba(253, 224, 71, 0.25)" />
          <path
            d={`M0,${-4.6 * sc} L${1.3 * sc},${-1.3 * sc} L${4.6 * sc},0 L${1.3 * sc},${1.3 * sc} L0,${4.6 * sc} L${-1.3 * sc},${1.3 * sc} L${-4.6 * sc},0 L${-1.3 * sc},${-1.3 * sc} Z`}
            fill="#fde047"
            stroke={isTotal ? '#991b1b' : '#9a3412'}
            strokeWidth={0.9 * sc}
          />
        </g>

        {/* User location marker */}
        <g transform={`translate(${userX}, ${userY})`}>
          <circle r={6.2 * sc} fill="rgba(56, 189, 248, 0.3)" />
          <circle r={2.8 * sc} fill="#38bdf8" stroke="#ffffff" strokeWidth={1.1 * sc} />
        </g>
      </svg>
    </div>
  );
}

export default function SolarEclipseMap({ eclipse, userLat, userLng, timezone, theme = 'dark' }) {
  const { t, lang, locale } = useI18n();
  const [viewMode, setViewMode] = useState('zoom');
  const [modalOpen, setModalOpen] = useState(false);
  const [pathCountries, setPathCountries] = useState([]);

  const mapData = useMemo(
    () =>
      computeSolarEclipseMapData(
        eclipse.peakDate,
        eclipse.kind,
        eclipse.latitude,
        eclipse.longitude,
      ),
    [eclipse.peakDate, eclipse.kind, eclipse.latitude, eclipse.longitude],
  );

  useEffect(() => {
    let active = true;
    const isCentral = eclipse.kind === 'total' || eclipse.kind === 'annular';
    if (!isCentral || !mapData.pathSamples?.length) {
      setPathCountries([]);
      return undefined;
    }
    const cacheId = eclipse.peakDate.toISOString().slice(0, 10);
    fetchCountriesAlongPath(mapData.pathSamples, lang, cacheId).then((list) => {
      if (active) setPathCountries(list);
    });
    return () => {
      active = false;
    };
  }, [eclipse.kind, eclipse.peakDate, mapData.pathSamples, lang]);

  const activeBox = viewMode === 'zoom' ? mapData.bbox : WORLD_BOX;
  const isTotal = eclipse.kind === 'total';
  const isCentral = isTotal || eclipse.kind === 'annular';

  const fmtTime = (dt) => (dt ? formatTimeInZone(dt.toISOString(), timezone, false, locale) : '—');

  const renderLegend = () => (
    <div className="world-legend" style={{ marginTop: 7 }}>
      {isCentral && (
        <span className="legend-item">
          <i
            className="legend-dot"
            style={{
              background: isTotal ? '#ef4444' : '#f97316',
              border: '1px solid #fde047',
              width: 12,
              height: 4,
              borderRadius: 2,
            }}
          />
          {isTotal ? t('eclipses.mapPathTotal') : t('eclipses.mapPathAnnular')}
        </span>
      )}
      <span className="legend-item">
        <i className="legend-dot" style={{ background: 'rgba(251, 191, 36, 0.72)' }} />
        {t('eclipses.mapPartialAny')}
      </span>
      <span className="legend-item">
        <i className="legend-dot" style={{ background: 'rgba(249, 115, 22, 0.85)' }} />
        {t('eclipses.mapPartial50')}
      </span>
      <span className="legend-item">
        <i className="legend-dot" style={{ background: 'rgba(239, 68, 68, 0.9)' }} />
        {t('eclipses.mapPartial80')}
      </span>
      <span className="legend-item">
        <i className="legend-dot" style={{ background: '#fde047', border: '1px solid #991b1b', borderRadius: '50%' }} />
        {t('eclipses.mapPeakPoint')}
      </span>
      <span className="legend-item">
        <i className="legend-dot" style={{ background: '#38bdf8', borderRadius: '50%', boxShadow: '0 0 0 2px rgba(56,189,248,0.28)' }} />
        {t('sky.worldYourLoc')}
      </span>
    </div>
  );

  const renderToggle = () => (
    <div className="segmented-toggle compact" style={{ marginBottom: 6, marginTop: 0 }}>
      <button
        type="button"
        className={`seg-btn ${viewMode === 'zoom' ? 'active' : ''}`}
        onClick={() => setViewMode('zoom')}
      >
        {t('eclipses.mapZoom')}
      </button>
      <button
        type="button"
        className={`seg-btn ${viewMode === 'world' ? 'active' : ''}`}
        onClick={() => setViewMode('world')}
      >
        {t('eclipses.mapWorld')}
      </button>
    </div>
  );

  const renderTimes = () => (
    <div className="eclipse-times-row" style={{ marginTop: 8 }}>
      <div className="stat-box" style={{ padding: '6px 5px' }}>
        <div className="stat-label">{t('eclipses.begin')}</div>
        <div className="stat-value moon" style={{ fontSize: '0.84rem' }}>{fmtTime(mapData.globalBegin)}</div>
      </div>
      <div className="stat-box" style={{ padding: '6px 5px' }}>
        <div className="stat-label">{t('eclipses.peak')}</div>
        <div className="stat-value sun" style={{ fontSize: '0.84rem' }}>{fmtTime(eclipse.peakDate)}</div>
      </div>
      <div className="stat-box" style={{ padding: '6px 5px' }}>
        <div className="stat-label">{t('eclipses.end')}</div>
        <div className="stat-value moon" style={{ fontSize: '0.84rem' }}>{fmtTime(mapData.globalEnd)}</div>
      </div>
    </div>
  );

  return (
    <div className="eclipse-map-section" onClick={(e) => e.stopPropagation()}>
      {renderToggle()}

      <div className="sky-chart-frame" style={{ padding: 2 }}>
        <button
          type="button"
          className="chart-zoom-btn"
          onClick={() => setModalOpen(true)}
          title={t('sky.zoom')}
          aria-label={t('sky.zoom')}
        >
          <Maximize2 size={14} />
        </button>
        <EclipseMapGraphic
          mapData={mapData}
          eclipseKind={eclipse.kind}
          userLat={userLat}
          userLng={userLng}
          box={activeBox}
          theme={theme}
        />
      </div>

      {renderLegend()}
      {renderTimes()}

      {pathCountries.length > 0 && (
        <div className="eclipse-path-countries">
          <strong>{t('eclipses.mapPathCountries')}</strong> {pathCountries.join(' · ')}
        </div>
      )}

      {modalOpen && (
        <div className="chart-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="chart-modal" onClick={(e) => e.stopPropagation()}>
            <div className="card-title" style={{ marginBottom: 10 }}>
              <span className="card-title-left">{t('eclipses.mapZoomTitle')}</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            {renderToggle()}
            <div className="sky-chart-frame" style={{ padding: 2 }}>
              <EclipseMapGraphic
                mapData={mapData}
                eclipseKind={eclipse.kind}
                userLat={userLat}
                userLng={userLng}
                box={activeBox}
                theme={theme}
                expanded
              />
            </div>
            {renderLegend()}
            {renderTimes()}
            {pathCountries.length > 0 && (
              <div className="eclipse-path-countries">
                <strong>{t('eclipses.mapPathCountries')}</strong> {pathCountries.join(' · ')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
