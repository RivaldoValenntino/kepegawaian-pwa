import React from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import {
  checkmarkCircleOutline,
  closeOutline,
  downloadOutline,
  phonePortraitOutline,
  shareOutline,
} from 'ionicons/icons';
import { PwaInstallOutcome, usePwaStore } from '../stores/pwaStore';

interface PwaInstallContentProps {
  isInstalled: boolean;
  isIosDevice: boolean;
  canPromptNative: boolean;
  showAllPlatforms?: boolean;
  onInstallClick: () => void;
  onSecondaryAction: () => void;
  secondaryLabel: string;
}

const PwaInstallContent: React.FC<PwaInstallContentProps> = ({
  isInstalled,
  isIosDevice,
  canPromptNative,
  showAllPlatforms = false,
  onInstallClick,
  onSecondaryAction,
  secondaryLabel,
}) => {
  const showAndroidSection = showAllPlatforms || !isIosDevice;
  const showIosSection = showAllPlatforms || isIosDevice;

  return (
    <div style={{ padding: '18px 16px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <img
          src="/icon-192x192.png"
          alt="Logo SITAMPAN"
          style={{
            width: '54px',
            height: '54px',
            borderRadius: '14px',
            border: '1px solid #E2E8F0',
            flexShrink: 0,
          }}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '15.5px', fontWeight: 700, color: '#0F172A' }}>
            Pasang Aplikasi SITAMPAN
          </div>
          <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px', lineHeight: 1.4 }}>
            {isInstalled
              ? 'Aplikasi sudah berjalan dalam mode terpasang (Standalone).'
              : 'Buka presensi lebih cepat langsung dari layar utama tanpa bilah alamat browser.'}
          </div>
        </div>
      </div>

      {isInstalled && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '12px',
            background: '#DCFCE7',
            border: '1px solid #BBF7D0',
            color: '#15803D',
            fontSize: '12.5px',
            fontWeight: 600,
          }}
        >
          <IonIcon icon={checkmarkCircleOutline} style={{ fontSize: '18px', flexShrink: 0 }} />
          <span>Aplikasi SITAMPAN sudah terpasang di perangkat ini.</span>
        </div>
      )}

      {!isInstalled && canPromptNative && (
        <button type="button" className="tp-pill-button tp-btn-primary" onClick={onInstallClick}>
          <IonIcon icon={downloadOutline} style={{ fontSize: '18px' }} />
          <span>Pasang Sekarang</span>
        </button>
      )}

      <div
        className="tp-card-soft"
        style={{
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          fontSize: '12.5px',
          color: '#1E293B',
        }}
      >
        {showIosSection && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontWeight: 700, color: '#B90101', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <IonIcon icon={shareOutline} style={{ fontSize: '17px' }} />
              <span>Panduan iPhone / iPad (Safari)</span>
            </div>
            <ol style={{ margin: 0, paddingLeft: '18px', lineHeight: 1.55 }}>
              <li>Pastikan halaman ini dibuka melalui browser <b>Safari</b>.</li>
              <li>Ketuk ikon <b>Bagikan (Share)</b> di bilah bawah/atas Safari.</li>
              <li>Pilih menu <b>Tambah ke Layar Utama (Add to Home Screen)</b>.</li>
              <li>Ketuk <b>Tambah</b> di pojok kanan atas untuk menyimpan ikon SITAMPAN.</li>
            </ol>
          </div>
        )}

        {showIosSection && showAndroidSection && (
          <div style={{ borderTop: '1px solid #E2E8F0' }} />
        )}

        {showAndroidSection && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontWeight: 700, color: '#B90101', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <IonIcon icon={phonePortraitOutline} style={{ fontSize: '17px' }} />
              <span>Panduan Android / Chrome / Edge / Brave</span>
            </div>
            <ol style={{ margin: 0, paddingLeft: '18px', lineHeight: 1.55 }}>
              <li>Buka di <b>jendela browser biasa</b> (bukan mode Private/Incognito) pada alamat produksi/HTTPS.</li>
              <li>Ketuk tombol menu browser (⋮) atau ikon <b>Install</b> di bilah alamat.</li>
              <li>Pilih <b>Pasang aplikasi (Install app)</b> atau <b>Tambahkan ke layar utama</b>.</li>
              <li>Konfirmasi pemasangan, lalu buka <b>SITAMPAN</b> dari layar utama perangkat Anda.</li>
            </ol>
          </div>
        )}
      </div>

      <button type="button" className="tp-pill-button tp-btn-outline" onClick={onSecondaryAction}>
        {secondaryLabel}
      </button>
    </div>
  );
};

