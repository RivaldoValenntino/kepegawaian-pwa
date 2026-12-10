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
  businessOutline,
  checkmarkCircleOutline,
  closeOutline,
  locateOutline,
  locationOutline,
  starOutline,
} from 'ionicons/icons';
import {
  EvaluatedLocation,
  EvaluatedOffice,
  formatDistanceMeters,
  listPermittedOffices,
} from '../lib/geo';
import { AbsensiRulesData, GeoFix } from '../types/api';

interface LocationListModalProps {
  isOpen: boolean;
  onDismiss: () => void;
  rules: AbsensiRulesData | null;
  geoFix: GeoFix | null;
  locationEval: EvaluatedLocation | null;
  onRefreshLocation?: () => void;
}

export const LocationListModal: React.FC<LocationListModalProps> = ({
  isOpen,
  onDismiss,
  rules,
  geoFix,
  locationEval,
  onRefreshLocation,
}) => {
  const offices: EvaluatedOffice[] =
    locationEval?.evaluatedOffices.length
      ? locationEval.evaluatedOffices
      : listPermittedOffices(rules?.locations ?? []);

  const mainOffice =
    locationEval?.mainOffice ?? offices.find((o) => o.isMain) ?? null;
  const nearestOffice = offices[0] ?? null;
  const canAbsenLuar = Number(rules?.is_absenluar ?? 0) === 1;

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onDismiss} className="tp-sheet-modal">
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>
            Daftar Lokasi Kantor Presensi
          </IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onDismiss} color="light">
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* GPS & Main/Nearest Overview */}
          <div className="tp-card-soft" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 700 }}>
                <IonIcon icon={locateOutline} style={{ fontSize: '17px', color: '#B90101' }} />
                <span>Status GPS Anda</span>
              </div>
              {onRefreshLocation && (
                <button
                  type="button"
                  onClick={onRefreshLocation}
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: '8px',
                    padding: '4px 9px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#B90101',
                    cursor: 'pointer',
                  }}
                >
                  Perbarui GPS
                </button>
              )}
            </div>

            <div style={{ fontSize: '11.5px', color: 'var(--tp-text-secondary)' }}>
              {geoFix
                ? `Koordinat: ${geoFix.latitude.toFixed(5)}, ${geoFix.longitude.toFixed(5)} (Akurasi ±${Math.round(geoFix.accuracy)} m)`
                : 'Koordinat GPS belum tersedia.'}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {mainOffice && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '4px 9px',
                    borderRadius: '999px',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#B90101',
                  }}
                >
                  Kantor Utama: {mainOffice.offName}
                  {mainOffice.distanceMeters !== null
                    ? ` (${formatDistanceMeters(mainOffice.distanceMeters)})`
                    : ''}
                </span>
              )}

              {nearestOffice && nearestOffice.distanceMeters !== null && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '4px 9px',
                    borderRadius: '999px',
                    background: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    color: '#B45309',
                  }}
                >
                  Terdekat: {nearestOffice.offName} ({formatDistanceMeters(nearestOffice.distanceMeters)})
                </span>
              )}
            </div>

            <div style={{ fontSize: '11.5px', color: canAbsenLuar ? '#15803D' : '#92400E', fontWeight: 500 }}>
              {canAbsenLuar
                ? 'Izin presensi di luar area kantor: Aktif (dengan foto lokasi & surat/kondisi).'
                : 'Izin presensi di luar area kantor: Tidak aktif (wajib di dalam salah satu radius kantor di bawah).'}
            </div>
          </div>

          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
            Lokasi Diizinkan ({offices.length} Kantor)
          </div>

          {offices.length === 0 ? (
            <div
              className="tp-card-soft"
              style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
            >
              <IonIcon icon={locationOutline} style={{ fontSize: '34px', marginBottom: '6px' }} />
              <div style={{ fontSize: '13px', fontWeight: 600 }}>
                Belum ada daftar lokasi kantor terdaftar
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {offices.map((item, idx) => {
                const isNearest = idx === 0 && item.distanceMeters !== null;
                return (
                  <div
                    key={`${item.offId}-${item.offName}-${idx}`}
                    className="tp-card-soft"
                    style={{
                      padding: '12px 14px',
                      borderColor: item.isWithinRadius
                        ? '#86EFAC'
                        : item.isMain
                          ? '#FECACA'
                          : 'var(--tp-border-light)',
                      background: item.isWithinRadius ? '#F0FDF4' : '#FFFFFF',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                        <IonIcon
                          icon={item.isWithinRadius ? checkmarkCircleOutline : businessOutline}
                          style={{
                            fontSize: '18px',
                            color: item.isWithinRadius ? '#15803D' : '#B90101',
                            flexShrink: 0,
                          }}
                        />
                        <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                          {item.offName}
                        </div>
                      </div>

                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          flexShrink: 0,
                          background: item.isWithinRadius ? '#DCFCE7' : '#F1F5F9',
                          color: item.isWithinRadius ? '#15803D' : '#64748B',
                        }}
                      >
                        {item.isWithinRadius ? 'Dalam Radius' : 'Di Luar Radius'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                      {item.isMain && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#FEF2F2',
                            color: '#B90101',
                            border: '1px solid #FECACA',
                          }}
                        >
                          <IonIcon icon={starOutline} style={{ fontSize: '11px' }} />
                          Kantor Utama
                        </span>
                      )}

                      {isNearest && (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#FEF3C7',
                            color: '#B45309',
                          }}
                        >
                          Terdekat dari Anda
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                        fontSize: '12px',
                        color: 'var(--tp-text-secondary)',
                      }}
                    >
                      <span>
                        Jarak:{' '}
                        <b>
                          {item.distanceMeters !== null
                            ? formatDistanceMeters(item.distanceMeters)
                            : 'Menunggu GPS'}
                        </b>
                      </span>
                      <span>
                        Batas Radius: <b>{item.radiusMeters} m</b>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </IonContent>
    </IonModal>
  );
};
