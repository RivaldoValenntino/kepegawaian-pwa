import React from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  closeOutline,
  locationOutline,
  logInOutline,
  logOutOutline,
  openOutline,
} from 'ionicons/icons';
import { AttendancePhotoSlot } from './AttendancePhoto';
import { isPlaceholderPhotoUrl } from '../config/env';
import { formatTimeNoSeconds, hasRealAttendanceTime } from '../lib/time';

export type AttendanceVerifyModalMode = 'approve' | 'reject' | 'unverify';

interface PhotoTripleProps {
  title: string;
  isCheckOut?: boolean;
  time?: string | null;
  isOutside: boolean;
  latitude?: string | null;
  longitude?: string | null;
  faceUrl?: string | null;
  locationUrl?: string | null;
  letterUrl?: string | null;
  employeeName: string;
  showAllThreeSlots?: boolean;
  onPreview: (url: string, title: string) => void;
}

function hasValidCoords(lat?: string | null, lng?: string | null): boolean {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  return (
    Boolean(lat && lng) &&
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    (latNum !== 0 || lngNum !== 0)
  );
}

export const VerifikasiPhotoSessionBlock: React.FC<PhotoTripleProps> = ({
  title,
  isCheckOut = false,
  time,
  isOutside,
  latitude,
  longitude,
  faceUrl,
  locationUrl,
  letterUrl,
  employeeName,
  showAllThreeSlots,
  onPreview,
}) => {
  const hasExtras = !isPlaceholderPhotoUrl(locationUrl) || !isPlaceholderPhotoUrl(letterUrl);
  const renderTriple = showAllThreeSlots ?? (isOutside || hasExtras);
  const coordsReady = hasValidCoords(latitude, longitude);
  const formattedTime = hasRealAttendanceTime(time) ? formatTimeNoSeconds(time) : '00:00';

  const slots = renderTriple
    ? [
        { label: 'Foto Wajah', url: faceUrl },
        { label: 'Foto Lokasi', url: locationUrl },
        { label: 'Foto Surat', url: letterUrl },
      ]
    : [{ label: 'Foto Wajah', url: faceUrl }];

  return (
    <div
      style={{
        background: '#F8FAFD',
        border: '1px solid #E2E8F0',
        borderRadius: '10px',
        padding: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#0F172A' }}>
          <IonIcon
            icon={isCheckOut ? logOutOutline : logInOutline}
            style={{ fontSize: '15px', color: isCheckOut ? '#B90101' : '#15803D' }}
          />
          <span>
            {title}: {formattedTime} WIB
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              fontSize: '10.5px',
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: '999px',
              background: isOutside ? '#FEF3C7' : '#DCFCE7',
              color: isOutside ? '#B45309' : '#15803D',
            }}
          >
            {isOutside ? 'Luar Kantor' : 'Dalam Kantor'}
          </span>

          {coordsReady && (
            <a
              href={`https://www.google.com/maps?q=${encodeURIComponent(`${latitude},${longitude}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '10.5px',
                fontWeight: 600,
                color: '#1D4ED8',
                textDecoration: 'none',
              }}
            >
              <IonIcon icon={locationOutline} style={{ fontSize: '13px' }} />
              <span>Peta</span>
              <IonIcon icon={openOutline} style={{ fontSize: '11px' }} />
            </a>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: renderTriple ? 'repeat(3, minmax(0, 1fr))' : 'minmax(0, 120px)',
          gap: '8px',
        }}
      >
        {slots.map((slot) => (
          <div key={slot.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#475569', textAlign: 'center' }}>
              {slot.label}
            </div>
            <AttendancePhotoSlot
              rawUrl={slot.url}
              alt={`${slot.label} ${title}`}
              previewTitle={`${slot.label} (${title}) · ${employeeName}`}
              onPreview={onPreview}
              slotStyle={{
                height: '86px',
                borderRadius: '10px',
              }}
              fallbackPadding="14px"
              showZoomBadge
            />
          </div>
        ))}
      </div>
    </div>
  );
};

interface VerifikasiDecisionModalProps {
  isOpen: boolean;
  mode: AttendanceVerifyModalMode | null;
  titleMap?: Partial<Record<AttendanceVerifyModalMode, string>>;
  subjectName: string;
  subjectSubtitle?: string;
  note: string;
  onNoteChange: (val: string) => void;
  submitting: boolean;
  onDismiss: () => void;
  onConfirm: () => void;
}

