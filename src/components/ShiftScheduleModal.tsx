import React from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { calendarOutline, closeOutline, moonOutline, timeOutline } from 'ionicons/icons';
import { AbsensiRulesData, ShiftItem } from '../types/api';
import { formatShiftInfo } from '../domain/attendanceEvaluator';
import { formatIndonesianShortDate } from '../lib/time';

interface ShiftScheduleModalProps {
  isOpen: boolean;
  onDismiss: () => void;
  rules: AbsensiRulesData | null;
  todayIso: string;
}

export const ShiftScheduleModal: React.FC<ShiftScheduleModalProps> = ({
  isOpen,
  onDismiss,
  rules,
  todayIso,
}) => {
  const shifts: ShiftItem[] = [...(rules?.shift_list ?? [])].sort((a, b) =>
    (a.tanggal || '').localeCompare(b.tanggal || '')
  );

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onDismiss} className="tp-sheet-modal">
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '16px', fontWeight: 600 }}>Jadwal Shift Anda</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onDismiss} color="light">
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <div style={{ padding: '16px' }}>
          {rules?.emp_group && (
            <div
              className="tp-card-soft"
              style={{
                padding: '12px 14px',
                marginBottom: '14px',
                background: '#FEF2F2',
                borderColor: '#FECACA',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <IonIcon icon={timeOutline} style={{ fontSize: '20px', color: '#B90101' }} />
              <div>
                <div style={{ fontSize: '11px', color: '#991B1B', fontWeight: 600 }}>
                  Grup Shift
                </div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#B90101' }}>
                  {rules.emp_group}
                </div>
              </div>
            </div>
          )}

          {shifts.length === 0 ? (
            <div
              className="tp-card-soft"
              style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
            >
              <IonIcon icon={calendarOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                Belum ada daftar jadwal shift
              </div>
              <div style={{ fontSize: '12px', marginTop: '4px' }}>
                Silakan hubungi admin kepegawaian bila jadwal shift Anda belum terjadwal.
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {shifts.map((item, idx) => {
                const dateKey = item.tanggal?.slice(0, 10) ?? '';
                const isToday = dateKey === todayIso;
                const isLibur = Number(item.is_libur ?? 0) === 1;
                const isNightShift =
                  !isLibur &&
                  Boolean(item.jam_mulai && item.jam_selesai && item.jam_selesai < item.jam_mulai);

                return (
                  <div
                    key={`${dateKey}-${idx}`}
                    className="tp-card-soft"
                    style={{
                      padding: '12px 14px',
                      borderColor: isToday ? '#B90101' : 'var(--tp-border-light)',
                      borderWidth: isToday ? '1.5px' : '1px',
                      background: isToday ? '#FEF2F2' : '#FFFFFF',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '6px',
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                        {formatIndonesianShortDate(item.tanggal)}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {isToday && (
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: '#B90101',
                              color: '#FFFFFF',
                            }}
                          >
                            Hari Ini
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: isLibur ? '#FEE2E2' : '#DCFCE7',
                            color: isLibur ? '#B91C1C' : '#15803D',
                          }}
                        >
                          {formatShiftInfo(item)}
                        </span>
                      </div>
                    </div>

                    {!isLibur && (item.batas_masuk_1 || item.batas_pulang_1) && (
                      <div
                        style={{
                          fontSize: '11.5px',
                          color: 'var(--tp-text-secondary)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '12px',
                          alignItems: 'center',
                        }}
                      >
                        {item.batas_masuk_1 && item.batas_masuk_2 && (
                          <span>
                            Masuk: <b>{item.batas_masuk_1.slice(0, 5)}</b> -{' '}
                            <b>{item.batas_masuk_2.slice(0, 5)}</b>
                          </span>
                        )}
                        {item.batas_pulang_1 && item.batas_pulang_2 && (
                          <span>
                            Pulang: <b>{item.batas_pulang_1.slice(0, 5)}</b> -{' '}
                            <b>{item.batas_pulang_2.slice(0, 5)}</b>
                          </span>
                        )}
                        {isNightShift && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              color: '#B90101',
                              fontWeight: 600,
                            }}
                          >
                            <IonIcon icon={moonOutline} style={{ fontSize: '12px' }} />
                            Lintas Hari
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </IonContent>
    </IonModal>
  );
};
