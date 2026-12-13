import React from 'react';
import { IonIcon } from '@ionic/react';
import {
  checkmarkCircle,
  informationCircleOutline,
} from 'ionicons/icons';
import { AttendancePhotoSlot } from './AttendancePhoto';
import { LocationSummaryBanner } from './LocationSummaryBanner';
import {
  AttendanceEligibility,
  AttendanceTodayStatus,
  HeaderShiftResolution,
} from '../domain/attendanceEvaluator';
import { resolveAttendanceStatusBadge } from '../domain/attendanceStatusVisual';
import { resolveValidPhotoUrl } from '../config/env';
import { EvaluatedLocation } from '../lib/geo';
import { formatTimeNoSeconds, hasRealAttendanceTime } from '../lib/time';
import { AbsensiRulesData, GeoFix } from '../types/api';

interface AttendanceCardProps {
  indonesianDate: string;
  hhmm: string;
  todayStatus: AttendanceTodayStatus | null;
  rules: AbsensiRulesData | null;
  shiftResolution: HeaderShiftResolution;
  geoFix: GeoFix | null;
  locationEval: EvaluatedLocation | null;
  geoError: string | null;
  checkInElig: AttendanceEligibility;
  checkOutElig: AttendanceEligibility;
  checkOutEmptyLabel: string;
  onActionClick: (elig: AttendanceEligibility) => void;
  onPreviewPhoto: (url: string, title: string) => void;
  onRetryLocation: () => void;
  onOpenShiftModal?: () => void;
}

