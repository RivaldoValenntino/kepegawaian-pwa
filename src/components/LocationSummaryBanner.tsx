import React, { useState } from 'react';
import { IonIcon } from '@ionic/react';
import { alertCircleOutline, checkmarkCircleOutline, locationOutline } from 'ionicons/icons';
import { EvaluatedLocation, formatDistanceMeters } from '../lib/geo';
import { AbsensiRulesData, GeoFix } from '../types/api';
import { LocationListModal } from './LocationListModal';

interface LocationSummaryBannerProps {
  rules: AbsensiRulesData | null;
  geoFix: GeoFix | null;
  locationEval: EvaluatedLocation | null;
  geoError: string | null;
  onRetryLocation: () => void;
}

export const LocationSummaryBanner: React.FC<LocationSummaryBannerProps> = ({
  rules,
  geoFix,
  locationEval,
  geoError,
  onRetryLocation,
}) => {
  const [modalOpen, setModalOpen] = useState(false);

  const totalOffices = locationEval?.totalOffices ?? rules?.locations?.length ?? 0;
  const nearestEntry = locationEval?.evaluatedOffices[0] ?? null;
  const matchedEntry =
    locationEval?.evaluatedOffices.find((o) => o.isWithinRadius) ?? null;
  const mainEntry = locationEval?.mainOffice ?? null;

  const isMulti = totalOffices > 1;
  const canOpenList = totalOffices > 0;
  const canAbsenLuar = Number(rules?.is_absenluar ?? 0) === 1;
  const outsideOfficeMessage = rules?.message_isabsenluar?.trim();

  return (
    <>
      <div
        onClick={() => canOpenList && setModalOpen(true)}
        role={canOpenList ? 'button' : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '9px 11px',
          borderRadius: '10px',
          marginBottom: '12px',
          cursor: canOpenList ? 'pointer' : 'default',
          background: geoError
            ? '#FEF2F2'
            : !geoFix
              ? '#FEF3C7'
              : locationEval?.isWithinRadius
                ? '#F0FDF4'
                : '#FEF2F2',
          border: `1px solid ${
            geoError
              ? '#FECACA'
              : !geoFix
                ? '#FDE68A'
                : locationEval?.isWithinRadius
                  ? '#BBF7D0'
                  : '#FECACA'
          }`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '7px', minWidth: 0, flex: 1 }}>
          <IonIcon
            icon={geoError ? alertCircleOutline : locationOutline}
            style={{
              fontSize: '16px',
              flexShrink: 0,
              marginTop: '1px',
              color: geoError
                ? '#DC2626'
                : !geoFix
                  ? '#B45309'
                  : locationEval?.isWithinRadius
                    ? '#15803D'
                    : '#B90101',
            }}
          />

          <div
            style={{
              fontSize: '11.5px',
              fontWeight: 500,
              color: 'var(--tp-text-primary)',
              lineHeight: 1.38,
              minWidth: 0,
            }}
          >
            {geoError ? (
              <span>{geoError}</span>
            ) : !geoFix ? (
              <span>Mencari koordinat GPS...</span>
            ) : matchedEntry ? (
              <div>
                <div>
                  Dalam radius <b>{matchedEntry.offName}</b> (
                  {formatDistanceMeters(matchedEntry.distanceMeters)} / {matchedEntry.radiusMeters} m)
                  {matchedEntry.isMain && ' · Kantor Utama'}
                </div>
                {isMulti && mainEntry && !matchedEntry.isMain && (
                  <div style={{ fontSize: '11px', color: 'var(--tp-text-secondary)', marginTop: '2px' }}>
                    Kantor Utama: <b>{mainEntry.offName}</b> (
                    {formatDistanceMeters(mainEntry.distanceMeters)})
                  </div>
                )}
              </div>
            ) : nearestEntry ? (
              <div>
                <div>
                  {isMulti ? `Di luar ${totalOffices} area · Terdekat: ` : 'Di luar radius '}
                  <b>{nearestEntry.offName}</b> ({formatDistanceMeters(nearestEntry.distanceMeters)})
                  {nearestEntry.isMain && ' · Kantor Utama'}
                </div>
                {isMulti && mainEntry && mainEntry.offId !== nearestEntry.offId && (
                  <div style={{ fontSize: '11px', color: 'var(--tp-text-secondary)', marginTop: '2px' }}>
                    Kantor Utama: <b>{mainEntry.offName}</b> (
                    {formatDistanceMeters(mainEntry.distanceMeters)})
                  </div>
                )}
              </div>
            ) : (
              <span>GPS aktif (±{Math.round(geoFix.accuracy)} m)</span>
            )}

            {canAbsenLuar && (
              <div
                style={{
                  marginTop: '5px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    width: 'fit-content',
                    background: '#DCFCE7',
                    border: '1px solid #BBF7D0',
                    color: '#15803D',
                    borderRadius: '999px',
                    padding: '2px 8px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                  }}
                >
                  <IonIcon icon={checkmarkCircleOutline} style={{ fontSize: '12px' }} />
                  <span>Diizinkan presensi di luar kantor</span>
                </span>
                {outsideOfficeMessage && (
                  <div style={{ fontSize: '10.5px', color: '#475569', lineHeight: 1.35 }}>
                    {outsideOfficeMessage}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {totalOffices > 0 && (
            <span
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                padding: '3px 8px',
                fontSize: '10.5px',
                fontWeight: 700,
                color: '#B90101',
              }}
            >
              {totalOffices > 1 ? `${totalOffices} Lokasi` : 'Detail'}
            </span>
          )}

          {(geoError || !geoFix) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRetryLocation();
              }}
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                padding: '3px 8px',
                fontSize: '11px',
                fontWeight: 600,
                color: '#B90101',
                cursor: 'pointer',
              }}
            >
              Coba Lagi
            </button>
          )}
        </div>
      </div>

      <LocationListModal
        isOpen={modalOpen}
        onDismiss={() => setModalOpen(false)}
        rules={rules}
        geoFix={geoFix}
        locationEval={locationEval}
        onRefreshLocation={onRetryLocation}
      />
    </>
  );
};
