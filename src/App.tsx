import React, { useEffect, useRef, useState } from 'react';
import { IonApp, IonRouterOutlet, IonToast, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Redirect, Route, RouteProps } from 'react-router-dom';
import { OfflineStatusBanner } from './components/OfflineStatusBanner';
import { AttendanceSuccessPage } from './pages/AttendanceSuccessPage';
import { BerkasPage } from './pages/BerkasPage';
import { CameraFlowPage } from './pages/CameraFlowPage';
import { DataDiriPage } from './pages/DataDiriPage';
import { InfoGajiPage } from './pages/InfoGajiPage';
import { IzinAbsenLuarPage } from './pages/IzinAbsenLuarPage';
import { IzinPage } from './pages/IzinPage';
import { LemburPage } from './pages/LemburPage';
import { LoginPage } from './pages/LoginPage';
import { NotifikasiPage } from './pages/NotifikasiPage';
import { PengumumanPage } from './pages/PengumumanPage';
import { RiwayatPage } from './pages/RiwayatPage';
import { StaffAttendancePage } from './pages/StaffAttendancePage';
import { TabsShell } from './pages/TabsShell';
import { VerifikasiAbsenLemburPage } from './pages/VerifikasiAbsenLemburPage';
import { VerifikasiAbsenLuarPage } from './pages/VerifikasiAbsenLuarPage';
import { VerifikasiPengajuanPage } from './pages/VerifikasiPengajuanPage';
import { WelcomePage } from './pages/WelcomePage';
import {
  listenForegroundFcmMessages,
  syncGrantedFcmTokenSilently,
} from './services/fcmService';
import {
  processPhotoUploadQueue,
  subscribePhotoQueueErrors,
} from './services/photoUploadQueue';
import { useAttendanceStore } from './stores/attendanceStore';
import { useAuthStore } from './stores/authStore';
import { initPwaListeners, usePwaStore } from './stores/pwaStore';

setupIonicReact({
  mode: 'md',
  animated: true,
});

const PrivateRoute: React.FC<RouteProps> = ({ component: Component, render, ...rest }) => {
  const token = useAuthStore((s) => s.token);
  return (
    <Route
      {...rest}
      render={(props) => {
        if (!token) {
          return <Redirect to="/login" />;
        }
        if (Component) {
          return <Component {...props} />;
        }
        if (render) {
          return render(props);
        }
        return null;
      }}
    />
  );
};

export const App: React.FC = () => {
  const token = useAuthStore((s) => s.token);
  const [pushToast, setPushToast] = useState<string | null>(null);
  const [connectionToast, setConnectionToast] = useState<string | null>(null);

  const isOnline = usePwaStore((s) => s.isOnline);
  const needRefresh = usePwaStore((s) => s.needRefresh);
  const offlineReady = usePwaStore((s) => s.offlineReady);
  const applyUpdate = usePwaStore((s) => s.applyUpdate);
  const dismissNeedRefresh = usePwaStore((s) => s.dismissNeedRefresh);
  const setOfflineReady = usePwaStore((s) => s.setOfflineReady);

  const prevOnlineRef = useRef(isOnline);

  useEffect(() => {
    return initPwaListeners();
  }, []);

  useEffect(() => {
    if (!prevOnlineRef.current && isOnline) {
      setConnectionToast('Koneksi kembali tersambung.');
    }
    prevOnlineRef.current = isOnline;
  }, [isOnline]);

  useEffect(() => {
    if (!token) return;
    void processPhotoUploadQueue();
    void syncGrantedFcmTokenSilently();

    let unsubForeground: (() => void) | null = null;
    let active = true;
    void listenForegroundFcmMessages((payload) => {
      void useAttendanceStore.getState().refreshNotificationsCount();
      const text = [payload.title, payload.body].filter(Boolean).join(' — ');
      if (text) {
        setPushToast(text);
      }
    }).then((unsub) => {
      if (active) {
        unsubForeground = unsub;
      } else {
        unsub();
      }
    });

    const unsubQueueErr = subscribePhotoQueueErrors((msg) => {
      if (msg) {
        setPushToast(msg);
      }
    });

    const handleOnline = () => {
      void processPhotoUploadQueue();
      void syncGrantedFcmTokenSilently();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      unsubQueueErr();
      if (unsubForeground) unsubForeground();
    };
  }, [token]);

  return (
    <IonApp>
      <OfflineStatusBanner />
      <IonReactRouter>
        <IonRouterOutlet>
          <Route exact path="/" component={WelcomePage} />
          <Route
            exact
            path="/login"
            render={() => (token ? <Redirect to="/tabs/beranda" /> : <LoginPage />)}
          />
          <PrivateRoute path="/tabs" component={TabsShell} />
          <PrivateRoute exact path="/riwayat-absen" component={RiwayatPage} />
          <PrivateRoute exact path="/absen-lembur" component={LemburPage} />
          <PrivateRoute exact path="/informasi-data-diri" component={DataDiriPage} />
          <PrivateRoute exact path="/pengumuman" component={PengumumanPage} />
          <PrivateRoute exact path="/absen-staff-terkait" component={StaffAttendancePage} />
          <PrivateRoute exact path="/informasi-gaji" component={InfoGajiPage} />
          <PrivateRoute exact path="/pengajuan-izin" component={IzinPage} />
          <PrivateRoute exact path="/verifikasi-pengajuan" component={VerifikasiPengajuanPage} />
          <PrivateRoute exact path="/verifikasi-absen-luar" component={VerifikasiAbsenLuarPage} />
          <PrivateRoute exact path="/verifikasi-absen-lembur" component={VerifikasiAbsenLemburPage} />
          <PrivateRoute exact path="/izin-absen-luar" component={IzinAbsenLuarPage} />
          <PrivateRoute exact path="/berkas-pegawai" component={BerkasPage} />
          <PrivateRoute exact path="/notifikasi" component={NotifikasiPage} />
          <PrivateRoute exact path="/camera-flow" component={CameraFlowPage} />
          <PrivateRoute exact path="/attendance-success" component={AttendanceSuccessPage} />
          <Route>
            <Redirect to="/" />
          </Route>
        </IonRouterOutlet>
      </IonReactRouter>

      <IonToast
        isOpen={Boolean(pushToast)}
        message={pushToast ?? ''}
        duration={4000}
        color="dark"
        className="tp-toast"
        onDidDismiss={() => setPushToast(null)}
      />

      <IonToast
        isOpen={Boolean(connectionToast)}
        message={connectionToast ?? ''}
        duration={2600}
        color="dark"
        className="tp-toast"
        onDidDismiss={() => setConnectionToast(null)}
      />

      <IonToast
        isOpen={offlineReady}
        message="SITAMPAN siap digunakan untuk akses cepat PWA."
        duration={3000}
        color="dark"
        className="tp-toast"
        onDidDismiss={() => setOfflineReady(false)}
      />

      <IonToast
        isOpen={needRefresh}
        message="Versi baru SITAMPAN tersedia."
        duration={0}
        color="dark"
        className="tp-toast"
        buttons={[
          {
            text: 'Nanti',
            role: 'cancel',
            handler: () => dismissNeedRefresh(),
          },
          {
            text: 'Muat Ulang',
            handler: () => {
              void applyUpdate();
            },
          },
        ]}
      />
    </IonApp>
  );
};

export default App;
