import { Capacitor } from '@capacitor/core';

export const SUPPORT_LINKS = {
  buycoffee: 'https://buycoffee.to/jott2004',
  kofi: 'https://ko-fi.com/jott2004',
};

// One-line toggle in case Google Play review ever asks to hide external support links on Android
export const SHOW_EXTERNAL_SUPPORT_ON_ANDROID = true;

export function shouldShowSupportLinks() {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    return SHOW_EXTERNAL_SUPPORT_ON_ANDROID;
  }
  return true;
}
