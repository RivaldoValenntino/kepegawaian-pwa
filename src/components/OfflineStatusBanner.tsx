import React from 'react';
import { IonIcon } from '@ionic/react';
import { cloudOfflineOutline } from 'ionicons/icons';
import { usePwaStore } from '../stores/pwaStore';

export const OfflineStatusBanner: React.FC = () => {
  const isOnline = usePwaStore((s) => s.isOnline);

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        maxWidth: '768px',
        margin: '0 auto',
        zIndex: 9999,
        background: '#7F1D1D',
        color: '#FFFFFF',
        padding: '7px 14px',
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 7px)',
        fontSize: '12px',
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.22)',
      }}
    >
      <IonIcon icon={cloudOfflineOutline} style={{ fontSize: '16px', flexShrink: 0 }} />
      <span>Anda sedang offline · Antrean foto presensi disimpan lokal</span>
    </div>
  );
};
