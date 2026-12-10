import React, { useEffect, useState } from 'react';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { alertCircleOutline, checkmarkCircleOutline } from 'ionicons/icons';
import { fetchRefKelainan } from '../services/attendanceService';
import { Select2Field } from './Select2Field';

interface AnomaliSheetProps {
  isOpen: boolean;
  isMasuk: boolean;
  requireDropdown: boolean;
  onCancel: () => void;
  onConfirm: (selectedAnomaly?: string) => void;
}

export const AnomaliSheet: React.FC<AnomaliSheetProps> = ({
  isOpen,
  isMasuk,
  requireDropdown,
  onCancel,
  onConfirm,
}) => {
  const [options, setOptions] = useState<string[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !requireDropdown) {
      return;
    }
    let active = true;
    setLoadingOptions(true);
    setFetchError(null);
    setSelected('');

    fetchRefKelainan(isMasuk ? 'luar-masuk' : 'luar-pulang')
      .then((list) => {
        if (!active) return;
        setOptions(list);
        if (list.length > 0) {
          setSelected(list[0]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setFetchError(err instanceof Error ? err.message : 'Gagal memuat referensi alasan.');
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, isMasuk, requireDropdown]);

  const canProceed = !requireDropdown || (!loadingOptions && selected.trim().length > 0);

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onCancel} className="tp-sheet-modal">
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>
            Konfirmasi Keterlambatan / Anomali
          </IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <div
          style={{
            padding: '20px 18px 28px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <img
            src="/assets/ic_telat.svg"
            alt="Konfirmasi Terlambat"
            style={{ height: '148px', width: 'auto' }}
          />

          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
              {isMasuk ? 'Anda Tercatat Terlambat' : 'Konfirmasi Presensi'}
            </div>
            <div
              style={{
                fontSize: '12.5px',
                color: 'var(--tp-text-secondary)',
                marginTop: '6px',
                lineHeight: 1.5,
              }}
            >
              {requireDropdown
                ? 'Presensi dilakukan di luar radius kantor dan di luar batas toleransi waktu. Pilih alasan di bawah untuk melanjutkan.'
                : 'Anda terdeteksi melewati batas toleransi waktu masuk. Lanjutkan untuk menyimpan presensi Anda.'}
            </div>
          </div>

          {requireDropdown && (
            <div style={{ width: '100%' }}>
              <label className="tp-input-label" style={{ display: 'block', marginBottom: '6px' }}>
                Alasan Keterlambatan / Luar Area
              </label>
              {loadingOptions ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px',
                    border: '1px solid var(--tp-border-light)',
                    borderRadius: '12px',
                    fontSize: '13px',
                    color: 'var(--tp-text-muted)',
                  }}
                >
                  <IonSpinner name="dots" />
                  <span>Memuat daftar alasan...</span>
                </div>
              ) : fetchError ? (
                <div className="tp-error-box">
                  <IonIcon icon={alertCircleOutline} style={{ fontSize: '18px', flexShrink: 0 }} />
                  <span>{fetchError}</span>
                </div>
              ) : (
                <Select2Field
                  ariaLabel="Pilih alasan keterlambatan"
                  placeholder="-- Pilih Alasan --"
                  searchPlaceholder="Cari alasan keterlambatan..."
                  value={selected}
                  onChange={setSelected}
                  options={options.map((opt) => ({ value: opt, label: opt }))}
                />
              )}
            </div>
          )}

          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              className={`tp-pill-button ${canProceed ? 'tp-btn-primary' : 'tp-btn-disabled'}`}
              disabled={!canProceed}
              onClick={() => onConfirm(requireDropdown ? selected : undefined)}
            >
              <IonIcon icon={checkmarkCircleOutline} style={{ fontSize: '18px' }} />
              <span>Lanjutkan Presensi</span>
            </button>

            <IonButton fill="clear" color="medium" onClick={onCancel}>
              Batal
            </IonButton>
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
};
