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
import { calendarOutline, closeOutline, documentTextOutline, megaphoneOutline, refreshOutline } from 'ionicons/icons';
import { SubpageHeader } from '../components/SubpageHeader';
import { resolveAssetUrl } from '../config/env';
import { fetchPengumumanList } from '../services/menuService';
import { PengumumanItem } from '../types/api';

export const PengumumanPage: React.FC = () => {
  const [items, setItems] = useState<PengumumanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<PengumumanItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchPengumumanList();
      setItems(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat pengumuman.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData();
    e.detail.complete();
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Pengumuman Perusahaan"
            subtitle="Informasi resmi kepegawaian"
            rightSlot={
              <button
                type="button"
                onClick={() => void loadData()}
                aria-label="Muat ulang pengumuman"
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
            }
          />

          <div className="tp-sheet-canvas">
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
                <IonIcon icon={megaphoneOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  Belum ada pengumuman aktif
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {items.map((item, idx) => (
                  <div
                    key={`${item.title}-${idx}`}
                    className="tp-card-soft"
                    onClick={() => setSelected(item)}
                    role="button"
                    style={{ padding: '14px', cursor: 'pointer' }}
                  >
                    <div style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                      {item.title}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '11.5px',
                        color: '#B90101',
                        marginTop: '4px',
                        fontWeight: 600,
                      }}
                    >
                      <IonIcon icon={calendarOutline} style={{ fontSize: '13px' }} />
                      <span>
                        {item.start_date} - {item.end_date}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '12.5px',
                        color: 'var(--tp-text-secondary)',
                        marginTop: '6px',
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {item.description}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <IonModal isOpen={Boolean(selected)} onDidDismiss={() => setSelected(null)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Detail Pengumuman</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setSelected(null)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            {selected && (
              <div style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '16.5px', fontWeight: 700 }}>{selected.title}</div>
                <div style={{ fontSize: '12px', color: '#B90101', fontWeight: 600 }}>
                  Berlaku: {selected.start_date} - {selected.end_date}
                </div>
                {selected.image && (
                  <img
                    src={resolveAssetUrl(selected.image)}
                    alt={selected.title}
                    style={{ width: '100%', borderRadius: '12px', objectFit: 'contain' }}
                  />
                )}
                <div style={{ fontSize: '13px', color: 'var(--tp-text-secondary)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                  {selected.description}
                </div>
                {selected.pdf && (
                  <button
                    type="button"
                    className="tp-pill-button tp-btn-primary"
                    onClick={() => window.open(resolveAssetUrl(selected.pdf), '_blank', 'noopener,noreferrer')}
                  >
                    <IonIcon icon={documentTextOutline} style={{ fontSize: '18px' }} />
                    <span>Buka Lampiran PDF</span>
                  </button>
                )}
              </div>
            )}
          </IonContent>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};
