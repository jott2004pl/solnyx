import { useState } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';

export default function OptionSheet({
  title,
  value,
  options,
  onChange,
  columns = 1,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((opt) => opt.value === value) || options[0];

  const handleSelect = (nextValue) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className={`sheet-trigger ${compact ? 'compact' : ''}`}
        onClick={() => setOpen(true)}
      >
        {current?.icon && <span className="sheet-icon">{current.icon}</span>}
        <span className="sheet-trigger-label">{current?.label ?? ''}</span>
        <ChevronDown size={compact ? 12 : 14} style={{ flexShrink: 0, opacity: 0.7 }} />
      </button>

      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="card-title" style={{ marginBottom: 12 }}>
              <span className="card-title-left" style={{ fontSize: '0.96rem' }}>{title}</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className={`sheet-options ${columns === 2 ? 'cols-2' : ''}`}>
              {options.map((opt) => {
                const isActive = opt.value === value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    className={`sheet-option ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelect(opt.value)}
                  >
                    <span className="sheet-option-main">
                      {opt.icon && <span className="sheet-icon">{opt.icon}</span>}
                      <span className="sheet-option-text">
                        <span>{opt.label}</span>
                        {opt.sub && <small className="sheet-option-sub">{opt.sub}</small>}
                      </span>
                    </span>
                    {isActive && <Check size={15} style={{ flexShrink: 0 }} />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
