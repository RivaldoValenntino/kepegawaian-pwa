import React, { useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
} from '@ionic/react';
import {
  alertCircleOutline,
  arrowBackOutline,
  closeOutline,
  eyeOffOutline,
  eyeOutline,
  globeOutline,
  lockClosedOutline,
  personOutline,
  settingsOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import {
  APP_VERSION,
  getConfiguredBaseUrl,
  getDefaultBaseUrl,
  resetConfiguredBaseUrl,
  setConfiguredBaseUrl,
} from '../config/env';
import { loginPwa } from '../services/authService';
import {
  getBrowserNotificationPermission,
  getStoredFcmToken,
  obtainWebFcmToken,
  syncFcmTokenWithServer,
} from '../services/fcmService';
import { useAuthStore } from '../stores/authStore';

export const LoginPage: React.FC = () => {
  const history = useHistory();
  const setSession = useAuthStore((s) => s.setSession);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const defaultBaseUrl = getDefaultBaseUrl();
  const [baseUrlInput, setBaseUrlInput] = useState(() => getConfiguredBaseUrl());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMessage('Username dan password wajib diisi.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      let fcmToken = getStoredFcmToken();
      if (!fcmToken && getBrowserNotificationPermission() === 'granted') {
        const freshToken = await Promise.race([
          obtainWebFcmToken().then((r) => r.token),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
        ]);
        if (freshToken) fcmToken = freshToken;
      }

      const res = await loginPwa({
        username,
        password,
        ...(fcmToken ? { device_token: fcmToken } : {}),
      });
      setSession({
        token: res.token,
        user: res.user,
        mustChangePassword: Boolean(res.must_change_password),
      });
      if (fcmToken) {
        void syncFcmTokenWithServer(fcmToken);
      }
      history.replace('/tabs/beranda');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal masuk ke akun.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveBaseUrl = () => {
    setConfiguredBaseUrl(baseUrlInput);
    setBaseUrlInput(getConfiguredBaseUrl());
    setSettingsOpen(false);
    setToastMsg('URL server API berhasil diperbarui.');
  };

  const handleResetBaseUrl = () => {
    resetConfiguredBaseUrl();
    setBaseUrlInput(getConfiguredBaseUrl());
    setToastMsg('URL server dikembalikan ke pengaturan default.');
  };

  return (
    <IonPage>
      <IonContent>
        <div
          style={{
            minHeight: '100%',
            background: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            padding: '16px 20px 24px',
          }}
        >
          {/* Top Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={() => history.push('/')}
                aria-label="Kembali ke Halaman Awal"
                style={{
                  background: '#F1F5F9',
                  border: '1px solid #E2E8F0',
                  color: 'var(--tp-text-primary)',
                  borderRadius: '10px',
                  width: '36px',
                  height: '36px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <IonIcon icon={arrowBackOutline} style={{ fontSize: '18px' }} />
              </button>
              <img
                src="/assets/logo.svg"
                alt="Tirta Kahuripan"
                style={{ height: '32px', width: 'auto' }}
              />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#B90101' }}>
                  Tirta Kahuripan
                </div>
                <div style={{ fontSize: '10.5px', color: 'var(--tp-text-muted)' }}>
                  Presensi Pegawai PWA
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setBaseUrlInput(getConfiguredBaseUrl());
                setSettingsOpen(true);
              }}
              aria-label="Pengaturan URL Server"
              style={{
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B90101',
                borderRadius: '10px',
                width: '38px',
                height: '38px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <IonIcon icon={settingsOutline} style={{ fontSize: '20px' }} />
            </button>
          </div>

          {/* Hero Illustration */}
          <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0 14px' }}>
            <img
              src="/assets/ic_login.svg"
              alt="Login Ilustrasi"
              style={{ height: '168px', width: 'auto', maxWidth: '100%' }}
            />
          </div>

          {/* Headings */}
          <div style={{ marginBottom: '18px' }}>
            <h1
              style={{
                margin: 0,
                fontSize: '21px',
                fontWeight: 700,
                color: 'var(--tp-text-primary)',
                lineHeight: 1.3,
              }}
            >
              Masuk ke Akun Anda
            </h1>
            <p
              style={{
                margin: '6px 0 0',
                fontSize: '13px',
                color: 'var(--tp-text-muted)',
                lineHeight: 1.45,
              }}
            >
              Gunakan username/NUP dan kata sandi kepegawaian Anda untuk melakukan presensi.
            </p>
          </div>

          {/* Inline Error Box */}
          {errorMessage && (
            <div className="tp-error-box" style={{ marginBottom: '14px' }}>
              <IonIcon icon={alertCircleOutline} style={{ fontSize: '18px', flexShrink: 0, marginTop: '1px' }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
            <div className="tp-input-group">
              <label className="tp-input-label" htmlFor="login-username">
                Username / NUP
              </label>
              <div className="tp-input-box">
                <IonIcon icon={personOutline} style={{ fontSize: '18px', color: '#64748B' }} />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  placeholder="Masukkan username atau NUP"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="tp-input-group">
              <label className="tp-input-label" htmlFor="login-password">
                Kata Sandi
              </label>
              <div className="tp-input-box">
                <IonIcon icon={lockClosedOutline} style={{ fontSize: '18px', color: '#64748B' }} />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#64748B',
                    padding: '4px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  <IonIcon icon={showPassword ? eyeOffOutline : eyeOutline} style={{ fontSize: '19px' }} />
                </button>
              </div>
            </div>

            <div style={{ marginTop: '8px' }}>
              <button
                type="submit"
                className={`tp-pill-button ${loading ? 'tp-btn-disabled' : 'tp-btn-primary'}`}
                disabled={loading}
                style={{ minHeight: '48px', fontSize: '15px' }}
              >
                {loading ? (
                  <>
                    <IonSpinner name="crescent" style={{ width: '18px', height: '18px', color: '#fff' }} />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>Masuk</span>
                )}
              </button>
            </div>
          </form>

          {/* Footer Version */}
          <div
            style={{
              textAlign: 'center',
              marginTop: '20px',
              paddingTop: '12px',
              fontSize: '11.5px',
              color: 'var(--tp-text-muted)',
            }}
          >
            Versi {APP_VERSION} · Perumda Air Minum Tirta Kahuripan
          </div>
        </div>

        {/* Server URL Settings Modal */}
        <IonModal isOpen={settingsOpen} onDidDismiss={() => setSettingsOpen(false)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Pengaturan URL API</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setSettingsOpen(false)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <div style={{ padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <img src="/assets/ic_setting_url.svg" alt="Pengaturan URL" style={{ height: '130px' }} />
              </div>

              <div className="tp-input-group">
                <label className="tp-input-label" htmlFor="api-base-url-input">
                  URL Server API Kahuripan
                </label>
                <div className="tp-input-box">
                  <IonIcon icon={globeOutline} style={{ fontSize: '18px', color: '#64748B' }} />
                  <input
                    id="api-base-url-input"
                    type="url"
                    value={baseUrlInput}
                    onChange={(e) => setBaseUrlInput(e.target.value)}
                    placeholder={defaultBaseUrl}
                  />
                </div>
                <span style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)' }}>
                  Default aktif: {defaultBaseUrl}
                </span>
              </div>

              <button type="button" className="tp-pill-button tp-btn-primary" onClick={handleSaveBaseUrl}>
                Simpan Pengaturan
              </button>

              <button type="button" className="tp-pill-button tp-btn-outline" onClick={handleResetBaseUrl}>
                Kembalikan Default
              </button>
            </div>
          </IonContent>
        </IonModal>

        <IonToast
          isOpen={Boolean(toastMsg)}
          message={toastMsg ?? ''}
          duration={2600}
          color="dark"
          className="tp-toast"
          onDidDismiss={() => setToastMsg(null)}
        />
      </IonContent>
    </IonPage>
  );
};