export const AttendanceCard: React.FC<AttendanceCardProps> = ({
  indonesianDate,
  hhmm,
  todayStatus,
  rules,
  shiftResolution,
  geoFix,
  locationEval,
  geoError,
  checkInElig,
  checkOutElig,
  checkOutEmptyLabel,
  onActionClick,
  onPreviewPhoto,
  onRetryLocation,
  onOpenShiftModal,
}) => {
  const [hoursStr = '--', minutesStr = '--'] = hhmm.split(':');
  const commaIdx = indonesianDate.indexOf(',');
  const dayPart = commaIdx >= 0 ? `${indonesianDate.slice(0, commaIdx).trim()} ,` : '';
  const datePart = commaIdx >= 0 ? indonesianDate.slice(commaIdx + 1).trim() : indonesianDate;

  const inUrl = resolveValidPhotoUrl(todayStatus?.inphoto);
  const outUrl = resolveValidPhotoUrl(todayStatus?.outphoto);

  const isBlockedDay = Number(rules?.is_regular_absen_blocked ?? 0) === 1;

  const inTimeReal = hasRealAttendanceTime(todayStatus?.inpresent);
  const outTimeReal = hasRealAttendanceTime(todayStatus?.outpresent);
  const hasInRecord = Boolean(todayStatus?.isInDone || checkInElig.isDone || inTimeReal || inUrl);
  const hasOutRecord = Boolean(todayStatus?.isOutDone || checkOutElig.isDone || outTimeReal || outUrl);

  const renderCheckInButtonClass = () => {
    if (checkInElig.isDone) return 'tp-pill-button tp-btn-completed';
    if (checkInElig.canSubmit) return 'tp-pill-button tp-btn-primary';
    return 'tp-pill-button tp-btn-disabled';
  };

  const renderCheckOutButtonClass = () => {
    if (checkOutElig.isDone) return 'tp-pill-button tp-btn-completed';
    if (checkOutElig.canSubmit) return 'tp-pill-button tp-btn-primary';
    return 'tp-pill-button tp-btn-disabled';
  };

  return (
    <div
      className="tp-card"
      style={{
        margin: '-44px 16px 14px',
        padding: '18px 16px 16px',
        position: 'relative',
        zIndex: 2,
      }}
    >
      {/* Top Row: Stacked Indonesian Day/Date (left) + Digital Slate Clock Tiles (right) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          marginBottom: '12px',
        }}
      >
        <div style={{ minWidth: 0 }}>
          {dayPart && (
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 500,
                color: '#64748B',
                lineHeight: 1.3,
              }}
            >
              {dayPart}
            </div>
          )}
          <div
            style={{
              fontSize: '13.5px',
              fontWeight: 700,
              color: '#0F172A',
              lineHeight: 1.35,
            }}
          >
            {datePart}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
          <div className="tp-clock-tile">{hoursStr}</div>
          <span
            style={{
              fontWeight: 800,
              fontSize: '18px',
              color: '#0F172A',
              lineHeight: 1,
            }}
          >
            :
          </span>
          <div className="tp-clock-tile">{minutesStr}</div>
        </div>
      </div>

      {/* Multi-Location Distance & Primary Office Summary Banner */}
      <LocationSummaryBanner
        rules={rules}
        geoFix={geoFix}
        locationEval={locationEval}
        geoError={geoError}
        onRetryLocation={onRetryLocation}
      />

      {/* Overnight Shift Open Checkout Banner */}
      {shiftResolution.hasOpenOvernightCheckout && (
        <div className="tp-overnight-alert" style={{ marginBottom: '12px' }}>
          <IonIcon icon={informationCircleOutline} style={{ fontSize: '18px', flexShrink: 0, marginTop: '1px' }} />
          <div>
            <b>Shift Lintas Hari Aktif:</b> Anda memiliki presensi masuk shift malam yang belum
            pulang. Silakan lakukan <b>Presensi Pulang</b> sesuai batas waktu pulang Anda.
          </div>
        </div>
      )}

      {/* Verification Rejected / Pending Outside Attendance Banner */}
      {(() => {
        const badge = resolveAttendanceStatusBadge({
          status: todayStatus?.absentStatus,
          color: todayStatus?.colorStatus,
          isRejected: todayStatus?.isRejected ? 1 : 0,
        });
        if (!badge.isRejected && !badge.isPendingVerification) {
          return null;
        }
        return (
          <div
            style={{
              background: badge.background,
              border: `1px solid ${badge.isRejected ? '#FECACA' : '#FDE68A'}`,
              color: badge.color,
              borderRadius: '12px',
              padding: '10px 12px',
              fontSize: '12px',
              lineHeight: 1.45,
              marginBottom: '12px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}
          >
            <IonIcon icon={informationCircleOutline} style={{ fontSize: '18px', flexShrink: 0, marginTop: '1px' }} />
            <div>
              <b>{badge.label}</b>
              {todayStatus?.catatanVerifikasi ? (
                <div style={{ marginTop: '2px' }}>Catatan: {todayStatus.catatanVerifikasi}</div>
              ) : badge.isPendingVerification ? (
                <div style={{ marginTop: '2px' }}>
                  Presensi luar kantor Anda sedang menunggu verifikasi atasan.
                </div>
              ) : null}
            </div>
          </div>
        );
      })()}

      {/* Holiday / Weekend / Leave Block Notice */}
      {isBlockedDay && rules?.regular_absen_block_reason && (
        <div
          style={{
            background: '#FEF3C7',
            border: '1px solid #FDE68A',
            color: '#92400E',
            borderRadius: '12px',
            padding: '10px 12px',
            fontSize: '12px',
            lineHeight: 1.45,
            marginBottom: '12px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
          }}
        >
          <IonIcon icon={informationCircleOutline} style={{ fontSize: '18px', flexShrink: 0, marginTop: '1px' }} />
          <div>{rules.regular_absen_block_reason}</div>
        </div>
      )}

      {/* 2-Column Masuk & Pulang Attendance Area (Patriot Mobile layout + Kahuripan SVG/photo) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '14px',
          marginTop: '6px',
        }}
      >
        {/* Check-In Column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AttendancePhotoSlot
            rawUrl={todayStatus?.inphoto}
            alt="Foto Presensi Masuk"
            previewTitle="Foto Presensi Masuk"
            onPreview={onPreviewPhoto}
            hasAttendanceData={hasInRecord}
            emptyIllustration={{
              src: '/assets/ic_absen_masuk.svg',
              alt: 'Belum Presensi Masuk',
            }}
            slotStyle={{
              width: '92px',
              height: '92px',
              borderRadius: '14px',
            }}
            fallbackPadding="16px"
            showZoomBadge
          />

          <div
            style={{
              fontSize: '12px',
              fontWeight: inTimeReal || checkInElig.isDone ? 700 : 500,
              color: inTimeReal || checkInElig.isDone ? '#15803D' : '#334155',
              textAlign: 'center',
              lineHeight: 1.3,
            }}
          >
            {inTimeReal
              ? formatTimeNoSeconds(todayStatus?.inpresent)
              : checkInElig.isDone
                ? 'Sudah Presensi'
                : 'Belum Presensi'}
          </div>

          <button
            type="button"
            className={renderCheckInButtonClass()}
            disabled={checkInElig.isDone}
            onClick={() => onActionClick(checkInElig)}
          >
            {checkInElig.isDone && (
              <IonIcon icon={checkmarkCircle} style={{ fontSize: '16px', flexShrink: 0 }} />
            )}
            <span>{checkInElig.buttonLabel}</span>
          </button>

          <div
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: '#64748B',
              textAlign: 'center',
              lineHeight: 1.3,
            }}
          >
            {shiftResolution.entryWindow ?? (isBlockedDay ? 'Libur / Ditutup' : '-')}
          </div>
        </div>

        {/* Check-Out Column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AttendancePhotoSlot
            rawUrl={todayStatus?.outphoto}
            alt="Foto Presensi Pulang"
            previewTitle="Foto Presensi Pulang"
            onPreview={onPreviewPhoto}
            hasAttendanceData={hasOutRecord}
            emptyIllustration={{
              src: '/assets/ic_absen_keluar.svg',
              alt: 'Belum Presensi Pulang',
            }}
            slotStyle={{
              width: '92px',
              height: '92px',
              borderRadius: '14px',
            }}
            fallbackPadding="16px"
            showZoomBadge
          />

          <div
            style={{
              fontSize: '12px',
              fontWeight: outTimeReal || checkOutElig.isDone ? 700 : 500,
              color: outTimeReal || checkOutElig.isDone ? '#15803D' : '#334155',
              textAlign: 'center',
              lineHeight: 1.3,
            }}
          >
            {outTimeReal
              ? formatTimeNoSeconds(todayStatus?.outpresent)
              : checkOutElig.isDone
                ? 'Sudah Presensi'
                : checkOutEmptyLabel}
          </div>

          <button
            type="button"
            className={renderCheckOutButtonClass()}
            disabled={checkOutElig.isDone}
            onClick={() => onActionClick(checkOutElig)}
          >
            {checkOutElig.isDone && (
              <IonIcon icon={checkmarkCircle} style={{ fontSize: '16px', flexShrink: 0 }} />
            )}
            <span>{checkOutElig.buttonLabel}</span>
          </button>

          <div
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: '#64748B',
              textAlign: 'center',
              lineHeight: 1.3,
            }}
          >
            {shiftResolution.exitWindow ?? (isBlockedDay ? 'Libur / Ditutup' : '-')}
          </div>
        </div>
      </div>

      {/* Compact Shift / Tolerance Footnote */}
      {((shiftResolution.isShiftEmployee && shiftResolution.isKnownScheduleType) ||
        Boolean(rules?.batas_toleransi)) && (
        <div
          style={{
            marginTop: '12px',
            paddingTop: '10px',
            borderTop: '1px solid #F1F5F9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '6px 12px',
            fontSize: '11px',
            color: '#64748B',
            textAlign: 'center',
          }}
        >
          {shiftResolution.isShiftEmployee && shiftResolution.isKnownScheduleType && (
            <span>
              {shiftResolution.isLiburToday ? (
                <b>Libur hari ini</b>
              ) : (
                <>
                  <b>{shiftResolution.shiftName}</b>
                  {shiftResolution.shiftWorkHours ? ` (${shiftResolution.shiftWorkHours})` : ''}
                </>
              )}
              {onOpenShiftModal && (
                <>
                  {' · '}
                  <button
                    type="button"
                    onClick={onOpenShiftModal}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      color: '#B90101',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Lihat Jadwal
                  </button>
                </>
              )}
            </span>
          )}

          {rules?.batas_toleransi && (
            <span>Toleransi keterlambatan: {rules.batas_toleransi} menit</span>
          )}
        </div>
      )}
    </div>
  );
};
