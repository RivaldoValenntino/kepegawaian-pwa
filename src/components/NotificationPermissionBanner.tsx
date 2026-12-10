import React, { useState } from 'react';
import { IonIcon } from '@ionic/react';
import {
  closeOutline,
  notificationsOutline,
  warningOutline,
} from 'ionicons/icons';
import { BrowserNotificationPermission } from '../services/fcmService';

export interface NotificationPermissionBannerProps {
  permission: BrowserNotificationPermission;
  iosInstallRequired?: boolean;
  isLoading?: boolean;
  onEnable: () => void;
  onDismiss: () => void;
}

export const NotificationPermissionBanner: React.FC<NotificationPermissionBannerProps> = ({
  permission,
  iosInstallRequired = false,
  isLoading = false,
  onEnable,
  onDismiss,
}) => {
  const [showDeniedHelp, setShowDeniedHelp] = useState(false);

  const shouldRender =
    permission === 'default' ||
    permission === 'denied' ||
    (iosInstallRequired && permission !== 'granted');

  if (!shouldRender) {
    return null;
  }

  const isDenied = permission === 'denied';
  const isIosGuideOnly = iosInstallRequired && permission !== 'denied';

  return (
    <div
      role="region"
      aria-label="Banner izin notifikasi"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        background: '#FEF2F2',
        borderBottom: '2px solid #B90101',
        boxShadow: '0 4px 14px rgba(185, 1, 1, 0.14)',
        padding: '10px 14px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            minWidth: 0,
            flex: 1,
          }}
        >
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              background: '#B90101',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              marginTop: '1px',
            }}
          >
            <IonIcon
              icon={isDenied ? warningOutline : notificationsOutline}
              style={{ fontSize: '18px' }}
            />
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A', lineHeight: 1.3 }}>
              {isDenied
                ? 'Notifikasi Masih Diblokir Browser'
                : isIosGuideOnly
                  ? 'Pasang ke Home Screen untuk Notifikasi'
                  : 'Nyalakan Notifikasi Presensi'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#475569', lineHeight: 1.35, marginTop: '2px' }}>
              {isDenied
                ? 'Agar pengingat jadwal & info izin masuk, izinkan Notifikasi pada setelan situs browser ini.'
                : isIosGuideOnly
                  ? 'Pada iOS Safari, ketuk Share lalu pilih Add to Home Screen untuk menerima notifikasi.'
                  : 'Aktifkan notifikasi agar pengingat presensi masuk/pulang dan info izin selalu tampil tepat waktu.'}
            </div>

            {showDeniedHelp && isDenied && (
              <div
                style={{
                  marginTop: '6px',
                  padding: '7px 9px',
                  borderRadius: '8px',
                  background: '#FFFFFF',
                  border: '1px solid #FECACA',
                  fontSize: '11px',
                  color: '#334155',
                  lineHeight: 1.4,
                }}
              >
                1. Ketuk ikon gembok / setelan situs di address bar. 2. Ubah <b>Notifikasi</b>{' '}
                menjadi <b>Izinkan (Allow)</b>. 3. Tekan tombol <b>Periksa Ulang</b> di bawah.
              </div>
            )}

            {!isIosGuideOnly && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    if (isDenied && !showDeniedHelp) {
                      setShowDeniedHelp(true);
                    }
                    onEnable();
                  }}
                  style={{
                    background: '#B90101',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '999px',
                    padding: '6px 14px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: isLoading ? 'wait' : 'pointer',
                  }}
                >
                  {isLoading
                    ? 'Memproses...'
                    : isDenied
                      ? showDeniedHelp
                        ? 'Periksa Ulang Izin'
                        : 'Aktifkan / Panduan'
                      : 'Nyalakan Sekarang'}
                </button>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup banner notifikasi"
          style={{
            background: '#FFFFFF',
            border: '1px solid #FECACA',
            borderRadius: '999px',
            width: '28px',
            height: '28px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#64748B',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <IonIcon icon={closeOutline} style={{ fontSize: '17px' }} />
        </button>
      </div>
    </div>
  );
};
