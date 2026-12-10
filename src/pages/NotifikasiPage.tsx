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
  checkmarkDoneOutline,
  notificationsOffOutline,
  notificationsOutline,
  refreshOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { SubpageHeader } from '../components/SubpageHeader';
import { resolveDynamicMenuTarget } from '../domain/menuNavigator';
import {
  fetchNotificationList,
  markNotificationRead,
} from '../services/notificationService';
import { useAttendanceStore } from '../stores/attendanceStore';
import { NotificationItem } from '../types/api';

export const NotifikasiPage: React.FC = () => {
  const history = useHistory();
  const setUnreadNotifCount = useAttendanceStore((s) => s.setUnreadNotifCount);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadNotifications = useCallback(
    async (targetPage = 1, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const res = await fetchNotificationList(targetPage, 20);
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setUnreadCount(res.unreadCount);
        setUnreadNotifCount(res.unreadCount);
        setPage(targetPage);
        setHasMore(res.hasMore);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat notifikasi.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [setUnreadNotifCount]
  );

  useEffect(() => {
    void loadNotifications(1, false);
  }, [loadNotifications]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadNotifications(1, false);
    e.detail.complete();
  };

  const handleMarkAllRead = async () => {
    await markNotificationRead({ all: true });
    setItems((prev) => prev.map((it) => ({ ...it, is_read: true })));
    setUnreadCount(0);
    setUnreadNotifCount(0);
  };

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.is_read) {
      void markNotificationRead({ id: item.id });
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, is_read: true } : it)));
      const nextUnread = Math.max(0, unreadCount - 1);
      setUnreadCount(nextUnread);
      setUnreadNotifCount(nextUnread);
    }

    if (item.route) {
      const target = resolveDynamicMenuTarget(item.route);
      if (target.kind === 'route') {
        history.push(target.path);
      } else if (target.kind === 'external') {
        window.open(target.url, '_blank', 'noopener,noreferrer');
      }
    }
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Notifikasi"
            subtitle={unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Semua notifikasi terbaca'}
            rightSlot={
              <>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    aria-label="Tandai semua dibaca"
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
                    <IonIcon icon={checkmarkDoneOutline} style={{ fontSize: '18px' }} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadNotifications(1, false)}
                  aria-label="Muat ulang notifikasi"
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
                  <IonIcon icon={refreshOutline} style={{ fontSize: '18px' }} />
                </button>
              </>
            }
          />

          <div className="tp-sheet-canvas">
            {loading ? (
              <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg && items.length === 0 ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : items.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={notificationsOffOutline} style={{ fontSize: '34px', color: '#94A3B8' }} />
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A', marginTop: '8px' }}>
                  Belum Ada Notifikasi
                </div>
                <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                  Pemberitahuan presensi, izin, dan pengumuman akan muncul di sini.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {items.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => void handleItemClick(item)}
                    role="button"
                    className="tp-card-soft"
                    style={{
                      padding: '14px',
                      background: item.is_read ? '#FFFFFF' : '#FEF2F2',
                      borderColor: item.is_read ? 'var(--tp-border)' : '#FECACA',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '10px',
                          background: item.is_read ? '#F1F5F9' : '#FEE2E2',
                          color: item.is_read ? '#64748B' : '#B90101',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <IonIcon icon={notificationsOutline} style={{ fontSize: '18px' }} />
                      </div>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            marginBottom: '4px',
                          }}
                        >
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A' }}>
                            {item.title}
                          </div>
                          {!item.is_read && (
                            <span
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                background: '#B90101',
                                flexShrink: 0,
                              }}
                            />
                          )}
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.45 }}>
                          {item.message}
                        </div>
                        {(item.time_ago || item.created_at) && (
                          <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '6px' }}>
                            {item.time_ago || item.created_at}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {hasMore && (
                  <button
                    type="button"
                    className="tp-pill-button tp-btn-outline"
                    disabled={loadingMore}
                    onClick={() => void loadNotifications(page + 1, true)}
                  >
                    {loadingMore ? 'Memuat...' : 'Muat Lebih Banyak'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};
