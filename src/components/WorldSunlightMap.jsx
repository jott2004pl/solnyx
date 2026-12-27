import { useEffect, useMemo, useRef } from 'react';
import * as Astronomy from 'astronomy-engine';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { WORLD_LAND_PATH } from '../data/worldLand';
import { minutesToHHMM } from '../utils/formatters';
import { useI18n } from '../i18n/index.jsx';

const MAP_W = 360;
const MAP_H = 180;
const DEG2RAD = Math.PI / 180;

// Precomputed trig lookup tables for fast per-pixel solar altitude shading
const SIN_LAT = new Float32Array(MAP_H);
const COS_LAT = new Float32Array(MAP_H);
const LNG_RAD = new Float32Array(MAP_W);

for (let y = 0; y < MAP_H; y += 1) {
  const lat = (89.5 - y) * DEG2RAD;
  SIN_LAT[y] = Math.sin(lat);
  COS_LAT[y] = Math.cos(lat);
}
for (let x = 0; x < MAP_W; x += 1) {
  LNG_RAD[x] = (x + 0.5 - 180) * DEG2RAD;
}

const OBSERVER = new Astronomy.Observer(0, 0, 0);

function wrapLng(deg) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function computeSubpoints(dateObj) {
  const gast = Astronomy.SiderealTime(dateObj);
  const sunEq = Astronomy.Equator(Astronomy.Body.Sun, dateObj, OBSERVER, true, true);
  const moonEq = Astronomy.Equator(Astronomy.Body.Moon, dateObj, OBSERVER, true, true);
  return {
    sunLat: sunEq.dec,
    sunLng: wrapLng((sunEq.ra - gast) * 15),
    moonLat: moonEq.dec,
    moonLng: wrapLng((moonEq.ra - gast) * 15),
  };
}

function dateFromLocalSelection(isoDate, minutes, utcOffsetSeconds = 0) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - utcOffsetSeconds * 1000 + minutes * 60000;
  return new Date(utcMs);
}

// Twilight & night band RGBA stops (from dark night up to civil twilight)
const SHADE_PALETTES = {
  dark: {
    night: [2, 6, 20, 204],
    astro: [8, 17, 46, 172],
    naut: [15, 31, 74, 134],
    civil: [30, 58, 138, 86],
    glow: [251, 191, 36, 52],
    term: [251, 146, 60, 72],
  },
  light: {
    night: [15, 23, 42, 168],
    astro: [20, 34, 68, 132],
    naut: [30, 58, 138, 96],
    civil: [59, 130, 246, 58],
    glow: [245, 158, 11, 44],
    term: [245, 158, 11, 66],
  },
};

