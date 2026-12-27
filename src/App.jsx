import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import pkg from '../package.json';
import {
  Sun,
  Moon,
  MapPin,
  Settings,
  Star,
  Navigation,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Search,
  Trash2,
  Cloud,
  Eye,
  Thermometer,
  Wind,
  Bell,
  RefreshCw,
  Sunrise,
  Sunset,
  Sparkles,
  Coffee,
} from 'lucide-react';

import {
  fetchSunData,
  fetchMoonData,
  fetchWeatherAndTimezone,
  fetchSolsticeExtremes,
  fetchSurroundingDays,
  reverseGeocode,
  searchLocations,
  deriveLightWindows,
} from './services/astronomyApi';
import {
  toISODate,
  addDays,
  formatPolishDate,
  formatTimeInZone,
  getMinutesInZone,
  translateMoonPhase,
  moonPhaseEmoji,
  describeWeatherCode,
  skyObservationRating,
  formatCoords,
  formatDayMonth,
} from './utils/formatters';
import { NOTIFICATION_EVENTS, syncScheduledNotifications } from './utils/notifications';
import {
  I18nProvider,
  useI18n,
  SUPPORTED_LANGUAGES,
  detectSystemLanguage,
  isSupportedLang,
} from './i18n/index.jsx';

import HorizonSkyView from './components/HorizonSkyView';
import DayTimeline24h from './components/DayTimeline24h';
import DayLengthPanel from './components/DayLengthPanel';
import MiniMap from './components/MiniMap';
import OptionSheet from './components/OptionSheet';
import SolnyxIcon from './components/SolnyxIcon';
import IosInstallBanner from './components/IosInstallBanner';
import { SupportLinksList, SupportModal } from './components/SupportSheet';
import { shouldShowSupportLinks } from './config/support';
import EclipsesPanel, { LunarEventVisualSvg, SolarEclipseSvg } from './components/EclipsesPanel';
import { getEventsNearSelectedDate, formatKm } from './services/eclipsesEngine';

const APP_VERSION = pkg.version || '1.0.0';

const DEFAULT_LOCATION = {
  id: 'default-waw',
  name: 'Warszawa',
  region: 'Mazowieckie, Polska',
  lat: 52.2297,
  lng: 21.0122,
};

const STORAGE_KEYS = {
  favorites: 'dzien_favorites_v1',
  settings: 'dzien_settings_v1',
  lastLocation: 'dzien_last_loc_v1',
};

