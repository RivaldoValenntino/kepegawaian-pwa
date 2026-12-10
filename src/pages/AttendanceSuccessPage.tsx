import React, { useEffect, useState } from 'react';
import { IonContent, IonIcon, IonPage } from '@ionic/react';
import { checkmarkCircle, cloudUploadOutline, homeOutline } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { subscribePhotoQueue } from '../services/photoUploadQueue';
import { useAttendanceStore } from '../stores/attendanceStore';

export const AttendanceSuccessPage: React.FC = () => {
  const history = useHistory();
  const result = useAttendanceStore((s) => s.lastUploadResult);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!result) {
      history.replace('/tabs/beranda');
    }
  }, [result, history]);

  useEffect(() => {
    return subscribePhotoQueue((items) => setPendingCount(items.length));
  }, []);

  if (!result) return null;

  const isPulang = result.status?.toLowerCase().includes('pulang');

  return (
    <IonPage>
      <IonContent>
        <div
          style={{
            minHeight: '100%',
            background: '#FFFFFF',
            padding: '24px 18px 32px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <img
            src={isPulang ? '/assets/ic_absen_keluar.svg' : '/assets/ic_absen_masuk.svg'}
            alt="Presensi Tersimpan"
            style={{ height: '165px', width: 'auto' }}
          />

          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#DCFCE7',
                color: '#15803D',
                padding: '5px 12px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                marginBottom: '8px',
              }}
            >
              <IonIcon icon={checkmarkCircle} style={{ fontSize: '16px' }} />
              <span>Presensi Berhasil Disimpan!</span>
            </div>

            <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
              {result.status || 'Tercatat'}
            </div>

            <div
              style={{
                fontSize: '12px',
                color: pendingCount > 0 ? '#B90101' : 'var(--tp-text-muted)',
                marginTop: '6px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <IonIcon icon={cloudUploadOutline} style={{ fontSize: '15px' }} />
              <span>
                {pendingCount > 0
                  ? 'Foto bukti sedang diunggah di latar belakang...'
                  : 'Semua foto bukti telah tersinkron dengan server.'}
              </span>
            </div>
          </div>

          <div
            className="tp-card-soft"
            style={{
              width: '100%',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              background: '#F8FAFD',
            }}
          >
            <DetailRow label="Nama Pegawai" value={result.name} />
            <DetailRow label="NUP" value={result.nup} />
            <DetailRow label="Bagian" value={result.department} />
            <DetailRow label="Jabatan" value={result.position} />
            <DetailRow label="Kantor" value={result.office} />
            <DetailRow label="Tanggal" value={result.date} />
            <DetailRow label="Jam Tercatat" value={result.time} />
            <DetailRow label="Status Lokasi" value={result.location} />
            {result.reason && result.reason !== '-' && (
              <DetailRow label="Keterangan" value={result.reason} />
            )}
          </div>

          <div style={{ width: '100%', marginTop: '6px' }}>
            <button
              type="button"
              className="tp-pill-button tp-btn-primary"
              onClick={() => history.replace('/tabs/beranda')}
              style={{ minHeight: '48px', fontSize: '15px' }}
            >
              <IonIcon icon={homeOutline} style={{ fontSize: '18px' }} />
              <span>Kembali ke Beranda</span>
            </button>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

const DetailRow: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: '12px',
      fontSize: '12.5px',
      borderBottom: '1px solid #E2E8F0',
      paddingBottom: '7px',
    }}
  >
    <span style={{ color: 'var(--tp-text-muted)' }}>{label}</span>
    <span style={{ fontWeight: 600, color: 'var(--tp-text-primary)', textAlign: 'right' }}>
      {value || '-'}
    </span>
  </div>
);