function renderTerminatorCanvas(canvas, sunLatDeg, sunLngDeg, theme) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(MAP_W, MAP_H);
  const data = img.data;
  const pal = theme === 'light' ? SHADE_PALETTES.light : SHADE_PALETTES.dark;

  const sunLat = sunLatDeg * DEG2RAD;
  const sunLng = sunLngDeg * DEG2RAD;
  const sinSunLat = Math.sin(sunLat);
  const cosSunLat = Math.cos(sunLat);

  // Precompute cos(lng - sunLng) once per column
  const cosDLng = new Float32Array(MAP_W);
  for (let x = 0; x < MAP_W; x += 1) {
    cosDLng[x] = Math.cos(LNG_RAD[x] - sunLng);
  }

  let ptr = 0;
  for (let y = 0; y < MAP_H; y += 1) {
    const sLat = SIN_LAT[y] * sinSunLat;
    const cLat = COS_LAT[y] * cosSunLat;
    for (let x = 0; x < MAP_W; x += 1) {
      const sinAlt = Math.max(-1, Math.min(1, sLat + cLat * cosDLng[x]));
      const altDeg = Math.asin(sinAlt) / DEG2RAD;

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (altDeg < 0.7) {
        if (altDeg <= -18.5) {
          [r, g, b, a] = pal.night;
        } else if (altDeg <= -12.5) {
          const t = smoothstep(-18.5, -17.3, altDeg);
          r = lerp(pal.night[0], pal.astro[0], t);
          g = lerp(pal.night[1], pal.astro[1], t);
          b = lerp(pal.night[2], pal.astro[2], t);
          a = lerp(pal.night[3], pal.astro[3], t);
        } else if (altDeg <= -6.5) {
          const t = smoothstep(-12.5, -11.3, altDeg);
          r = lerp(pal.astro[0], pal.naut[0], t);
          g = lerp(pal.astro[1], pal.naut[1], t);
          b = lerp(pal.astro[2], pal.naut[2], t);
          a = lerp(pal.astro[3], pal.naut[3], t);
        } else if (altDeg <= -0.7) {
          const t = smoothstep(-6.5, -5.3, altDeg);
          r = lerp(pal.naut[0], pal.civil[0], t);
          g = lerp(pal.naut[1], pal.civil[1], t);
          b = lerp(pal.naut[2], pal.civil[2], t);
          a = lerp(pal.naut[3], pal.civil[3], t);
        } else {
          // Smooth golden fade across the sunrise/sunset horizon seam
          const t = smoothstep(-0.7, 0.7, altDeg);
          r = lerp(pal.civil[0], 0, t);
          g = lerp(pal.civil[1], 0, t);
          b = lerp(pal.civil[2], 0, t);
          a = lerp(pal.civil[3], 0, t);
        }
      }

      // Soft golden edge along the solar terminator (-1° .. +1.2°)
      if (altDeg > -1.4 && altDeg < 1.6) {
        const bell = 1 - Math.abs(altDeg - 0.1) / 1.5;
        const seam = bell > 0 ? bell * bell : 0;
        const ta = pal.term[3] * seam;
        if (ta > 1) {
          const blend = ta / (ta + a + 1e-5);
          r = lerp(r, pal.term[0], blend);
          g = lerp(g, pal.term[1], blend);
          b = lerp(b, pal.term[2], blend);
          a = Math.min(255, a + ta * (1 - a / 255));
        }
      }

      // Subtle sunlit highlight near subsolar point (alt > 42°)
      if (altDeg > 42) {
        const glow = smoothstep(42, 90, altDeg);
        r = pal.glow[0];
        g = pal.glow[1];
        b = pal.glow[2];
        a = pal.glow[3] * glow;
      }

      data[ptr] = r;
      data[ptr + 1] = g;
      data[ptr + 2] = b;
      data[ptr + 3] = a;
      ptr += 4;
    }
  }

  ctx.putImageData(img, 0, 0);
}

function project(lat, lng) {
  return {
    x: Math.max(0, Math.min(MAP_W, lng + 180)),
    y: Math.max(0, Math.min(MAP_H, 90 - lat)),
  };
}

export function WorldSunlightControls({
  displayMinutes,
  isLive,
  isPlaying,
  onChangeMinutes,
  onTogglePlay,
  onResetNow,
}) {
  const { t } = useI18n();
  const timeLabel = minutesToHHMM(displayMinutes);

  return (
    <div className="world-controls">
      <button
        type="button"
        className={`world-ctrl-btn ${isPlaying ? 'active' : ''}`}
        onClick={onTogglePlay}
        title={isPlaying ? t('sky.worldPause') : t('sky.worldPlay')}
        aria-label={isPlaying ? t('sky.worldPause') : t('sky.worldPlay')}
      >
        {isPlaying ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: 1 }} />}
      </button>

      <div className="world-slider-wrap">
        <input
          type="range"
          className="world-slider"
          min={0}
          max={1435}
          step={5}
          value={Math.max(0, Math.min(1435, Math.round(displayMinutes / 5) * 5))}
          onChange={(e) => onChangeMinutes(Number(e.target.value))}
          aria-label={timeLabel}
        />
        <span className="world-time-readout">{timeLabel}</span>
      </div>

      <button
        type="button"
        className={`world-now-btn ${isLive && !isPlaying ? 'active' : ''}`}
        onClick={onResetNow}
      >
        <RotateCcw size={11} />
        <span>{t('common.now')}</span>
      </button>
    </div>
  );
}

export function WorldSunlightLegend() {
  const { t } = useI18n();
  return (
    <div className="world-legend">
      <span className="legend-item">
        <i className="legend-dot world-sw-day" />
        {t('sky.worldDay')}
      </span>
      <span className="legend-item">
        <i className="legend-dot world-sw-civil" />
        {t('sky.worldCivil')}
      </span>
      <span className="legend-item">
        <i className="legend-dot world-sw-naut" />
        {t('sky.worldNautical')}
      </span>
      <span className="legend-item">
        <i className="legend-dot world-sw-astro" />
        {t('sky.worldAstro')}
      </span>
      <span className="legend-item">
        <i className="legend-dot world-sw-night" />
        {t('sky.worldNight')}
      </span>
      <span className="legend-item">
        <i className="legend-dot" style={{ background: '#fde047', borderRadius: '50%' }} />
        {t('sky.worldSunZenith')}
      </span>
      <span className="legend-item">
        <i className="legend-dot" style={{ background: '#cbd5e1', borderRadius: '50%', border: '1px solid #475569' }} />
        {t('sky.worldMoonZenith')}
      </span>
      <span className="legend-item">
        <i className="legend-dot" style={{ background: '#38bdf8', borderRadius: '50%', boxShadow: '0 0 0 2px rgba(56,189,248,0.28)' }} />
        {t('sky.worldYourLoc')}
      </span>
    </div>
  );
}