export const VerifikasiDecisionModal: React.FC<VerifikasiDecisionModalProps> = ({
  isOpen,
  mode,
  titleMap,
  subjectName,
  subjectSubtitle,
  note,
  onNoteChange,
  submitting,
  onDismiss,
  onConfirm,
}) => {
  const headerTitle =
    mode === 'approve'
      ? titleMap?.approve || 'Konfirmasi Setujui Presensi'
      : mode === 'reject'
        ? titleMap?.reject || 'Konfirmasi Tolak (Absen Tidak Sah)'
        : titleMap?.unverify || 'Batalkan Verifikasi Presensi';

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={() => {
        if (!submitting) onDismiss();
      }}
      className="tp-sheet-modal"
    >
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>{headerTitle}</IonTitle>
          <IonButtons slot="end">
            <IonButton
              onClick={() => {
                if (!submitting) onDismiss();
              }}
              color="light"
            >
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        {mode && (
          <div style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="tp-card-soft" style={{ padding: '12px 14px', fontSize: '13px' }}>
              <div style={{ fontWeight: 700, color: '#0F172A' }}>{subjectName}</div>
              {subjectSubtitle && (
                <div style={{ color: '#475569', marginTop: '2px' }}>{subjectSubtitle}</div>
              )}
            </div>

            {mode === 'reject' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#991B1B',
                  fontSize: '12.5px',
                  lineHeight: 1.45,
                }}
              >
                <IonIcon icon={alertCircleOutline} style={{ fontSize: '17px', flexShrink: 0, marginTop: '1px' }} />
                <span>
                  Penolakan menandai presensi ini sebagai <strong>Absen Tidak Sah</strong> dan mengirimkan
                  notifikasi ke pegawai terkait.
                </span>
              </div>
            )}

            {mode === 'approve' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  color: '#166534',
                  fontSize: '12.5px',
                  lineHeight: 1.45,
                }}
              >
                <IonIcon icon={checkmarkCircleOutline} style={{ fontSize: '17px', flexShrink: 0, marginTop: '1px' }} />
                <span>
                  Menyetujui presensi menandai kehadiran ini sebagai <strong>Sah</strong> dan memberi notifikasi
                  kepada pegawai.
                </span>
              </div>
            )}

            {mode === 'unverify' ? (
              <div style={{ fontSize: '13.5px', color: '#334155', lineHeight: 1.5 }}>
                Apakah Anda yakin ingin membatalkan keputusan verifikasi pada data presensi ini? Status akan
                dikembalikan ke tab <strong>Menunggu</strong>.
              </div>
            ) : (
              <div className="tp-input-group">
                <label className="tp-input-label" htmlFor="verifikasi-decision-note">
                  {mode === 'reject'
                    ? 'Catatan / Alasan Penolakan (Disarankan)'
                    : 'Catatan Verifikasi (Opsional)'}
                </label>
                <div className="tp-input-box" style={{ padding: '10px 14px', minHeight: '84px' }}>
                  <textarea
                    id="verifikasi-decision-note"
                    rows={3}
                    value={note}
                    onChange={(e) => onNoteChange(e.target.value)}
                    placeholder={
                      mode === 'reject'
                        ? 'Tuliskan alasan penolakan (mis. surat tugas tidak terbaca atau lokasi tidak sesuai)...'
                        : 'Tuliskan catatan verifikasi jika perlu...'
                    }
                    style={{
                      width: '100%',
                      border: 'none',
                      outline: 'none',
                      resize: 'vertical',
                      fontFamily: 'var(--ion-font-family)',
                      fontSize: '14px',
                      background: 'transparent',
                    }}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                type="button"
                className="tp-pill-button tp-btn-outline"
                disabled={submitting}
                onClick={onDismiss}
              >
                Batal
              </button>
              <button
                type="button"
                className={`tp-pill-button ${submitting ? 'tp-btn-disabled' : 'tp-btn-primary'}`}
                disabled={submitting}
                style={
                  mode === 'approve'
                    ? { background: '#15803D', borderColor: '#15803D' }
                    : undefined
                }
                onClick={onConfirm}
              >
                {submitting ? (
                  <IonSpinner name="crescent" />
                ) : mode === 'approve' ? (
                  <span>Ya, Setujui</span>
                ) : mode === 'reject' ? (
                  <span>Ya, Tolak</span>
                ) : (
                  <span>Ya, Batalkan</span>
                )}
              </button>
            </div>
          </div>
        )}
      </IonContent>
    </IonModal>
  );
};
