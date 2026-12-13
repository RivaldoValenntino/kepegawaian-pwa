import React, { useCallback, useEffect, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
  RefresherCustomEvent,
} from '@ionic/react';
import { closeOutline, logInOutline, logOutOutline, peopleOutline } from 'ionicons/icons';
import { AttendancePhotoSlot } from '../components/AttendancePhoto';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { SubpageHeader } from '../components/SubpageHeader';
import { resolveAttendanceStatusBadge } from '../domain/attendanceStatusVisual';
import { useServerClock } from '../hooks/useServerClock';
import { formatTimeNoSeconds, hasRealAttendanceTime } from '../lib/time';
import { fetchStaffAttendance } from '../services/menuService';
import { StaffAttendanceItem } from '../types/api';

export const StaffAttendancePage: React.FC = () => {
  const { wib } = useServerClock();
  const [startDate, setStartDate] = useState(wib.isoDate);
  const [endDate, setEndDate] = useState(wib.isoDate);
  const [items, setItems] = useState<StaffAttendanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<StaffAttendanceItem | null>(null);
  const [previewState, setPreviewState] = useState<{ url: string; title: string } | null>(null);

  const loadData = useCallback(async (s: string, e: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchStaffAttendance(s, e);
      setItems(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat presensi staff terkait.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(startDate, endDate);
  }, [startDate, endDate, loadData]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData(startDate, endDate);
    e.detail.complete();
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader title="Presensi Staff Terkait" subtitle="Pantau kehadiran tim / bawahan" />

          <div className="tp-sheet-canvas">
            <div
              className="tp-card-soft"
              style={{
                padding: '12px',
                marginBottom: '14px',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontSize: '11px', color: 'var(--tp-text-muted)', marginBottom: '4px' }}>
                  Dari Tanggal
                </div>
                <div className="tp-input-box" style={{ minHeight: '40px', padding: '0 10px' }}>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    style={{ fontSize: '12.5px' }}
                  />
                </div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--tp-text-muted)', marginBottom: '4px' }}>
                  Sampai Tanggal
                </div>
                <div className="tp-input-box" style={{ minHeight: '40px', padding: '0 10px' }}>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    style={{ fontSize: '12.5px' }}
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div style={{ padding: '32px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : items.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={peopleOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  Belum ada data presensi bawahan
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
                      key={`${item.nup}-${item.date}-${idx}`}
                      className="tp-card-soft"
                      onClick={() => setSelected(item)}
                      role="button"
                      style={{ padding: '13px 14px', cursor: 'pointer' }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '10px',
                          marginBottom: '8px',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '14px', fontWeight: 700 }}>{item.name}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)' }}>
                            {item.nup} · {item.occupation || '-'}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--tp-text-muted)', marginTop: '2px' }}>
                            {item.date}
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '4px 9px',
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
                          fontSize: '12px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <IonIcon icon={logInOutline} style={{ color: '#15803D' }} />
                          <span>
                            Masuk:{' '}
                            <b>
                              {hasRealAttendanceTime(item.inpresent)
                                ? formatTimeNoSeconds(item.inpresent)
                                : '-'}
                            </b>
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <IonIcon icon={logOutOutline} style={{ color: '#B90101' }} />
                          <span>
                            Pulang:{' '}
                            <b>
                              {hasRealAttendanceTime(item.outpresent)
                                ? formatTimeNoSeconds(item.outpresent)
                                : '-'}
                            </b>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <IonModal isOpen={Boolean(selected)} onDidDismiss={() => setSelected(null)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Detail Presensi Staff</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setSelected(null)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            {selected && (
              <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="tp-card-soft" style={{ padding: '14px' }}>
                  <div style={{ fontSize: '15px', fontWeight: 700 }}>{selected.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--tp-text-muted)' }}>{selected.date}</div>
                  {selected.catatan_verifikasi && (
                    <div
                      style={{
                        marginTop: '8px',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: selected.is_rejected === 1 ? '#FEF2F2' : '#FFFBEB',
                        color: selected.is_rejected === 1 ? '#991B1B' : '#92400E',
                        fontSize: '12px',
                      }}
                    >
                      <strong>Catatan Verifikasi:</strong> {selected.catatan_verifikasi}
                    </div>
                  )}
                </div>

                <div className="tp-card-soft" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(selected.detail_items ?? []).map((row, i) => (
                    <div
                      key={`${row.label}-${i}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        fontSize: '12.5px',
                        borderBottom: '1px solid #F1F5F9',
                        paddingBottom: '6px',
                      }}
                    >
                      <span style={{ color: 'var(--tp-text-muted)' }}>{row.label}</span>
                      <span style={{ fontWeight: 600, textAlign: 'right' }}>{row.value || '-'}</span>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  {[
                    { label: 'Foto Masuk', url: selected.inphoto },
                    { label: 'Foto Pulang', url: selected.outphoto },
                  ].map((photo) => (
                    <div key={photo.label}>
                      <div style={{ fontSize: '12px', fontWeight: 600, textAlign: 'center', marginBottom: '6px' }}>
                        {photo.label}
                      </div>
                      <AttendancePhotoSlot
                        rawUrl={photo.url}
                        alt={photo.label}
                        previewTitle={`${photo.label} · ${selected.name}`}
                        onPreview={(url, title) => setPreviewState({ url, title })}
                        slotClassName="tp-photo-slot"
                        fallbackPadding="24px"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </IonContent>
        </IonModal>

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
