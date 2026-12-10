import React, { useEffect, useState } from 'react';
import {
  IonAlert,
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
  IonToast,
  IonToolbar,
  RefresherCustomEvent,
  useIonViewWillEnter,
} from '@ionic/react';
import {
  chevronForwardOutline,
  closeOutline,
  downloadOutline,
  globeOutline,
  helpCircleOutline,
  keyOutline,
  logOutOutline,
  notificationsOutline,
  personOutline,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { PwaInstallGuideModal } from '../components/PwaInstallBanner';
import {
  APP_VERSION,
  getConfiguredBaseUrl,
  isPlaceholderPhotoUrl,
  resetConfiguredBaseUrl,
  resolveAssetUrl,
  setConfiguredBaseUrl,
} from '../config/env';
import { isFirebaseWebPushConfigured } from '../config/firebase';
import { clearCameraFlowParams } from '../domain/attendanceLauncher';
import { changePasswordPwa } from '../services/authService';
import {
  BrowserNotificationPermission,
  clearNotificationBannerDismissed,
  getBrowserNotificationPermission,
  getOrCreateWebDeviceId,
  getStoredFcmToken,
  needsIosHomeScreenForPush,
  requestNotificationPermissionAndSync,
} from '../services/fcmService';
import { clearPhotoUploadQueue } from '../services/photoUploadQueue';
import { useAttendanceStore } from '../stores/attendanceStore';
import { useAuthStore } from '../stores/authStore';
import { useMenuStore } from '../stores/menuStore';
import { usePwaStore } from '../stores/pwaStore';

function buildVersionedPhotoUrl(rawUrl: string, version: number): string {
  if (!rawUrl || rawUrl.startsWith('data:')) return rawUrl;
  if (version <= 0) return rawUrl;
  return `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}v=${version}`;
}

export const AkunPage: React.FC = () => {
  const history = useHistory();
  const { user, logout } = useAuthStore();
  const { info, infoVersion, rules, isInfoRefreshing, refreshInfoOnly, reset } =
    useAttendanceStore();
  const resetMenus = useMenuStore((s) => s.reset);

  const [watchedPhoto, setWatchedPhoto] = useState<string>(() => info?.emp_photo ?? '');
  const [watchedVersion, setWatchedVersion] = useState<number>(() => infoVersion);
  const [fallbackStage, setFallbackStage] = useState<0 | 1 | 2>(0);

  const [logoutAlertOpen, setLogoutAlertOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [urlModalOpen, setUrlModalOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const isPwaInstalled = usePwaStore((s) => s.isInstalled);
  const deferredPrompt = usePwaStore((s) => s.deferredPrompt);
  const needPwaRefresh = usePwaStore((s) => s.needRefresh);
  const applyPwaUpdate = usePwaStore((s) => s.applyUpdate);
  const [notifPermission, setNotifPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission()
  );
  const [storedFcm, setStoredFcm] = useState<string | null>(() => getStoredFcmToken());
  const [notifSyncing, setNotifSyncing] = useState(false);

  const [baseUrlInput, setBaseUrlInput] = useState(() => getConfiguredBaseUrl());
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Observer/Watcher: selalu pantau perubahan absent-information (emp_photo & infoVersion)
  useEffect(() => {
    const applyState = (photo?: string | null, version = 0) => {
      const next = photo ?? '';
      setWatchedPhoto((prevPhoto) => {
        if (prevPhoto !== next) {
          setFallbackStage(0);
        }
        return next;
      });
      setWatchedVersion((prevVer) => {
        if (prevVer !== version) {
          setFallbackStage(0);
        }
        return version;
      });
    };

    const current = useAttendanceStore.getState();
    applyState(current.info?.emp_photo, current.infoVersion);

    const unsubscribe = useAttendanceStore.subscribe((state, prevState) => {
      if (
        state.info?.emp_photo !== prevState.info?.emp_photo ||
        state.infoVersion !== prevState.infoVersion
      ) {
        applyState(state.info?.emp_photo, state.infoVersion);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Refresh absent-information saat mount, setiap kali tab Akun dibuka, atau tab browser kembali aktif
  useIonViewWillEnter(() => {
    void refreshInfoOnly();
  });

  useEffect(() => {
    void refreshInfoOnly();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshInfoOnly();
      }
    };
    const handleFocus = () => {
      void refreshInfoOnly();
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    const watcherInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshInfoOnly();
      }
    }, 60000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(watcherInterval);
    };
  }, [refreshInfoOnly]);

  const handlePullRefresh = async (e: RefresherCustomEvent) => {
    await refreshInfoOnly();
    e.detail.complete();
  };

  // Foto profil pegawai selalu bersumber dari absent-information (bukan cache login statis)
  const rawResolvedAvatar = !isPlaceholderPhotoUrl(watchedPhoto)
    ? resolveAssetUrl(watchedPhoto)
    : '';

  const avatarSrc = (() => {
    if (!rawResolvedAvatar || fallbackStage >= 2) {
      return '/assets/ic_akun_avatar.svg';
    }
    if (fallbackStage === 1) {
      return rawResolvedAvatar;
    }
    return buildVersionedPhotoUrl(rawResolvedAvatar, watchedVersion);
  })();

  const handleAvatarError = () => {
    if (!rawResolvedAvatar) return;
    if (fallbackStage === 0) {
      setFallbackStage(1);
    } else if (fallbackStage === 1) {
      setFallbackStage(2);
    }
  };

  const isShift = Number(rules?.is_shift ?? 0) === 1;

  const handleConfirmLogout = async () => {
    clearCameraFlowParams();
    await clearPhotoUploadQueue();
    reset();
    resetMenus();
    logout();
    history.replace('/login');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword !== confirmPassword) {
      setToastMsg('Password baru dan konfirmasi password tidak cocok.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await changePasswordPwa({
        ...(oldPassword ? { old_password: oldPassword } : {}),
        password: newPassword,
        confirm_password: confirmPassword,
      });
      setPwModalOpen(false);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setToastMsg(res.message);
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Gagal mengubah password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handlePullRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          {/* Classic Solid Red Account Header */}
          <div
            style={{
              padding: '20px 16px 26px',
              color: '#FFFFFF',
              textAlign: 'center',
              position: 'relative',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
              }}
            >
              <span style={{ width: '34px' }} />
              <div style={{ fontSize: '16px', fontWeight: 700 }}>Informasi Akun</div>
              <button
                type="button"
                onClick={() => void refreshInfoOnly()}
                disabled={isInfoRefreshing}
                aria-label="Perbarui profil akun"
                style={{
                  background: 'var(--tp-appbar-action-bg)',
                  border: '1px solid rgba(255,255,255,0.22)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  width: '34px',
                  height: '34px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                {isInfoRefreshing ? (
                  <IonSpinner name="crescent" style={{ width: '16px', height: '16px', color: '#fff' }} />
                ) : (
                  <IonIcon icon={refreshOutline} style={{ fontSize: '18px' }} />
                )}
              </button>
            </div>

            <div
              style={{
                width: '84px',
                height: '84px',
                borderRadius: '50%',
                background: '#FFFFFF',
                border: '3px solid rgba(255,255,255,0.45)',
                margin: '0 auto 10px',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.16)',
              }}
            >
              <img
                src={avatarSrc}
                alt="Foto Pegawai"
                onError={handleAvatarError}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div style={{ fontSize: '17px', fontWeight: 700 }}>{info?.name || user?.name || '-'}</div>
            <div style={{ fontSize: '12px', opacity: 0.9, marginTop: '2px' }}>
              NUP: {info?.nup || user?.nup || '-'}
            </div>
            <div style={{ fontSize: '12px', opacity: 0.85, marginTop: '2px' }}>
              {info?.position || user?.position || '-'} · {info?.office || user?.office || '-'}
            </div>
          </div>

          <div className="tp-sheet-canvas" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Shift Classification Pill */}
            <div
              className="tp-card-soft"
              style={{
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: isShift ? '#FEF2F2' : '#FFFFFF',
                borderColor: isShift ? '#FECACA' : 'var(--tp-border-light)',
              }}
            >
              <IonIcon icon={timeOutline} style={{ fontSize: '20px', color: '#B90101' }} />
              <div>
                <div style={{ fontSize: '11px', color: 'var(--tp-text-muted)' }}>Kategori Jam Kerja</div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#B90101' }}>
                  {isShift
                    ? `Pegawai Shift (${rules?.emp_group || 'Aktif'})`
                    : 'Pegawai Non-Shift (Reguler)'}
                </div>
              </div>
            </div>

            <div
              style={{
                fontSize: '13.5px',
                fontWeight: 700,
                color: 'var(--tp-text-secondary)',
                marginTop: '4px',
              }}
            >
              Pengaturan & Akun
            </div>

            <AkunMenuRow
              icon={personOutline}
              title="Data Pribadi Pegawai"
              subtitle="Lihat profil lengkap kepegawaian & riwayat kerja"
              onClick={() => history.push('/informasi-data-diri')}
            />

            <AkunMenuRow
              icon={keyOutline}
              title="Ubah Kata Sandi"
              subtitle="Perbarui kata sandi akun Anda"
              onClick={() => setPwModalOpen(true)}
            />

            <AkunMenuRow
              icon={globeOutline}
              title="Pengaturan Server API"
              subtitle={getConfiguredBaseUrl()}
              onClick={() => {
                setBaseUrlInput(getConfiguredBaseUrl());
                setUrlModalOpen(true);
              }}
            />

            <AkunMenuRow
              icon={notificationsOutline}
              title="Izin & Notifikasi Push"
              subtitle={
                notifPermission === 'granted'
                  ? storedFcm
                    ? 'Aktif & token perangkat siap menerima notifikasi'
                    : 'Diizinkan · Ketuk untuk sinkronkan token FCM'
                  : notifPermission === 'denied'
                    ? 'Diblokir di pengaturan browser'
                    : notifPermission === 'unsupported'
                      ? 'Peramban tidak mendukung push notifikasi'
                      : 'Belum diaktifkan · Ketuk untuk mengaktifkan'
              }
              onClick={() => {
                setNotifPermission(getBrowserNotificationPermission());
                setStoredFcm(getStoredFcmToken());
                setNotifModalOpen(true);
              }}
            />

            <AkunMenuRow
              icon={downloadOutline}
              title="Pasang Aplikasi & Panduan PWA"
              subtitle={
                isPwaInstalled
                  ? 'Sudah terpasang (Standalone) · Ketuk untuk lihat panduan'
                  : deferredPrompt
                    ? 'Siap dipasang · Ketuk untuk pasang atau lihat panduan'
                    : 'Ketuk untuk panduan pemasangan ke layar utama'
              }
              onClick={() => setInstallGuideOpen(true)}
            />

            <AkunMenuRow
              icon={helpCircleOutline}
              title="Tentang Aplikasi"
              subtitle={`SITAMPAN PWA · Versi ${APP_VERSION}`}
              onClick={() => setAboutModalOpen(true)}
            />

            <div style={{ marginTop: '10px' }}>
              <button
                type="button"
                className="tp-pill-button tp-btn-primary"
                onClick={() => setLogoutAlertOpen(true)}
              >
                <IonIcon icon={logOutOutline} style={{ fontSize: '18px' }} />
                <span>Keluar Akun</span>
              </button>
            </div>
          </div>
        </div>

        {/* Logout Confirm */}
        <IonAlert
          isOpen={logoutAlertOpen}
          onDidDismiss={() => setLogoutAlertOpen(false)}
          header="Keluar Akun"
          message="Apakah Anda yakin ingin keluar dari aplikasi?"
          buttons={[
            { text: 'Batal', role: 'cancel' },
            {
              text: 'Keluar',
              role: 'destructive',
              handler: () => {
                void handleConfirmLogout();
              },
            },
          ]}
        />

        {/* Change Password Modal */}
        <IonModal isOpen={pwModalOpen} onDidDismiss={() => setPwModalOpen(false)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Ubah Kata Sandi</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setPwModalOpen(false)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <form
              onSubmit={(e) => void handleChangePassword(e)}
              style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div className="tp-input-group">
                <label className="tp-input-label">Kata Sandi Lama</label>
                <div className="tp-input-box">
                  <input
                    type="password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="Kata sandi saat ini"
                  />
                </div>
              </div>

              <div className="tp-input-group">
                <label className="tp-input-label">Kata Sandi Baru</label>
                <div className="tp-input-box">
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    required
                  />
                </div>
              </div>

              <div className="tp-input-group">
                <label className="tp-input-label">Konfirmasi Kata Sandi Baru</label>
                <div className="tp-input-box">
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className={`tp-pill-button ${savingPw ? 'tp-btn-disabled' : 'tp-btn-primary'}`}
                disabled={savingPw}
              >
                {savingPw ? <IonSpinner name="crescent" /> : <span>Simpan Kata Sandi</span>}
              </button>
            </form>
          </IonContent>
        </IonModal>

        {/* Server URL Modal */}
        <IonModal isOpen={urlModalOpen} onDidDismiss={() => setUrlModalOpen(false)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Pengaturan URL Server</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setUrlModalOpen(false)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <div style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="tp-input-group">
                <label className="tp-input-label">URL API Server</label>
                <div className="tp-input-box">
                  <IonIcon icon={globeOutline} style={{ fontSize: '18px', color: '#64748B' }} />
                  <input
                    type="url"
                    value={baseUrlInput}
                    onChange={(e) => setBaseUrlInput(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="button"
                className="tp-pill-button tp-btn-primary"
                onClick={() => {
                  setConfiguredBaseUrl(baseUrlInput);
                  setUrlModalOpen(false);
                  setToastMsg('URL API diperbarui.');
                }}
              >
                Simpan URL
              </button>
              <button
                type="button"
                className="tp-pill-button tp-btn-outline"
                onClick={() => {
                  resetConfiguredBaseUrl();
                  setBaseUrlInput(getConfiguredBaseUrl());
                  setToastMsg('URL API dikembalikan ke default.');
                }}
              >
                Kembalikan Default
              </button>
            </div>
          </IonContent>
        </IonModal>

        {/* Notification Settings Modal */}
        <IonModal isOpen={notifModalOpen} onDidDismiss={() => setNotifModalOpen(false)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Izin & Notifikasi Push</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setNotifModalOpen(false)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <div style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="tp-card-soft" style={{ padding: '14px' }}>
                <div style={{ fontSize: '12px', color: 'var(--tp-text-muted)' }}>Status Izin Browser</div>
                <div
                  style={{
                    fontSize: '14.5px',
                    fontWeight: 700,
                    marginTop: '3px',
                    color:
                      notifPermission === 'granted'
                        ? '#15803D'
                        : notifPermission === 'denied'
                          ? '#DC2626'
                          : '#B45309',
                  }}
                >
                  {notifPermission === 'granted'
                    ? 'Diizinkan'
                    : notifPermission === 'denied'
                      ? 'Diblokir Browser'
                      : notifPermission === 'unsupported'
                        ? 'Tidak Didukung'
                        : 'Belum Diaktifkan'}
                </div>

                <div style={{ fontSize: '11.5px', color: 'var(--tp-text-secondary)', marginTop: '10px' }}>
                  <div>
                    ID Perangkat Web: <b>{getOrCreateWebDeviceId()}</b>
                  </div>
                  <div style={{ marginTop: '4px', wordBreak: 'break-all' }}>
                    Token FCM:{' '}
                    <b>
                      {storedFcm
                        ? `${storedFcm.slice(0, 16)}...${storedFcm.slice(-10)}`
                        : 'Belum tersedia'}
                    </b>
                  </div>
                </div>
              </div>

              {!isFirebaseWebPushConfigured() && (
                <div className="tp-card-soft" style={{ padding: '12px 14px', background: '#FEF3C7', borderColor: '#FDE68A', fontSize: '12px', color: '#92400E' }}>
                  Konfigurasi Firebase (<code>VITE_FIREBASE_APP_ID</code>) belum diisi di environment PWA, sehingga browser belum dapat mencetak token FCM baru.
                </div>
              )}

              {notifPermission === 'denied' && (
                <div className="tp-error-box">
                  Izin notifikasi saat ini diblokir oleh browser. Klik ikon pengaturan/gembok di bilah alamat situs lalu ubah izin Notifikasi ke <b>Izinkan</b>, kemudian tekan tombol sinkronisasi di bawah.
                </div>
              )}

              {needsIosHomeScreenForPush() && (
                <div className="tp-card-soft" style={{ padding: '12px 14px', fontSize: '12px', color: '#475569' }}>
                  Untuk Safari di iPhone/iPad, tekan tombol Share lalu pilih <b>Add to Home Screen</b> agar notifikasi push dapat diaktifkan.
                </div>
              )}

              <button
                type="button"
                className={`tp-pill-button ${notifSyncing ? 'tp-btn-disabled' : 'tp-btn-primary'}`}
                disabled={notifSyncing}
                onClick={() => {
                  setNotifSyncing(true);
                  clearNotificationBannerDismissed();
                  void requestNotificationPermissionAndSync({ isAuthenticated: true })
                    .then((res) => {
                      setNotifPermission(res.permission);
                      setStoredFcm(getStoredFcmToken());
                      setToastMsg(res.message);
                    })
                    .finally(() => setNotifSyncing(false));
                }}
              >
                {notifSyncing ? (
                  <IonSpinner name="crescent" />
                ) : (
                  <span>Aktifkan & Sinkronkan Token FCM</span>
                )}
              </button>
            </div>
          </IonContent>
        </IonModal>

        {/* About Modal */}
        <IonModal isOpen={aboutModalOpen} onDidDismiss={() => setAboutModalOpen(false)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Tentang Aplikasi</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setAboutModalOpen(false)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <div style={{ padding: '24px 18px', textAlign: 'center' }}>
              <img src="/assets/logo.svg" alt="Tirta Kahuripan" style={{ height: '72px', marginBottom: '12px' }} />
              <div style={{ fontSize: '17px', fontWeight: 700 }}>SITAMPAN PWA</div>
              <div style={{ fontSize: '13px', color: 'var(--tp-text-muted)', marginTop: '4px' }}>
                Perumda Air Minum Tirta Kahuripan Kabupaten Bogor
              </div>
              <div style={{ fontSize: '12px', color: '#B90101', fontWeight: 600, marginTop: '8px' }}>
                Versi {APP_VERSION}
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)', marginTop: '6px' }}>
                {isPwaInstalled ? 'Mode Terpasang (PWA Standalone)' : 'Mode Browser Web'}
              </div>
              {needPwaRefresh && (
                <button
                  type="button"
                  className="tp-pill-button tp-btn-primary"
                  style={{ marginTop: '14px' }}
                  onClick={() => void applyPwaUpdate()}
                >
                  <IonIcon icon={refreshOutline} style={{ fontSize: '17px' }} />
                  <span>Perbarui Versi Aplikasi</span>
                </button>
              )}
            </div>
          </IonContent>
        </IonModal>

        <PwaInstallGuideModal
          isOpen={installGuideOpen}
          onDismiss={() => setInstallGuideOpen(false)}
          onOutcome={(outcome) => {
            if (outcome === 'accepted') {
              setToastMsg('Aplikasi SITAMPAN berhasil dipasang.');
            }
          }}
        />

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

const AkunMenuRow: React.FC<{
  icon: string;
  title: string;
  subtitle: string;
  onClick: () => void;
}> = ({ icon, title, subtitle, onClick }) => (
  <div
    className="tp-card-soft"
    onClick={onClick}
    role="button"
    style={{
      padding: '13px 14px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
      cursor: 'pointer',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
      <div
        style={{
          width: '38px',
          height: '38px',
          borderRadius: '10px',
          background: '#FEF2F2',
          color: '#B90101',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <IonIcon icon={icon} style={{ fontSize: '19px' }} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
          {title}
        </div>
        <div
          style={{
            fontSize: '11.5px',
            color: 'var(--tp-text-muted)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {subtitle}
        </div>
      </div>
    </div>
    <IonIcon icon={chevronForwardOutline} style={{ fontSize: '18px', color: '#94A3B8', flexShrink: 0 }} />
  </div>
);