const DEFAULT_SETTINGS = {
  theme: 'dark',
  language: null,
  rangeDays: 3,
  notificationsEnabled: false,
  notificationOffset: 15,
  notificationEvents: {
    astroBegin: false,
    sunrise: true,
    morningGolden: false,
    eveningGolden: true,
    sunset: true,
    astroEnd: false,
  },
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function AppContent({ settings, setSettings }) {
  const { lang, locale, setLang, t } = useI18n();

  const [activeTab, setActiveTab] = useState('today');
  const [eventsSubTab, setEventsSubTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(() => toISODate(new Date()));
  const [location, setLocation] = useState(() => loadJson(STORAGE_KEYS.lastLocation, DEFAULT_LOCATION));
  const [favorites, setFavorites] = useState(() => loadJson(STORAGE_KEYS.favorites, []));

  const [sunData, setSunData] = useState(null);
  const [yesterdaySun, setYesterdaySun] = useState(null);
  const [moonData, setMoonData] = useState(null);
  const [weather, setWeather] = useState(null);
  const [solstices, setSolstices] = useState(null);
  const [surroundingDays, setSurroundingDays] = useState([]);

  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [notifStatus, setNotifStatus] = useState('');

  const [nowMinutes, setNowMinutes] = useState(() => getMinutesInZone(new Date().toISOString(), undefined) ?? 0);
  const [supportOpen, setSupportOpen] = useState(false);
  const dateInputRef = useRef(null);
  const prevLangRef = useRef(lang);
  const showSupport = shouldShowSupportLinks();

  const todayISO = useMemo(() => toISODate(new Date()), []);
  const isToday = selectedDate === todayISO;
  const timezone = weather?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const lightWindows = useMemo(() => deriveLightWindows(sunData), [sunData]);
  const nearDateEvents = useMemo(
    () => getEventsNearSelectedDate(location.lat, location.lng, selectedDate, timezone),
    [location.lat, location.lng, selectedDate, timezone],
  );

  // Apply theme & HTML lang attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', settings.theme === 'light' ? '#f1f5f9' : '#070c18');
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Refresh active location name immediately when language changes
  useEffect(() => {
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;
    reverseGeocode(location.lat, location.lng, lang).then((geo) => {
      if (geo?.name) {
        setLocation((prev) => ({ ...prev, name: geo.name, region: geo.region }));
      }
    });
  }, [lang, location.lat, location.lng]);

  // Persist favorites & last location
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.lastLocation, JSON.stringify(location));
  }, [location]);

  // Keep live "now" marker updated every 30s
  useEffect(() => {
    const updateNow = () => {
      setNowMinutes(getMinutesInZone(new Date().toISOString(), timezone) ?? 0);
    };
    updateNow();
    const timer = setInterval(updateNow, 30000);
    return () => clearInterval(timer);
  }, [timezone]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const year = Number(selectedDate.slice(0, 4));
    const yesterdayISO = addDays(selectedDate, -1);

    try {
      const wxPromise = fetchWeatherAndTimezone(location.lat, location.lng).catch(() => null);
      const sunPromise = fetchSunData(location.lat, location.lng, selectedDate);
      const yestPromise = fetchSunData(location.lat, location.lng, yesterdayISO).catch(() => null);
      const solPromise = fetchSolsticeExtremes(location.lat, location.lng, year).catch(() => null);
      const rangePromise = fetchSurroundingDays(location.lat, location.lng, selectedDate, settings.rangeDays).catch(() => []);

      const [wx, sun, yest, sol, range] = await Promise.all([
        wxPromise,
        sunPromise,
        yestPromise,
        solPromise,
        rangePromise,
      ]);

      setWeather(wx);
      setSunData(sun);
      setYesterdaySun(yest);
      setSolstices(sol);
      setSurroundingDays(range);

      const offsetHours = wx?.utcOffsetSeconds != null ? wx.utcOffsetSeconds / 3600 : -new Date().getTimezoneOffset() / 60;
      const moon = await fetchMoonData(location.lat, location.lng, selectedDate, offsetHours).catch(() => null);
      setMoonData(moon);
    } catch (err) {
      setError(`${t('error.api')} (${err.message || err})`);
    } finally {
      setLoading(false);
    }
  }, [location.lat, location.lng, selectedDate, settings.rangeDays, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isToday || !sunData) return;
    syncScheduledNotifications({
      enabled: settings.notificationsEnabled,
      offsetMinutes: settings.notificationOffset,
      enabledEvents: settings.notificationEvents,
      sunData,
      lightWindows,
      locationName: location.name,
      t,
    }).then((res) => {
      if (res.platform === 'web') {
        setNotifStatus(settings.notificationsEnabled ? t('settings.notifWebNote') : '');
      } else if (res.denied) {
        setNotifStatus(t('settings.notifDenied'));
      } else if (settings.notificationsEnabled) {
        setNotifStatus(t('settings.notifScheduled', { n: res.scheduled }));
      } else {
        setNotifStatus(t('settings.notifOff'));
      }
    });
  }, [settings.notificationsEnabled, settings.notificationOffset, settings.notificationEvents, sunData, lightWindows, isToday, location.name, t]);

  const locateByGPS = useCallback(async () => {
    setGpsLoading(true);
    setError(null);
    try {
      let lat;
      let lng;
      if (Capacitor.isNativePlatform()) {
        const perm = await Geolocation.requestPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          throw new Error(t('error.gpsPermission'));
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 12000 });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else if (navigator.geolocation) {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else {
        throw new Error(t('error.gpsUnsupported'));
      }

      const geo = await reverseGeocode(lat, lng, lang);
      setLocation({
        id: `gps-${lat.toFixed(4)}-${lng.toFixed(4)}`,
        name: geo.name,
        region: geo.region,
        lat,
        lng,
      });
    } catch (err) {
      setError(`${t('error.gpsFailed')} ${err.message || ''}`.trim());
    } finally {
      setGpsLoading(false);
    }
  }, [lang, t]);

  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEYS.lastLocation)) {
      locateByGPS();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePickOnMap = async (lat, lng) => {
    const geo = await reverseGeocode(lat, lng, lang);
    setLocation({
      id: `map-${lat.toFixed(4)}-${lng.toFixed(4)}`,
      name: geo.name,
      region: geo.region,
      lat,
      lng,
    });
  };

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const results = await searchLocations(searchQuery, lang);
      setSearchResults(results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const isFavorite = favorites.some(
    (f) => Math.abs(f.lat - location.lat) < 0.005 && Math.abs(f.lng - location.lng) < 0.005,
  );

  const toggleFavorite = () => {
    if (isFavorite) {
      setFavorites((prev) =>
        prev.filter((f) => !(Math.abs(f.lat - location.lat) < 0.005 && Math.abs(f.lng - location.lng) < 0.005)),
      );
    } else {
      setFavorites((prev) => [
        {
          id: `fav-${Date.now()}`,
          name: location.name,
          region: location.region,
          lat: location.lat,
          lng: location.lng,
        },
        ...prev,
      ]);
    }
  };

  const obsRating = skyObservationRating(weather?.cloudCover, weather?.visibility, t);
  const fmtTime = (iso) => formatTimeInZone(iso, timezone, false, locale);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon" style={{ background: '#091224', padding: 2 }}>
            <SolnyxIcon size={28} />
          </div>
          <div>
            <h1 className="brand-title">Solnyx</h1>
            <p className="brand-sub">{location.name}{location.region ? ` · ${location.region.split(',')[0]}` : ''}</p>
          </div>
        </div>
        <div className="header-actions">
          {showSupport && (
            <button
              className="icon-btn support-btn"
              onClick={() => setSupportOpen(true)}
              title={t('support.buttonAria')}
              aria-label={t('support.buttonAria')}
            >
              <Coffee size={16} />
            </button>
          )}
          <button
            className={`icon-btn ${isFavorite ? 'active' : ''}`}
            onClick={toggleFavorite}
            title={isFavorite ? t('common.favRemove') : t('common.favAdd')}
          >
            <Star size={17} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button className="icon-btn" onClick={locateByGPS} disabled={gpsLoading} title={t('common.useGps')}>
            <Navigation size={17} className={gpsLoading ? 'spin' : ''} />
          </button>
          <button className="icon-btn" onClick={loadData} disabled={loading} title={t('common.refresh')}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </header>

      <IosInstallBanner />

      {error && <div className="error-banner">{error}</div>}

      {(activeTab === 'today' || (activeTab === 'events' && eventsSubTab === 'daily')) && (
        <div className="card date-bar">
          <button className="icon-btn" onClick={() => setSelectedDate((d) => addDays(d, -1))} title={t('common.prevDay')}>
            <ChevronLeft size={18} />
          </button>
          <div className="date-center">
            <div className="date-label">{formatPolishDate(selectedDate, locale)}</div>
            <div className="date-actions">
              <button
                className={`pill-btn ${isToday ? 'active' : ''}`}
                onClick={() => setSelectedDate(todayISO)}
              >
                {t('common.today')}
              </button>
              <button
                className="pill-btn"
                onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
              >
                <Calendar size={11} style={{ verticalAlign: -1, marginRight: 3 }} />
                {t('common.calendar')}
              </button>
              <input
                ref={dateInputRef}
                type="date"
                className="date-input"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              />
            </div>
          </div>
          <button className="icon-btn" onClick={() => setSelectedDate((d) => addDays(d, 1))} title={t('common.nextDay')}>
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {loading && !sunData && !(activeTab === 'events' && eventsSubTab === 'special') && (
        <div className="card loading-box">
          <RefreshCw size={22} className="spin" style={{ marginBottom: 8 }} />
          <div>{t('common.loading')}</div>
        </div>
      )}

      {/* TAB 1: TODAY */}
      {activeTab === 'today' && sunData && (
        <>
          <div className="card">
            <div className="hero-location">
              <div>
                <h2 className="loc-name">{location.name}</h2>
                <div className="loc-meta">{formatCoords(location.lat, location.lng)} · {timezone}</div>
              </div>
              {weather && (
                <span className={`badge ${obsRating.tone}`}>
                  <Cloud size={12} />
                  {weather.cloudCover != null ? `${weather.cloudCover}%` : '—'}
                </span>
              )}
            </div>

            <HorizonSkyView
              sunData={sunData}
              moonData={moonData}
              timezone={timezone}
              selectedDate={selectedDate}
              lat={location.lat}
              lng={location.lng}
              utcOffsetSeconds={weather?.utcOffsetSeconds ?? -new Date().getTimezoneOffset() * 60}
              isToday={isToday}
              nowMinutes={nowMinutes}
              theme={settings.theme}
              locationName={location.name}
            />
          </div>

          <div className="card">
            <div className="card-title">
              <span className="card-title-left">
                <Sparkles size={15} color="var(--accent)" />
                {t('timeline.title')}
              </span>
              <span className="muted" style={{ fontSize: '0.72rem' }}>{t('timeline.hint')}</span>
            </div>
            <DayTimeline24h
              sunData={sunData}
              lightWindows={lightWindows}
              timezone={timezone}
              isToday={isToday}
              nowMinutes={nowMinutes}
            />
          </div>

          <DayLengthPanel
            sunData={sunData}
            yesterdaySun={yesterdaySun}
            solstices={solstices}
            surroundingDays={surroundingDays}
            rangeDays={settings.rangeDays}
            onChangeRangeDays={(n) => setSettings((s) => ({ ...s, rangeDays: n }))}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        </>
      )}

      {/* TAB 2: EVENTS */}
      {activeTab === 'events' && (
        <>
          <div className="segmented-toggle" style={{ marginBottom: 12 }}>
            <button
              type="button"
              className={`seg-btn ${eventsSubTab === 'daily' ? 'active' : ''}`}
              onClick={() => setEventsSubTab('daily')}
            >
              {t('events.subDaily')}
            </button>
            <button
              type="button"
              className={`seg-btn ${eventsSubTab === 'special' ? 'active' : ''}`}
              onClick={() => setEventsSubTab('special')}
            >
              {t('events.subSpecial')}
            </button>
          </div>

          {eventsSubTab === 'special' && (
            <EclipsesPanel
              lat={location.lat}
              lng={location.lng}
              locationName={location.name}
              timezone={timezone}
              theme={settings.theme}
            />
          )}

          {eventsSubTab === 'daily' && sunData && (
            <>
              {nearDateEvents.activeEvents.map((ev, idx) => {
                const whenLabel =
                  ev.dayDiff === 0
                    ? t('events.whenToday')
                    : ev.dayDiff === 1
                      ? t('events.whenTomorrow')
                      : t('events.whenYesterday');
                const isSolar = ev.category === 'solar';
                return (
                  <div
                    key={`act-${ev.type}-${ev.eventIso}-${idx}`}
                    className="special-event-banner active"
                    onClick={() => setEventsSubTab('special')}
                  >
                    <div className="lunar-mini-thumb">
                      {isSolar ? (
                        <SolarEclipseSvg
                          kind={ev.kind}
                          obscurationPct={ev.obscurationPct}
                          uid={`daily-act-${idx}`}
                          mini
                        />
                      ) : (
                        <LunarEventVisualSvg event={ev} uid={`daily-act-${idx}`} mini />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 }}>
                        <span className="badge good">{whenLabel}</span>
                        {isSolar && <span className="badge mid">{ev.obscurationPct}%</span>}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{t(ev.titleKey)}</div>
                      <div className="muted" style={{ fontSize: '0.71rem' }}>
                        {fmtTime(ev.date.toISOString())} · {formatKm(ev.moonMetrics.distanceKm, locale)}
                      </div>
                    </div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--sun-bright)', whiteSpace: 'nowrap' }}>
                      {t('common.seeArrow')}
                    </span>
                  </div>
                );
              })}

              {nearDateEvents.upcomingSoonEvents.map((ev, idx) => (
                <div
                  key={`soon-${ev.type}-${ev.eventIso}-${idx}`}
                  className="special-event-banner soon"
                  onClick={() => setEventsSubTab('special')}
                  style={{ padding: '8px 12px' }}
                >
                  <Sparkles size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0, fontSize: '0.78rem' }}>
                    <strong>{t('events.upcomingIn', { days: ev.dayDiff })}</strong> {t(ev.titleKey)}{' '}
                    <span className="muted">({formatDayMonth(ev.eventIso, locale)})</span>
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                    {t('common.detailsArrow')}
                  </span>
                </div>
              ))}

              <div className="card">
                <div className="card-title">
                  <span className="card-title-left">
                    <Sunrise size={16} color="var(--sun-bright)" />
                    {t('events.twilightTitle')}
                  </span>
                </div>
                <div className="twilight-table">
                  {[
                    { color: '#172554', label: t('events.twilightAstro'), sub: t('events.twilightAstroSub'), am: sunData.astroBegin, pm: sunData.astroEnd },
                    { color: '#1d4ed8', label: t('events.twilightNaut'), sub: t('events.twilightNautSub'), am: sunData.nauticalBegin, pm: sunData.nauticalEnd },
                    { color: '#60a5fa', label: t('events.twilightCiv'), sub: t('events.twilightCivSub'), am: sunData.civilBegin, pm: sunData.civilEnd },
                    { color: '#fde047', label: t('events.twilightSun'), sub: t('events.twilightSunSub'), am: sunData.sunrise, pm: sunData.sunset },
                    { color: '#f59e0b', label: t('events.twilightGold'), sub: t('events.twilightGoldSub'), am: lightWindows?.morningGoldenBegin, pm: lightWindows?.eveningGoldenBegin },
                    { color: '#fb923c', label: t('events.twilightNoon'), sub: t('events.twilightNoonSub'), am: sunData.solarNoon, pm: null },
                  ].map((row) => (
                    <div key={row.label} className="twilight-row">
                      <span style={{ width: 9, height: 9, borderRadius: 3, background: row.color, display: 'inline-block' }} />
                      <div>
                        <div style={{ fontWeight: 600 }}>{row.label}</div>
                        <span className="twilight-label-sub">{row.sub}</span>
                      </div>
                      <div className="twilight-time" style={{ color: 'var(--accent)' }}>
                        {row.am ? fmtTime(row.am) : '—'}
                      </div>
                      <div className="twilight-time" style={{ color: 'var(--sun-bright)' }}>
                        {row.pm ? fmtTime(row.pm) : ''}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="muted" style={{ fontSize: '0.68rem', marginTop: 8 }}>
                  {t('events.twilightFootnote')}
                </div>
              </div>

              <div className="card">
                <div className="card-title">
                  <span className="card-title-left">
                    <Moon size={16} color="var(--moon)" />
                    {t('events.moonCard')}
                  </span>
                  {moonData?.illumination && (
                    <span className="badge neutral">{t('events.illumination')} {moonData.illumination}</span>
                  )}
                </div>
                {moonData ? (
                  <>
                    <div className="moon-hero">
                      <div className="moon-emoji">{moonPhaseEmoji(moonData.currentPhase)}</div>
                      <div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                          {translateMoonPhase(moonData.currentPhase, lang)}
                        </div>
                        {moonData.closestPhase && (
                          <div className="muted" style={{ fontSize: '0.78rem' }}>
                            {t('events.closestPhase')} {translateMoonPhase(moonData.closestPhase.phase, lang)} ({formatDayMonth(moonData.closestPhase.date, locale)} · {moonData.closestPhase.time})
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="hero-stats">
                      <div className="stat-box">
                        <div className="stat-label">{t('sky.rise')}</div>
                        <div className="stat-value moon">{moonData.moonrise || '—'}</div>
                      </div>
                      <div className="stat-box">
                        <div className="stat-label">{t('sky.culmination')}</div>
                        <div className="stat-value moon">{moonData.upperTransit || '—'}</div>
                      </div>
                      <div className="stat-box">
                        <div className="stat-label">{t('sky.set')}</div>
                        <div className="stat-value moon">{moonData.moonset || '—'}</div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="muted" style={{ fontSize: '0.82rem' }}>{t('events.noMoonData')}</div>
                )}
              </div>

              <div className="card">
                <div className="card-title">
                  <span className="card-title-left">
                    <Cloud size={16} color="var(--accent)" />
                    {t('events.weatherCard')}
                  </span>
                  <span className={`badge ${obsRating.tone}`}>{obsRating.label}</span>
                </div>
                {weather ? (
                  <>
                    <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 10 }}>
                      {describeWeatherCode(weather.weatherCode, lang)}
                    </div>
                    <div className="weather-grid">
                      <div className="stat-box">
                        <div className="stat-label"><Thermometer size={11} style={{ verticalAlign: -1 }} /> {t('events.temp')}</div>
                        <div className="stat-value">{weather.temperature != null ? `${weather.temperature}°C` : '—'}</div>
                      </div>
                      <div className="stat-box">
                        <div className="stat-label"><Cloud size={11} style={{ verticalAlign: -1 }} /> {t('events.clouds')}</div>
                        <div className="stat-value accent">{weather.cloudCover != null ? `${weather.cloudCover}%` : '—'}</div>
                      </div>
                      <div className="stat-box">
                        <div className="stat-label"><Eye size={11} style={{ verticalAlign: -1 }} /> {t('events.visibility')}</div>
                        <div className="stat-value">{weather.visibility != null ? `${(weather.visibility / 1000).toFixed(1)} km` : '—'}</div>
                      </div>
                      <div className="stat-box">
                        <div className="stat-label"><Wind size={11} style={{ verticalAlign: -1 }} /> {t('events.wind')}</div>
                        <div className="stat-value">{weather.windSpeed != null ? `${weather.windSpeed} km/h` : '—'}</div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="muted" style={{ fontSize: '0.82rem' }}>{t('events.noWeatherData')}</div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 3: MAP */}
      {activeTab === 'map' && (
        <>
          <div className="card">
            <div className="card-title">
              <span className="card-title-left">
                <MapPin size={16} color="var(--sun-bright)" />
                {t('map.title')}
              </span>
              <button className="secondary-btn" onClick={locateByGPS} disabled={gpsLoading} style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                <Navigation size={13} className={gpsLoading ? 'spin' : ''} />
                {t('map.myGps')}
              </button>
            </div>

            <form className="search-row" onSubmit={handleSearch}>
              <input
                type="text"
                className="text-input"
                placeholder={t('map.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="primary-btn" disabled={searching}>
                <Search size={15} />
              </button>
            </form>

            {searchResults.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                {searchResults.map((r) => (
                  <div
                    key={r.id}
                    className="list-item"
                    onClick={() => {
                      setLocation(r);
                      setSearchResults([]);
                      setSearchQuery('');
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{r.name}</div>
                      <div className="muted" style={{ fontSize: '0.74rem' }}>{r.region}</div>
                    </div>
                    <span className="dim" style={{ fontSize: '0.72rem' }}>{t('common.choose')}</span>
                  </div>
                ))}
              </div>
            )}

            <MiniMap
              lat={location.lat}
              lng={location.lng}
              theme={settings.theme}
              locationName={location.name}
              onPickLocation={handlePickOnMap}
            />
            <div className="muted" style={{ fontSize: '0.72rem', marginTop: 6 }}>
              {t('map.tapHint')}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{location.name}</div>
                <div className="dim" style={{ fontSize: '0.72rem' }}>{formatCoords(location.lat, location.lng)}</div>
              </div>
              <button className={isFavorite ? 'secondary-btn' : 'primary-btn'} onClick={toggleFavorite}>
                <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
                {isFavorite ? t('common.inFavorites') : t('common.save')}
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span className="card-title-left">
                <Star size={16} color="var(--sun-bright)" />
                {t('map.favoritesTitle')} ({favorites.length})
              </span>
            </div>
            {favorites.length === 0 ? (
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                {t('map.favoritesEmpty')}
              </div>
            ) : (
              favorites.map((fav) => {
                const active = Math.abs(fav.lat - location.lat) < 0.005 && Math.abs(fav.lng - location.lng) < 0.005;
                return (
                  <div
                    key={fav.id}
                    className={`list-item ${active ? 'active' : ''}`}
                    onClick={() => setLocation(fav)}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{fav.name}</div>
                      <div className="muted" style={{ fontSize: '0.72rem' }}>
                        {fav.region ? `${fav.region} · ` : ''}{formatCoords(fav.lat, fav.lng)}
                      </div>
                    </div>
                    <button
                      className="icon-btn"
                      style={{ width: 32, height: 32 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFavorites((prev) => prev.filter((item) => item.id !== fav.id));
                      }}
                      title={t('common.delete')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* TAB 4: SETTINGS */}
      {activeTab === 'settings' && (
        <>
          <div className="card">
            <div className="card-title">
              <span className="card-title-left">
                <Settings size={16} color="var(--accent)" />
                {t('settings.title')}
              </span>
            </div>
            <div className="switch-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t('settings.language')}</div>
                <div className="muted" style={{ fontSize: '0.74rem' }}>{t('settings.languageSub')}</div>
              </div>
              <OptionSheet
                title={t('settings.language')}
                value={lang}
                columns={2}
                options={SUPPORTED_LANGUAGES.map((l) => ({
                  value: l.code,
                  label: l.label,
                  icon: l.flag,
                }))}
                onChange={(code) => setLang(code)}
              />
            </div>
            <div className="switch-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t('settings.lightMode')}</div>
                <div className="muted" style={{ fontSize: '0.74rem' }}>{t('settings.lightModeSub')}</div>
              </div>
              <button
                className={`toggle ${settings.theme === 'light' ? 'on' : ''}`}
                onClick={() => setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))}
              >
                <span className="toggle-knob" />
              </button>
            </div>
            <div className="switch-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t('settings.rangeTitle')}</div>
                <div className="muted" style={{ fontSize: '0.74rem' }}>{t('settings.rangeSub')}</div>
              </div>
              <OptionSheet
                title={t('settings.rangeTitle')}
                value={settings.rangeDays}
                columns={2}
                options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({
                  value: n,
                  label: `±${n} ${n === 1 ? t('daylen.dayOne') : t('daylen.dayMany')}`,
                }))}
                onChange={(n) => setSettings((s) => ({ ...s, rangeDays: Number(n) }))}
              />
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span className="card-title-left">
                <Bell size={16} color="var(--sun-bright)" />
                {t('settings.notifTitle')}
              </span>
            </div>
            <div className="switch-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t('settings.notifEnable')}</div>
                <div className="muted" style={{ fontSize: '0.74rem' }}>{t('settings.notifEnableSub')}</div>
              </div>
              <button
                className={`toggle ${settings.notificationsEnabled ? 'on' : ''}`}
                onClick={() => setSettings((s) => ({ ...s, notificationsEnabled: !s.notificationsEnabled }))}
              >
                <span className="toggle-knob" />
              </button>
            </div>
            <div className="switch-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t('settings.notifOffset')}</div>
                <div className="muted" style={{ fontSize: '0.74rem' }}>{t('settings.notifOffsetSub')}</div>
              </div>
              <OptionSheet
                title={t('settings.notifOffset')}
                value={settings.notificationOffset}
                columns={1}
                options={[0, 5, 10, 15, 30, 45, 60].map((m) => ({
                  value: m,
                  label: m === 0 ? t('settings.notifAtEvent') : t('settings.notifMinBefore', { m }),
                }))}
                onChange={(m) => setSettings((s) => ({ ...s, notificationOffset: Number(m) }))}
              />
            </div>

            {NOTIFICATION_EVENTS.map((evt) => (
              <div className="switch-row" key={evt.key}>
                <span style={{ fontSize: '0.84rem' }}>{t(evt.labelKey)}</span>
                <button
                  className={`toggle ${settings.notificationEvents?.[evt.key] ? 'on' : ''}`}
                  onClick={() =>
                    setSettings((s) => ({
                      ...s,
                      notificationEvents: {
                        ...s.notificationEvents,
                        [evt.key]: !s.notificationEvents?.[evt.key],
                      },
                    }))
                  }
                >
                  <span className="toggle-knob" />
                </button>
              </div>
            ))}

            {notifStatus && (
              <div className="muted" style={{ fontSize: '0.74rem', marginTop: 8 }}>{notifStatus}</div>
            )}
          </div>

          {showSupport && (
            <div className="card">
              <div className="card-title">
                <span className="card-title-left">
                  <Coffee size={16} color="var(--sun-bright)" />
                  {t('support.title')}
                </span>
              </div>
              <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 10, lineHeight: 1.45 }}>
                {t('support.subtitle')}
              </div>
              <SupportLinksList />
              <div className="support-note">{t('support.note')}</div>
            </div>
          )}

          <div className="card">
            <div className="card-title">
              <span className="card-title-left">{t('settings.sourcesTitle')}</span>
            </div>
            <div className="muted" style={{ fontSize: '0.76rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div>• api.sunrise-sunset.org</div>
              <div>• aa.usno.navy.mil (USNO)</div>
              <div>• open-meteo.com</div>
              <div>• bigdatacloud.net &amp; Open-Meteo Geocoding</div>
              <div>• OpenStreetMap (Leaflet)</div>
              <div>• astronomy-engine</div>
            </div>
          </div>

          <div className="app-version-footer">
            <span>Solnyx v{APP_VERSION} · {Capacitor.isNativePlatform() ? 'Android' : 'Web (PWA)'}</span>
            <span aria-hidden="true">·</span>
            <a
              href={`https://jott2004pl.github.io/solnyx/privacy-policy.html#${lang}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('settings.privacyPolicy')}
            </a>
          </div>
        </>
      )}

      <SupportModal open={supportOpen} onClose={() => setSupportOpen(false)} />

      <nav className="bottom-nav">
        <button className={`nav-item ${activeTab === 'today' ? 'active' : ''}`} onClick={() => setActiveTab('today')}>
          <Sun size={20} />
          <span>{t('nav.today')}</span>
        </button>
        <button className={`nav-item ${activeTab === 'events' ? 'active' : ''}`} onClick={() => setActiveTab('events')}>
          <Sunset size={20} />
          <span>{t('nav.events')}</span>
        </button>
        <button className={`nav-item ${activeTab === 'map' ? 'active' : ''}`} onClick={() => setActiveTab('map')}>
          <MapPin size={20} />
          <span>{t('nav.map')}</span>
        </button>
        <button className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
          <Settings size={20} />
          <span>{t('nav.settings')}</span>
        </button>
      </nav>
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState(() => {
    const saved = loadJson(STORAGE_KEYS.settings, {});
    const initialLang = isSupportedLang(saved?.language) ? saved.language : detectSystemLanguage();
    return { ...DEFAULT_SETTINGS, ...saved, language: initialLang };
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }, [settings]);

  const handleChangeLang = useCallback((code) => {
    if (!isSupportedLang(code)) return;
    setSettings((s) => ({ ...s, language: code }));
  }, []);

  return (
    <I18nProvider lang={settings.language} onChangeLang={handleChangeLang}>
      <AppContent settings={settings} setSettings={setSettings} />
    </I18nProvider>
  );
}
