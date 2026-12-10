import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { IonIcon } from '@ionic/react';
import {
  checkmarkOutline,
  chevronDownOutline,
  closeCircleOutline,
  searchOutline,
} from 'ionicons/icons';

export interface Select2Option {
  value: string;
  label: string;
  sublabel?: string;
  keywords?: string;
  disabled?: boolean;
}

interface Select2FieldProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  options: Select2Option[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  allowClear?: boolean;
  required?: boolean;
  onChange: (value: string) => void;
}

export const Select2Field: React.FC<Select2FieldProps> = ({
  id,
  label,
  ariaLabel,
  value,
  options,
  placeholder = '-- Pilih --',
  searchPlaceholder = 'Cari pilihan...',
  emptyText = 'Pilihan tidak ditemukan.',
  disabled = false,
  allowClear = false,
  required = false,
  onChange,
}) => {
  const autoId = useId();
  const fieldId = id || `select2-${autoId}`;
  const listboxId = `${fieldId}-listbox`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return options;
    return options.filter((opt) => {
      const haystack = `${opt.label} ${opt.sublabel || ''} ${opt.keywords || ''} ${opt.value}`.toLowerCase();
      return haystack.includes(trimmed);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);

    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setHighlightedIdx(-1);
      return;
    }
    const idx = filteredOptions.findIndex((opt) => opt.value === value && !opt.disabled);
    setHighlightedIdx(idx >= 0 ? idx : filteredOptions.findIndex((opt) => !opt.disabled));
  }, [open, filteredOptions, value]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => !prev);
  };

  const handleSelect = (opt: Select2Option) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    onChange('');
    setOpen(false);
  };

  const handleKeyNavigation = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!disabled) setOpen(true);
      }
      return;
    }

    if (filteredOptions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => {
        const next = prev + 1;
        return next >= filteredOptions.length ? 0 : next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => {
        const next = prev - 1;
        return next < 0 ? filteredOptions.length - 1 : next;
      });
    } else if (e.key === 'Enter') {
      const target = filteredOptions[highlightedIdx];
      if (target && !target.disabled) {
        e.preventDefault();
        handleSelect(target);
      }
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      {label && (
        <label
          htmlFor={fieldId}
          style={{
            display: 'block',
            fontSize: '12px',
            fontWeight: 700,
            color: '#1E293B',
            marginBottom: '6px',
          }}
        >
          {label}
          {required && <span style={{ color: '#B90101', marginLeft: '3px' }}>*</span>}
        </label>
      )}

      <button
        id={fieldId}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel || label || placeholder}
        disabled={disabled}
        onClick={handleToggle}
        onKeyDown={handleKeyNavigation}
        style={{
          width: '100%',
          minHeight: '46px',
          padding: '10px 12px',
          borderRadius: '12px',
          border: open ? '1.5px solid #B90101' : '1px solid #CBD5E1',
          boxShadow: open ? '0 0 0 3px rgba(185, 1, 1, 0.12)' : 'none',
          background: disabled ? '#F1F5F9' : '#FFFFFF',
          color: selectedOption ? '#0F172A' : '#64748B',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        <span
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: '13.5px',
              fontWeight: selectedOption ? 600 : 400,
              color: selectedOption ? '#0F172A' : '#64748B',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.sublabel && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '2px 7px',
                borderRadius: '999px',
                background: '#FEF2F2',
                color: '#B90101',
                border: '1px solid #FECACA',
              }}
            >
              {selectedOption.sublabel}
            </span>
          )}
        </span>

        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {allowClear && selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Hapus pilihan"
              onClick={handleClear}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748B',
                padding: '2px',
              }}
            >
              <IonIcon icon={closeCircleOutline} style={{ fontSize: '17px' }} />
            </span>
          )}
          <IonIcon
            icon={chevronDownOutline}
            style={{
              fontSize: '16px',
              color: open ? '#B90101' : '#475569',
              transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease, color 0.15s ease',
            }}
          />
        </span>
      </button>

      {open && (
        <div
          style={{
            marginTop: '6px',
            borderRadius: '12px',
            border: '1.5px solid #B90101',
            background: '#FFFFFF',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '8px',
              background: '#F8FAFC',
              borderBottom: '1px solid #E2E8F0',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '9px',
                padding: '6px 10px',
              }}
            >
              <IonIcon icon={searchOutline} style={{ fontSize: '15px', color: '#64748B', flexShrink: 0 }} />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyNavigation}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                style={{
                  border: 'none',
                  outline: 'none',
                  width: '100%',
                  background: 'transparent',
                  fontSize: '13px',
                  color: '#0F172A',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Bersihkan pencarian"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#64748B',
                    padding: 0,
                    display: 'inline-flex',
                    cursor: 'pointer',
                  }}
                >
                  <IonIcon icon={closeCircleOutline} style={{ fontSize: '16px' }} />
                </button>
              )}
            </div>
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel || label || placeholder}
            style={{
              margin: 0,
              padding: '4px',
              listStyle: 'none',
              maxHeight: '220px',
              overflowY: 'auto',
            }}
          >
            {filteredOptions.length === 0 ? (
              <li
                style={{
                  padding: '12px 10px',
                  textAlign: 'center',
                  fontSize: '12.5px',
                  color: '#64748B',
                  fontStyle: 'italic',
                }}
              >
                {emptyText}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIdx;
                return (
                  <li
                    key={`${opt.value}-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={opt.disabled ? 'true' : undefined}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => handleSelect(opt)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      cursor: opt.disabled ? 'not-allowed' : 'pointer',
                      background: isSelected
                        ? '#FEF2F2'
                        : isHighlighted
                        ? '#F8FAFC'
                        : 'transparent',
                      color: opt.disabled
                        ? '#94A3B8'
                        : isSelected
                        ? '#B90101'
                        : '#0F172A',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: isSelected ? 700 : 500,
                          lineHeight: 1.35,
                        }}
                      >
                        {opt.label}
                      </div>
                      {opt.sublabel && (
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <IonIcon
                        icon={checkmarkOutline}
                        style={{ fontSize: '16px', color: '#B90101', flexShrink: 0 }}
                      />
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
