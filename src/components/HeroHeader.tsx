import React from 'react';
import { IonIcon, IonSpinner } from '@ionic/react';
import {
  calendarOutline,
  cloudUploadOutline,
  notificationsOutline,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';
import { HeaderShiftResolution } from '../domain/attendanceEvaluator';

interface HeroHeaderProps {
  employeeName: string;
  position?: string;
  department?: string;
  office?: string;
  shiftResolution: HeaderShiftResolution;
  pendingUploadsCount?: number;
  unreadNotifCount?: number;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  onOpenShiftModal?: () => void;
  onOpenNotifications?: () => void;
}

export const HeroHeader: React.FC<HeroHeaderProps> = ({
  employeeName,
  position,
  department,
  office,
  shiftResolution,
  pendingUploadsCount = 0,
  unreadNotifCount = 0,
  isRefreshing = false,
  onRefresh,
  onOpenShiftModal,
  onOpenNotifications,
}) => {
  const positionText = [position?.trim(), department?.trim()].filter(Boolean).join(' ') || '-';

  return (
    <div
      className="tp-hero-bg"
      style={{
        padding: '18px 18px 66px',
        position: 'relative',
      }}
    >
      {/* Top Bar: Logo + Employee Name (top) + Greeting/Shift (below) + Notification/Refresh */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            minWidth: 0,
            flex: 1,
          }}
        >
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.14)',
              overflow: 'hidden',
              padding: '4px',
            }}
          >
            <img
              src="/assets/logo.svg"
              alt="Logo Tirta Kahuripan"
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: '18px',
                fontWeight: 700,
                lineHeight: 1.22,
                letterSpacing: '-0.2px',
                wordBreak: 'break-word',
                marginBottom: '2px',
              }}
            >
              {employeeName || '-'}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '6px',
              }}
            >
              <span style={{ fontSize: '12.5px', fontWeight: 500, opacity: 0.9, lineHeight: 1.3 }}>
                {shiftResolution.greetingText}
              </span>
              {shiftResolution.isKnownScheduleType && !shiftResolution.isShiftEmployee && (
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    background: 'rgba(255, 255, 255, 0.18)',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    borderRadius: '999px',
                    padding: '1px 7px',
                    letterSpacing: '0.2px',
                  }}
                >
                  Non-Shift
                </span>
              )}
            </div>

            {shiftResolution.isShiftEmployee && (
              <div
                onClick={onOpenShiftModal}
                role={onOpenShiftModal ? 'button' : undefined}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px',
                  background: 'rgba(255, 255, 255, 0.16)',
                  border: '1px solid rgba(255, 255, 255, 0.28)',
                  borderRadius: '999px',
                  padding: '2px 9px',
                  marginTop: '5px',
                  cursor: onOpenShiftModal ? 'pointer' : 'default',
                  maxWidth: '100%',
                }}
              >
                <IonIcon
                  icon={shiftResolution.isLiburToday ? calendarOutline : timeOutline}
                  style={{ fontSize: '12px', flexShrink: 0 }}
                />
                <span style={{ fontSize: '11px', fontWeight: 600 }}>
                  {shiftResolution.text}
                </span>
                {onOpenShiftModal && (
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      background: '#FFFFFF',
                      color: '#B90101',
                      padding: '1px 7px',
                      borderRadius: '999px',
                    }}
                  >
                    Jadwal
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {pendingUploadsCount > 0 && (
            <div
              title="Foto sedang antre upload"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 9px',
                borderRadius: '999px',
                background: 'rgba(255, 255, 255, 0.2)',
                fontSize: '11px',
                fontWeight: 600,
              }}
            >
              <IonIcon icon={cloudUploadOutline} style={{ fontSize: '14px' }} />
              <span>{pendingUploadsCount}</span>
            </div>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Muat ulang data presensi"
              style={{
                background: 'rgba(255, 255, 255, 0.18)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#FFFFFF',
                borderRadius: '12px',
                width: '36px',
                height: '36px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {isRefreshing ? (
                <IonSpinner name="crescent" style={{ width: '16px', height: '16px', color: '#fff' }} />
              ) : (
                <IonIcon icon={refreshOutline} style={{ fontSize: '18px' }} />
              )}
            </button>
          )}

          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifikasi"
              style={{
                position: 'relative',
                background: 'rgba(255, 255, 255, 0.18)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#FFFFFF',
                borderRadius: '12px',
                width: '38px',
                height: '38px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <IonIcon icon={notificationsOutline} style={{ fontSize: '19px' }} />
              {unreadNotifCount > 0 && (
                <span
                  aria-label={`${unreadNotifCount} notifikasi belum dibaca`}
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    minWidth: '18px',
                    height: '18px',
                    padding: '0 5px',
                    borderRadius: '999px',
                    background: '#FACC15',
                    color: '#7F1D1D',
                    border: '2px solid #B90101',
                    fontSize: '10px',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 1,
                  }}
                >
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Meta Row: Jabatan Bagian | Kantor */}
      <div className="tp-header-meta" style={{ marginTop: '18px' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            minWidth: 0,
            maxWidth: '100%',
          }}
        >
          <img
            src="/assets/ic_jabatan_dashboard.svg"
            alt="Jabatan"
            style={{ width: '16px', height: '16px', flexShrink: 0 }}
          />
          <span
            style={{
              fontSize: '12px',
              opacity: 0.95,
              lineHeight: 1.3,
              wordBreak: 'break-word',
            }}
          >
            {positionText}
          </span>
        </div>

        <span className="tp-header-meta-divider">|</span>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            minWidth: 0,
            maxWidth: '100%',
          }}
        >
          <img
            src="/assets/ic_cabang_dashboard.svg"
            alt="Penempatan"
            style={{ width: '16px', height: '16px', flexShrink: 0 }}
          />
          <span
            style={{
              fontSize: '12px',
              opacity: 0.95,
              lineHeight: 1.3,
              wordBreak: 'break-word',
            }}
          >
            {office || '-'}
          </span>
        </div>
      </div>
    </div>
  );
};