interface PwaInstallPopupProps {
  onOutcome?: (outcome: PwaInstallOutcome) => void;
}

/**
 * Automatic session-scoped PWA install pop-up modal shown once per browser session
 * until closed/dismissed or installed.
 */
export const PwaInstallPopup: React.FC<PwaInstallPopupProps> = ({ onOutcome }) => {
  const deferredPrompt = usePwaStore((s) => s.deferredPrompt);
  const isInstalled = usePwaStore((s) => s.isInstalled);
  const isIosDevice = usePwaStore((s) => s.isIosDevice);
  const dismissed = usePwaStore((s) => s.installBannerDismissed);
  const dismissInstallBanner = usePwaStore((s) => s.dismissInstallBanner);
  const triggerInstall = usePwaStore((s) => s.triggerInstall);

  const isOpen = !isInstalled && !dismissed;

  if (!isOpen) {
    return null;
  }

  const handleInstallClick = async () => {
    const outcome = await triggerInstall();
    onOutcome?.(outcome);
    if (outcome === 'accepted') {
      dismissInstallBanner();
    }
  };

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={dismissInstallBanner}
      className="tp-sheet-modal"
      aria-label="Pop-up pasang aplikasi SITAMPAN"
    >
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Pasang SITAMPAN</IonTitle>
          <IonButtons slot="end">
            <IonButton
              onClick={dismissInstallBanner}
              color="light"
              aria-label="Tutup pop-up pasang aplikasi"
            >
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <PwaInstallContent
          isInstalled={isInstalled}
          isIosDevice={isIosDevice}
          canPromptNative={Boolean(deferredPrompt)}
          showAllPlatforms={false}
          onInstallClick={() => void handleInstallClick()}
          onSecondaryAction={dismissInstallBanner}
          secondaryLabel="Nanti Saja"
        />
      </IonContent>
    </IonModal>
  );
};

interface PwaInstallGuideModalProps {
  isOpen: boolean;
  onDismiss: () => void;
  onOutcome?: (outcome: PwaInstallOutcome) => void;
}

/**
 * On-demand PWA installation guide modal accessible anytime from Akun settings.
 */
export const PwaInstallGuideModal: React.FC<PwaInstallGuideModalProps> = ({
  isOpen,
  onDismiss,
  onOutcome,
}) => {
  const deferredPrompt = usePwaStore((s) => s.deferredPrompt);
  const isInstalled = usePwaStore((s) => s.isInstalled);
  const isIosDevice = usePwaStore((s) => s.isIosDevice);
  const triggerInstall = usePwaStore((s) => s.triggerInstall);

  const handleInstallClick = async () => {
    const outcome = await triggerInstall();
    onOutcome?.(outcome);
    if (outcome === 'accepted') {
      onDismiss();
    }
  };

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onDismiss} className="tp-sheet-modal">
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Panduan Pasang SITAMPAN</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onDismiss} color="light" aria-label="Tutup panduan pasang">
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <PwaInstallContent
          isInstalled={isInstalled}
          isIosDevice={isIosDevice}
          canPromptNative={Boolean(deferredPrompt)}
          showAllPlatforms
          onInstallClick={() => void handleInstallClick()}
          onSecondaryAction={onDismiss}
          secondaryLabel="Mengerti"
        />
      </IonContent>
    </IonModal>
  );
};
