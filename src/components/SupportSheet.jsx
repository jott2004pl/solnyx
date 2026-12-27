import { Coffee, Heart, ExternalLink, X } from 'lucide-react';
import { SUPPORT_LINKS } from '../config/support';
import { useI18n } from '../i18n/index.jsx';

export function SupportLinksList() {
  const { t, lang } = useI18n();

  const buyCoffeeItem = {
    key: 'buycoffee',
    href: SUPPORT_LINKS.buycoffee,
    label: 'BuyCoffee.to',
    sub: t('support.buycoffeeSub'),
    Icon: Coffee,
  };

  const kofiItem = {
    key: 'kofi',
    href: SUPPORT_LINKS.kofi,
    label: 'Ko-fi',
    sub: t('support.kofiSub'),
    Icon: Heart,
  };

  // Polish users see BuyCoffee.to (BLIK) first; international users see Ko-fi first
  const items = lang === 'pl' ? [buyCoffeeItem, kofiItem] : [kofiItem, buyCoffeeItem];

  return (
    <div className="support-links-grid">
      {items.map((item, idx) => {
        const Icon = item.Icon;
        return (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`support-link-btn ${idx === 0 ? 'primary' : ''}`}
          >
            <span className="support-link-icon" aria-hidden="true">
              <Icon size={17} />
            </span>
            <span className="support-link-meta">
              <span className="support-link-title">{item.label}</span>
              <span className="support-link-sub">{item.sub}</span>
            </span>
            <ExternalLink size={14} className="support-link-ext" />
          </a>
        );
      })}
    </div>
  );
}

export function SupportModal({ open, onClose }) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="card-title" style={{ marginBottom: 8 }}>
          <span className="card-title-left" style={{ fontSize: '0.98rem' }}>
            <Coffee size={17} color="var(--sun-bright)" />
            {t('support.title')}
          </span>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 32, height: 32 }}
            onClick={onClose}
            aria-label={t('common.collapse')}
          >
            <X size={16} />
          </button>
        </div>
        <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 12, lineHeight: 1.45 }}>
          {t('support.subtitle')}
        </div>
        <SupportLinksList />
        <div className="support-note">{t('support.note')}</div>
      </div>
    </div>
  );
}
