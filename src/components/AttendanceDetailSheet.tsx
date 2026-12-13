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
import { closeOutline } from 'ionicons/icons';
import { AttendancePhotoSlot } from './AttendancePhoto';
import { resolveAttendanceStatusBadge } from '../domain/attendanceStatusVisual';
import { formatTimeNoSeconds, hasRealAttendanceTime } from '../lib/time';
import { RiwayatAbsenItem, RiwayatLemburItem } from '../types/api';

type HistoryDetailItem =
  | { kind: 'ABSEN'; item: RiwayatAbsenItem }
  | { kind: 'LEMBUR'; item: RiwayatLemburItem };

interface AttendanceDetailSheetProps {
  detail: HistoryDetailItem | null;
  onDismiss: () => void;
  onPreviewPhoto: (url: string, title: string) => void;
}

export const AttendanceDetailSheet: React.FC<AttendanceDetailSheetProps> = ({
  detail,
  onDismiss,
  onPreviewPhoto,
}) => {
  if (!detail) {
    return <IonModal isOpen={false} onDidDismiss={onDismiss} />;
  }

  const item = detail.item;
  const statusVis = resolveAttendanceStatusBadge({
    status: item.status,
    color: item.color,
    isApprove: item.is_approve,
    isRejected: item.is_rejected,
  });

  return (
    <IonModal isOpen={Boolean(detail)} onDidDismiss={onDismiss} className="tp-sheet-modal">
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>
            {detail.kind === 'LEMBUR' ? 'Detail Presensi Lembur' : 'Detail Presensi Harian'}
          </IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onDismiss} color="light">
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <div style={{ padding: '14px 16px 28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <img src="/assets/ic_swipe_indicator.svg" alt="" style={{ width: '48px', height: '7px' }} />
          </div>

          <div
            className="tp-card-soft"
            style={{
              padding: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div>
              <div style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)' }}>Tanggal</div>
              <div style={{ fontSize: '14.5px', fontWeight: 700 }}>{item.date || '-'}</div>
            </div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: '999px',
                background: statusVis.background,
                color: statusVis.color,
              }}
            >
              {statusVis.label}
            </span>
          </div>

          {item.catatan_verifikasi && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: statusVis.isRejected ? '#FEF2F2' : '#FFFBEB',
                border: `1px solid ${statusVis.isRejected ? '#FECACA' : '#FDE68A'}`,
                color: statusVis.isRejected ? '#991B1B' : '#92400E',
                fontSize: '12.5px',
                lineHeight: 1.45,
              }}
            >
              <strong>Catatan Verifikasi:</strong> {item.catatan_verifikasi}
            </div>
          )}

          <div className="tp-card-soft" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {detail.kind === 'ABSEN' && detail.item.office && (
              <InfoRow label="Kantor" value={detail.item.office} />
            )}
            <InfoRow
              label="Jam Masuk"
              value={hasRealAttendanceTime(item.inpresent) ? formatTimeNoSeconds(item.inpresent) : '-'}
            />
            <InfoRow
              label="Jam Pulang"
              value={hasRealAttendanceTime(item.outpresent) ? formatTimeNoSeconds(item.outpresent) : '-'}
            />
            {item.inmedia && <InfoRow label="Media Masuk" value={item.inmedia} />}
            {item.outmedia && <InfoRow label="Media Pulang" value={item.outmedia} />}
            {detail.kind === 'ABSEN' && detail.item.kelainan_masuk && (
              <InfoRow label="Keterangan Masuk" value={detail.item.kelainan_masuk} />
            )}
            {detail.kind === 'ABSEN' && detail.item.kelainan_pulang && (
              <InfoRow label="Keterangan Pulang" value={detail.item.kelainan_pulang} />
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {[
              { label: 'Foto Masuk', url: item.inphoto },
              { label: 'Foto Pulang', url: item.outphoto },
            ].map((slot) => (
              <div key={slot.label} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, textAlign: 'center' }}>{slot.label}</div>
                <AttendancePhotoSlot
                  rawUrl={slot.url}
                  alt={slot.label}
                  previewTitle={`${slot.label} · ${item.date}`}
                  onPreview={onPreviewPhoto}
                  slotClassName="tp-photo-slot"
                  fallbackPadding="24px"
                />
              </div>
            ))}
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: '12px',
      fontSize: '12.5px',
      borderBottom: '1px solid #F1F5F9',
      paddingBottom: '6px',
    }}
  >
    <span style={{ color: 'var(--tp-text-muted)' }}>{label}</span>
    <span style={{ fontWeight: 600, color: 'var(--tp-text-primary)', textAlign: 'right' }}>
      {value}
    </span>
  </div>
);
