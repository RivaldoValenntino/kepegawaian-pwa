import React, { useState } from 'react';
import { IonIcon, IonSpinner } from '@ionic/react';
import { alertCircleOutline, chevronForwardOutline, refreshOutline } from 'ionicons/icons';
import { DynamicMenuItem } from '../types/api';
import { resolveAssetUrl } from '../config/env';
import { resolveFallbackMenuSvg } from '../domain/menuNavigator';

interface DynamicMenuListProps {
  items: DynamicMenuItem[];
  isLoading: boolean;
  errorMessage: string | null;
  emptyMessage?: string;
  onRetry: () => void;
  onSelect: (item: DynamicMenuItem) => void;
}

export const DynamicMenuList: React.FC<DynamicMenuListProps> = ({
  items,
  isLoading,
  errorMessage,
  emptyMessage = 'Belum ada menu tersedia untuk akun Anda.',
  onRetry,
  onSelect,
}) => {
  if (isLoading && items.length === 0) {
    return (
      <div style={{ padding: '42px 16px', textAlign: 'center' }}>
        <IonSpinner name="crescent" style={{ color: '#B90101', width: '32px', height: '32px' }} />
        <div style={{ marginTop: '10px', fontSize: '12.5px', color: 'var(--tp-text-muted)' }}>
          Memuat daftar menu...
        </div>
      </div>
    );
  }

  if (errorMessage && items.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="tp-error-box">
          <IonIcon icon={alertCircleOutline} style={{ fontSize: '18px', flexShrink: 0 }} />
          <span>{errorMessage}</span>
        </div>
        <button type="button" className="tp-pill-button tp-btn-outline" onClick={onRetry}>
          <IonIcon icon={refreshOutline} style={{ fontSize: '18px' }} />
          <span>Muat Ulang Menu</span>
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div
        className="tp-card-soft"
        style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
      >
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
          Menu Kosong
        </div>
        <div style={{ fontSize: '12.5px', marginTop: '4px' }}>{emptyMessage}</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {items.map((item, idx) => (
        <MenuNavigationCard key={`${item.navigation}-${idx}`} item={item} onSelect={onSelect} />
      ))}
    </div>
  );
};

const MenuNavigationCard: React.FC<{
  item: DynamicMenuItem;
  onSelect: (item: DynamicMenuItem) => void;
}> = ({ item, onSelect }) => {
  const fallbackSrc = resolveFallbackMenuSvg(item.navigation);
  const resolvedPrimary = item.image ? resolveAssetUrl(item.image) : fallbackSrc;
  const [imgSrc, setImgSrc] = useState(resolvedPrimary);

  return (
    <div
      className="tp-card-soft"
      onClick={() => onSelect(item)}
      role="button"
      style={{
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '14px',
        cursor: 'pointer',
      }}
    >
      <div
        style={{
          width: '56px',
          height: '56px',
          borderRadius: '14px',
          background: '#FEF2F2',
          border: '1px solid #FECACA',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6px',
          flexShrink: 0,
          overflow: 'hidden',
        }}
      >
        <img
          src={imgSrc}
          alt={item.name}
          onError={() => {
            if (imgSrc !== fallbackSrc) {
              setImgSrc(fallbackSrc);
            }
          }}
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: '14.5px',
            fontWeight: 700,
            color: 'var(--tp-text-primary)',
            lineHeight: 1.3,
          }}
        >
          {item.name}
        </div>
        {item.description && (
          <div
            style={{
              fontSize: '12px',
              color: 'var(--tp-text-muted)',
              marginTop: '3px',
              lineHeight: 1.4,
            }}
          >
            {item.description}
          </div>
        )}
      </div>

      <IonIcon
        icon={chevronForwardOutline}
        style={{ fontSize: '18px', color: '#94A3B8', flexShrink: 0 }}
      />
    </div>
  );
};
