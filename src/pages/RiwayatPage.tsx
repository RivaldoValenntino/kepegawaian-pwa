import React, { useCallback, useEffect, useState } from 'react';
import {
  IonContent,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  RefresherCustomEvent,
} from '@ionic/react';
import {
  arrowBackOutline,
  calendarOutline,
  logInOutline,
  logOutOutline,
  refreshOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { AttendanceDetailSheet } from '../components/AttendanceDetailSheet';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { resolveAttendanceStatusBadge } from '../domain/attendanceStatusVisual';
import { useServerClock } from '../hooks/useServerClock';
import {
  formatMonthYearLabel,
  formatPeriodYYYYMM,
  formatTimeNoSeconds,
  hasRealAttendanceTime,
} from '../lib/time';
import { fetchRiwayatAbsen } from '../services/historyService';
import { RiwayatAbsenItem } from '../types/api';

export const RiwayatPage: React.FC = () => {
  const history = useHistory();
  const { wib } = useServerClock();
  const [selectedYear, setSelectedYear] = useState(wib.year);
  const [selectedMonth, setSelectedMonth] = useState(wib.month);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [items, setItems] = useState<RiwayatAbsenItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<RiwayatAbsenItem | null>(null);
  const [previewState, setPreviewState] = useState<{ url: string; title: string } | null>(null);

  const loadData = useCallback(async (yr: number, mo: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await fetchRiwayatAbsen(formatPeriodYYYYMM(yr, mo));
      setItems(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat riwayat presensi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth, loadData]);

  const handlePullRefresh = async (e: RefresherCustomEvent) => {
    await loadData(selectedYear, selectedMonth);
    e.detail.complete();
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handlePullRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <div style={{ padding: '16px 16px 20px', color: '#FFFFFF' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <button
                  type="button"
                  onClick={() => history.goBack()}
                  aria-label="Kembali"
                  style={{
                    background: 'var(--tp-appbar-action-bg)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    width: '36px',
                    height: '36px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <IonIcon icon={arrowBackOutline} style={{ fontSize: '19px' }} />
                </button>
                <div>
                  <div style={{ fontSize: '18px', fontWeight: 700 }}>Riwayat Presensi</div>
                  <div style={{ fontSize: '12px', opacity: 0.85 }}>
                    Catatan kehadiran bulanan Anda
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    borderRadius: '999px',
                    border: '1px solid rgba(255,255,255,0.28)',
                    background: 'var(--tp-appbar-action-bg)',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <IonIcon icon={calendarOutline} style={{ fontSize: '15px' }} />
                  <span>{formatMonthYearLabel(selectedYear, selectedMonth)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void loadData(selectedYear, selectedMonth)}
                  aria-label="Muat ulang riwayat"
                  style={{
                    background: 'var(--tp-appbar-action-bg)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    width: '36px',
                    height: '36px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <IonIcon icon={refreshOutline} style={{ fontSize: '19px' }} />
                </button>
              </div>
            </div>
          </div>

          <div className="tp-sheet-canvas">
            {loading ? (
              <div style={{ padding: '36px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : items.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={calendarOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  Tidak ada data presensi
                </div>
                <div style={{ fontSize: '12px', marginTop: '4px' }}>
                  Periode {formatMonthYearLabel(selectedYear, selectedMonth)}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {items.map((item, idx) => {
                  const statusVis = resolveAttendanceStatusBadge({
                    status: item.status,
                    color: item.color,
                    isApprove: item.is_approve,
                    isRejected: item.is_rejected,
                  });
                  return (
                    <div
                      key={`${item.date}-${idx}`}
                      className="tp-card-soft"
                      onClick={() => setSelectedDetail(item)}
                      role="button"
                      style={{ padding: '14px', cursor: 'pointer' }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '10px',
                          marginBottom: '10px',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                            {item.date || '-'}
                          </div>
                          {item.office && (
                            <div style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)', marginTop: '2px' }}>
                              {item.office}
                            </div>
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            background: statusVis.background,
                            color: statusVis.color,
                            flexShrink: 0,
                          }}
                        >
                          {statusVis.label}
                        </span>
                      </div>

                      {item.catatan_verifikasi && (
                        <div
                          style={{
                            marginBottom: '8px',
                            padding: '6px 9px',
                            borderRadius: '8px',
                            background: statusVis.isRejected ? '#FEF2F2' : '#FFFBEB',
                            color: statusVis.isRejected ? '#991B1B' : '#92400E',
                            fontSize: '11.5px',
                          }}
                        >
                          Catatan Verifikasi: {item.catatan_verifikasi}
                        </div>
                      )}

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '10px',
                          paddingTop: '8px',
                          borderTop: '1px solid #F1F5F9',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                          <IonIcon icon={logInOutline} style={{ fontSize: '16px', color: '#15803D' }} />
                          <div>
                            <div style={{ fontSize: '10.5px', color: 'var(--tp-text-muted)' }}>Masuk</div>
                            <div style={{ fontSize: '13px', fontWeight: 700 }}>
                              {hasRealAttendanceTime(item.inpresent)
                                ? formatTimeNoSeconds(item.inpresent)
                                : '-'}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                          <IonIcon icon={logOutOutline} style={{ fontSize: '16px', color: '#B90101' }} />
                          <div>
                            <div style={{ fontSize: '10.5px', color: 'var(--tp-text-muted)' }}>Pulang</div>
                            <div style={{ fontSize: '13px', fontWeight: 700 }}>
                              {hasRealAttendanceTime(item.outpresent)
                                ? formatTimeNoSeconds(item.outpresent)
                                : '-'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <MonthYearPicker
          isOpen={pickerOpen}
          year={selectedYear}
          month={selectedMonth}
          onDismiss={() => setPickerOpen(false)}
          onSelect={(y, m) => {
            setSelectedYear(y);
            setSelectedMonth(m);
          }}
        />

        <AttendanceDetailSheet
          detail={selectedDetail ? { kind: 'ABSEN', item: selectedDetail } : null}
          onDismiss={() => setSelectedDetail(null)}
          onPreviewPhoto={(url, title) => setPreviewState({ url, title })}
        />

        <ImagePreviewModal
          isOpen={Boolean(previewState)}
          imageUrl={previewState?.url ?? null}
          title={previewState?.title}
          onDismiss={() => setPreviewState(null)}
        />
      </IonContent>
    </IonPage>
  );
};
