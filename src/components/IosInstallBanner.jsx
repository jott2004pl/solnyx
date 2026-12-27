import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share, X } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';

const DISMISS_KEY = 'solnyx_ios_install_dismissed';

function shouldShowIosInstallBanner() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return false;
  try {
    if (localStorage.getItem(DISMISS_KEY) === '1') return false;
  } catch {
    // ignore storage errors
  }
  const ua = navigator.userAgent || '';
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;

  const isStandalone =
    navigator.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true;
  return !isStandalone;
}

export default function IosInstallBanner() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(shouldShowIosInstallBanner);

  if (!visible) return null;

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  return (
    <div className="ios-install-banner" role="note">
      <div className="ios-install-icon" aria-hidden="true">
        <Share size={16} />
      </div>
      <div className="ios-install-text">
        <div className="ios-install-title">{t('pwa.iosTitle')}</div>
        <div className="ios-install-body">{t('pwa.iosBody')}</div>
      </div>
      <button
        type="button"
        className="ios-install-close"
        onClick={handleDismiss}
        aria-label={t('common.collapse')}
      >
        <X size={15} />
      </button>
    </div>
  );
}
