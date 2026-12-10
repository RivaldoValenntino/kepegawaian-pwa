import React from 'react';
import { IonContent, IonPage } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { APP_VERSION } from '../config/env';
import { useAuthStore } from '../stores/authStore';

export const WelcomePage: React.FC = () => {
  const history = useHistory();
  const token = useAuthStore((s) => s.token);

  const handleContinue = () => {
    if (token) {
      history.push('/tabs/beranda');
      return;
    }
    history.push('/login');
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
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px 22px 28px',
            textAlign: 'center',
          }}
        >
          <div style={{ width: '100%', maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
              <img
                src="/assets/logo.svg"
                alt="Logo Tirta Kahuripan"
                style={{ height: '72px', width: 'auto', display: 'block' }}
              />
            </div>

            <h1
              style={{
                margin: '0 0 18px',
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--tp-text-primary)',
                lineHeight: 1.35,
              }}
            >
              Selamat Datang di aplikasi Presensi SITAMPAN
            </h1>

            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
              <img
                src="/assets/ic_splash_screen.svg"
                alt="Ilustrasi Selamat Datang"
                style={{ height: '240px', width: 'auto', maxWidth: '100%' }}
              />
            </div>

            <p
              style={{
                margin: '0 0 24px',
                fontSize: '13.5px',
                color: 'var(--tp-text-secondary)',
                lineHeight: 1.5,
              }}
            >
              Silahkan masuk untuk menggunakan aplikasi presensi.
            </p>

            <button
              type="button"
              className="tp-pill-button tp-btn-primary"
              onClick={handleContinue}
              style={{ minHeight: '48px', fontSize: '15px' }}
            >
              <span>{token ? 'Lanjutkan ke Beranda' : 'Masuk'}</span>
            </button>

            <div
              style={{
                marginTop: '20px',
                fontSize: '11.5px',
                color: 'var(--tp-text-muted)',
              }}
            >
              Versi {APP_VERSION} · Perumda Air Minum Tirta Kahuripan
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};
