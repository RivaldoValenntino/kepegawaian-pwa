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
import { refreshOutline } from 'ionicons/icons';
import { SubpageHeader } from '../components/SubpageHeader';
import { fetchPegawaiData } from '../services/menuService';
import { useAuthStore } from '../stores/authStore';
import { PegawaiDataResponse } from '../types/api';

export const DataDiriPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState<PegawaiDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'personal' | 'work'>('personal');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchPegawaiData();
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data pribadi.');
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

  const rows = activeTab === 'personal' ? data?.items ?? [] : data?.work_items ?? [];

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Data Pribadi"
            subtitle={user?.name ? `${user.name} · ${user.nup}` : undefined}
            rightSlot={
              <button
                type="button"
                onClick={() => void loadData()}
                aria-label="Muat ulang data diri"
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
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px',
                marginBottom: '14px',
                background: '#FFFFFF',
                padding: '5px',
                borderRadius: '12px',
                border: '1px solid var(--tp-border-light)',
              }}
            >
              <button
                type="button"
                onClick={() => setActiveTab('personal')}
                style={{
                  border: 'none',
                  borderRadius: '9px',
                  padding: '9px 10px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: activeTab === 'personal' ? '#B90101' : 'transparent',
                  color: activeTab === 'personal' ? '#FFFFFF' : '#64748B',
                }}
              >
                Data Pribadi
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('work')}
                style={{
                  border: 'none',
                  borderRadius: '9px',
                  padding: '9px 10px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: activeTab === 'work' ? '#B90101' : 'transparent',
                  color: activeTab === 'work' ? '#FFFFFF' : '#64748B',
                }}
              >
                Data Pekerjaan
              </button>
            </div>

            {loading ? (
              <div style={{ padding: '32px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : (
              <div
                className="tp-card-soft"
                style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                {rows.map((item, idx) => (
                  <div
                    key={`${item.label}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '12px',
                      fontSize: '12.5px',
                      borderBottom: idx < rows.length - 1 ? '1px solid #F1F5F9' : 'none',
                      paddingBottom: idx < rows.length - 1 ? '8px' : 0,
                    }}
                  >
                    <span style={{ color: 'var(--tp-text-muted)' }}>{item.label}</span>
                    <span style={{ fontWeight: 600, color: 'var(--tp-text-primary)', textAlign: 'right' }}>
                      {item.value || '-'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};
