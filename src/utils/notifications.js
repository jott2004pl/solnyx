import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export const NOTIFICATION_EVENTS = [
  { key: 'astroBegin', labelKey: 'notif.evt.astroBegin', baseId: 101 },
  { key: 'sunrise', labelKey: 'notif.evt.sunrise', baseId: 102 },
  { key: 'morningGolden', labelKey: 'notif.evt.morningGolden', baseId: 103 },
  { key: 'eveningGolden', labelKey: 'notif.evt.eveningGolden', baseId: 104 },
  { key: 'sunset', labelKey: 'notif.evt.sunset', baseId: 105 },
  { key: 'astroEnd', labelKey: 'notif.evt.astroEnd', baseId: 106 },
];

export async function ensureNotificationPermission() {
  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') return true;
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    }
    return false;
  }
  const status = await LocalNotifications.checkPermissions();
  if (status.display === 'granted') return true;
  const req = await LocalNotifications.requestPermissions();
  return req.display === 'granted';
}

export async function syncScheduledNotifications({
  enabled,
  offsetMinutes,
  enabledEvents,
  sunData,
  lightWindows,
  locationName,
  t,
}) {
  if (!Capacitor.isNativePlatform()) {
    return { scheduled: 0, platform: 'web' };
  }

  const tr = (key, vars) => (typeof t === 'function' ? t(key, vars) : key);

  try {
    const ids = NOTIFICATION_EVENTS.map((e) => ({ id: e.baseId }));
    await LocalNotifications.cancel({ notifications: ids });

    if (!enabled || !sunData) {
      return { scheduled: 0, platform: 'native' };
    }

    const granted = await ensureNotificationPermission();
    if (!granted) {
      return { scheduled: 0, platform: 'native', denied: true };
    }

    const timeMap = {
      astroBegin: sunData.astroBegin,
      sunrise: sunData.sunrise,
      morningGolden: lightWindows?.morningGoldenBegin,
      eveningGolden: lightWindows?.eveningGoldenBegin,
      sunset: sunData.sunset,
      astroEnd: sunData.astroEnd,
    };

    const now = Date.now();
    const loc = locationName || tr('notif.defaultLoc');
    const notifications = [];

    for (const evt of NOTIFICATION_EVENTS) {
      if (!enabledEvents?.[evt.key]) continue;
      const iso = timeMap[evt.key];
      if (!iso) continue;
      const eventTime = new Date(iso).getTime();
      const triggerAt = eventTime - offsetMinutes * 60000;
      if (triggerAt <= now + 5000) continue;

      notifications.push({
        id: evt.baseId,
        title: `Solnyx · ${tr(evt.labelKey)}`,
        body:
          offsetMinutes > 0
            ? tr('notif.bodyAhead', { m: offsetMinutes, loc })
            : tr('notif.bodyNow', { loc }),
        schedule: { at: new Date(triggerAt) },
        sound: undefined,
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    return { scheduled: notifications.length, platform: 'native' };
  } catch (err) {
    console.warn('Notification sync failed:', err);
    return { scheduled: 0, platform: 'native', error: String(err) };
  }
}