export default function WorldSunlightMap({
  selectedDate,
  displayMinutes,
  utcOffsetSeconds = 0,
  lat,
  lng,
  locationName,
  theme = 'dark',
  expanded = false,
}) {
  const canvasRef = useRef(null);

  const subpoints = useMemo(() => {
    const dt = dateFromLocalSelection(selectedDate, displayMinutes, utcOffsetSeconds);
    return computeSubpoints(dt);
  }, [selectedDate, displayMinutes, utcOffsetSeconds]);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderTerminatorCanvas(canvasRef.current, subpoints.sunLat, subpoints.sunLng, theme);
  }, [subpoints.sunLat, subpoints.sunLng, theme]);

  const sunPt = project(subpoints.sunLat, subpoints.sunLng);
  const moonPt = project(subpoints.moonLat, subpoints.moonLng);
  const locPt = project(lat, lng);

  return (
    <div className={`world-map-wrap ${expanded ? 'expanded' : ''}`}>
      {/* Base layer: ocean, graticule & land polygons */}
      <svg
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="world-map-layer"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <rect x="0" y="0" width={MAP_W} height={MAP_H} fill="var(--world-ocean)" />
        {/* Lat/Lng graticule */}
        {[30, 60, 90, 120, 150].map((y) => (
          <line
            key={`lat-${y}`}
            x1="0"
            y1={y}
            x2={MAP_W}
            y2={y}
            stroke="var(--world-graticule)"
            strokeWidth={y === 90 ? '0.6' : '0.35'}
            strokeDasharray={y === 90 ? '3 2' : '2 3'}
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
            strokeWidth={x === 180 ? '0.55' : '0.35'}
            strokeDasharray="2 3"
          />
        ))}
        <path d={WORLD_LAND_PATH} fill="var(--world-land)" />
      </svg>

      {/* Middle layer: pixel-exact solar terminator & twilight zones */}
      <canvas
        ref={canvasRef}
        width={MAP_W}
        height={MAP_H}
        className="world-map-canvas"
      />

      {/* Top layer: crisp coastlines, subsolar/sublunar points & user location */}
      <svg
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="world-map-layer"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={locationName || 'World sunlight map'}
      >
        <path
          d={WORLD_LAND_PATH}
          fill="none"
          stroke="var(--world-coast)"
          strokeWidth="0.45"
          strokeLinejoin="round"
        />

        {/* Subsolar point (Sun zenith) */}
        <g transform={`translate(${sunPt.x}, ${sunPt.y})`}>
          <circle r="11" fill="rgba(253, 224, 71, 0.22)" />
          <circle r="6.5" fill="rgba(251, 191, 36, 0.35)" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((ang) => (
            <line
              key={ang}
              x1={Math.cos(ang * DEG2RAD) * 4.4}
              y1={Math.sin(ang * DEG2RAD) * 4.4}
              x2={Math.cos(ang * DEG2RAD) * 6.4}
              y2={Math.sin(ang * DEG2RAD) * 6.4}
              stroke="#fde047"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          ))}
          <circle r="3.4" fill="#fde047" stroke="#92400e" strokeWidth="0.7" />
        </g>

        {/* Sublunar point (Moon zenith) */}
        <g transform={`translate(${moonPt.x}, ${moonPt.y})`}>
          <circle r="7.5" fill="rgba(226, 232, 240, 0.22)" />
          <circle r="3.6" fill="#e2e8f0" stroke="#1e293b" strokeWidth="0.8" />
          <circle cx="1.2" cy="-0.4" r="2.6" fill="#475569" opacity="0.55" />
        </g>

        {/* User location marker */}
        <g transform={`translate(${locPt.x}, ${locPt.y})`}>
          <circle r="6.8" fill="rgba(56, 189, 248, 0.28)" />
          <circle r="3.1" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.2" />
        </g>
      </svg>
    </div>
  );
}
