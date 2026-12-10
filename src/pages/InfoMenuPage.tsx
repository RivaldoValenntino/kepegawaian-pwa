import React, { useEffect, useState } from 'react';
import {
  IonContent,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonToast,
  RefresherCustomEvent,
} from '@ionic/react';
import { refreshOutline } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { DynamicMenuList } from '../components/DynamicMenuList';
import { resolveDynamicMenuTarget } from '../domain/menuNavigator';
import { useAttendanceStore } from '../stores/attendanceStore';
import { useAuthStore } from '../stores/authStore';
import { useMenuStore } from '../stores/menuStore';
import { DynamicMenuItem } from '../types/api';

export const InfoMenuPage: React.FC = () => {
  const history = useHistory();
  const user = useAuthStore((s) => s.user);
  const info = useAttendanceStore((s) => s.info);
  const { information, isLoading, errorMessage, loadMenus } = useMenuStore();
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    void loadMenus();
  }, [loadMenus]);

  const handlePullRefresh = async (e: RefresherCustomEvent) => {
    await loadMenus({ force: true });
    e.detail.complete();
  };

  const handleSelectMenu = (item: DynamicMenuItem) => {
    const resolved = resolveDynamicMenuTarget(item.navigation);
    if (resolved.kind === 'route') {
      history.push(resolved.path);
      return;
    }
    if (resolved.kind === 'external') {
      window.open(resolved.url, '_blank', 'noopener,noreferrer');
      return;
    }
    setToastMsg(`Menu "${item.name}" belum tersedia pada versi PWA ini.`);
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handlePullRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          {/* Solid Red Legacy Header */}
          <div style={{ padding: '18px 16px 24px', color: '#FFFFFF' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    padding: '2px',
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src="/assets/logo.svg"
                    alt="Logo Tirta Kahuripan"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '17px', fontWeight: 700 }}>Informasi Pegawai</div>
                  <div style={{ fontSize: '12.5px', opacity: 0.92, wordBreak: 'break-word' }}>
                    {info?.name || user?.name || '-'} · NUP: {info?.nup || user?.nup || '-'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void loadMenus({ force: true })}
                aria-label="Muat ulang menu informasi"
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
                <IonIcon icon={refreshOutline} style={{ fontSize: '19px' }} />
              </button>
            </div>
          </div>

          <div className="tp-sheet-canvas">
            <DynamicMenuList
              items={information}
              isLoading={isLoading}
              errorMessage={errorMessage}
              emptyMessage="Belum ada menu informasi yang diberikan untuk jabatan Anda."
              onRetry={() => void loadMenus({ force: true })}
              onSelect={handleSelectMenu}
            />
          </div>
        </div>

        <IonToast
          isOpen={Boolean(toastMsg)}
          message={toastMsg ?? ''}
          duration={2800}
          color="dark"
          className="tp-toast"
          onDidDismiss={() => setToastMsg(null)}
        />
      </IonContent>
    </IonPage>
  );
};
