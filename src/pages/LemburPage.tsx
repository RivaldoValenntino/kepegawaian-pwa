import React, { useCallback, useEffect, useState } from 'react';
import {
  IonContent,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonToast,
  RefresherCustomEvent,
} from '@ionic/react';
import {
  arrowBackOutline,
  calendarOutline,
  checkmarkCircle,
  informationCircleOutline,
  personCircleOutline,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { AttendanceDetailSheet } from '../components/AttendanceDetailSheet';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { LocationSummaryBanner } from '../components/LocationSummaryBanner';
import { MonthYearPicker } from '../components/MonthYearPicker';
import {
  AttendanceEligibility,
  evaluateAttendance,
} from '../domain/attendanceEvaluator';
import { resolveAttendanceStatusBadge } from '../domain/attendanceStatusVisual';
import { prepareAttendanceCameraFlow } from '../domain/attendanceLauncher';
import { useServerClock } from '../hooks/useServerClock';
import {
  formatMonthYearLabel,
  formatPeriodYYYYMM,
  formatTimeNoSeconds,
  hasRealAttendanceTime,
} from '../lib/time';
import { fetchRiwayatLembur } from '../services/historyService';
import { useAttendanceStore } from '../stores/attendanceStore';
import { useAuthStore } from '../stores/authStore';
import { RiwayatLemburItem } from '../types/api';

export const LemburPage: React.FC = () => {
  const history = useHistory();
  const user = useAuthStore((s) => s.user);
  const {
    rules,
    info,
    todayStatus,
    geoFix,
    locationEval,
    geoError,
    isLoading,
    isRefreshing,
    loadInitial,
    refreshAll,
    refreshLocation,
  } = useAttendanceStore();

  const { nowDate, wib } = useServerClock();
  const [selectedYear, setSelectedYear] = useState(wib.year);
  const [selectedMonth, setSelectedMonth] = useState(wib.month);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [historyItems, setHistoryItems] = useState<RiwayatLemburItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<RiwayatLemburItem | null>(null);
  const [previewState, setPreviewState] = useState<{ url: string; title: string } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadHistory = useCallback(async (yr: number, mo: number) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const data = await fetchRiwayatLembur(formatPeriodYYYYMM(yr, mo));
      setHistoryItems(data);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal memuat riwayat lembur.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    void loadHistory(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth, loadHistory]);

  const handlePullRefresh = async (e: RefresherCustomEvent) => {
    await Promise.all([refreshAll(), loadHistory(selectedYear, selectedMonth)]);
    e.detail.complete();
  };

  const otInElig = evaluateAttendance({
    action: 'overtimeIn',
    now: nowDate,
    today: todayStatus,
    rules,
    geoFix,
    isLoading,
    isRefreshing,
  });

  const otOutElig = evaluateAttendance({
    action: 'overtimeOut',
    now: nowDate,
    today: todayStatus,
    rules,
    geoFix,
    isLoading,
    isRefreshing,
  });

  const handleOvertimeAction = async (elig: AttendanceEligibility) => {
    const verdict = await prepareAttendanceCameraFlow(elig);
    if (!verdict.allowed) {
      setToastMsg(verdict.message || elig.disabledReason || 'Presensi lembur belum tersedia.');
      return;
    }
    history.push('/camera-flow');
  };

  const [hh, mm] = wib.hhmm.split(':');

  const getSegmentStyle = (elig: AttendanceEligibility): React.CSSProperties => {
    if (elig.isDone) {
      return {
        background: '#DCFCE7',
        color: '#15803D',
      };
    }
    if (elig.canSubmit) {
      return {
        background: '#B90101',
        color: '#FFFFFF',
      };
    }
    return {
      background: '#94A3B8',
      color: '#FFFFFF',
    };
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handlePullRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          {/* Solid Red Legacy Header */}
          <div style={{ padding: '18px 16px 22px', color: '#FFFFFF' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                <button
                  type="button"
                  onClick={() => history.goBack()}
                  aria-label="Kembali"
                  style={{
                    background: 'var(--tp-appbar-action-bg)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    width: '36px',
                    height: '36px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <IonIcon icon={arrowBackOutline} style={{ fontSize: '19px' }} />
                </button>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    padding: '2px',
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src="/assets/logo.svg"
                    alt="Logo Tirta Kahuripan"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '17px', fontWeight: 700 }}>Presensi Lembur</div>
                  <div
                    style={{
                      fontSize: '12px',
                      opacity: 0.9,
                      wordBreak: 'break-word',
                    }}
                  >
                    {info?.name || user?.name || '-'} · NUP: {info?.nup || user?.nup || '-'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void Promise.all([refreshAll(), loadHistory(selectedYear, selectedMonth)])}
                aria-label="Muat ulang lembur"
                style={{
                  background: 'var(--tp-appbar-action-bg)',
                  border: '1px solid rgba(255,255,255,0.22)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  width: '36px',
                  height: '36px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <IonIcon icon={refreshOutline} style={{ fontSize: '19px' }} />
              </button>
            </div>
          </div>

          {/* Rounded Sheet Canvas */}
          <div className="tp-sheet-canvas">
            {/* Lembur Presensi Action Card */}
            <div className="tp-card" style={{ padding: '16px', marginBottom: '16px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--tp-text-muted)' }}>
                    {wib.indonesianDate}
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                    Status Lembur
                  </div>
                </div>
                {(() => {
                  const todayLemburVis = resolveAttendanceStatusBadge({
                    status: todayStatus?.absentLemburStatus,
                    isRejected: todayStatus?.isRejectedLembur ? 1 : 0,
                    fallbackLabel: 'Belum Presensi',
                  });
                  const badgeBg =
                    todayLemburVis.isRejected || todayLemburVis.isPendingVerification
                      ? todayLemburVis.background
                      : todayStatus?.isOvertimeOutDone
                        ? '#DCFCE7'
                        : todayStatus?.isOvertimeInDone
                          ? '#FEF2F2'
                          : '#F1F5F9';
                  const badgeColor =
                    todayLemburVis.isRejected || todayLemburVis.isPendingVerification
                      ? todayLemburVis.color
                      : todayStatus?.isOvertimeOutDone
                        ? '#15803D'
                        : todayStatus?.isOvertimeInDone
                          ? '#B90101'
                          : '#475569';
                  return (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '5px 10px',
                        borderRadius: '999px',
                        background: badgeBg,
                        color: badgeColor,
                      }}
                    >
                      {todayStatus?.absentLemburStatus || 'Belum Presensi'}
                    </span>
                  );
                })()}
              </div>

              {/* Clock */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  background: '#F8FAFD',
                  borderRadius: '14px',
                  border: '1px solid var(--tp-border-light)',
                  marginBottom: '12px',
                }}
              >
                <IonIcon icon={timeOutline} style={{ fontSize: '18px', color: '#B90101' }} />
                <span className="tp-clock-tile">{hh || '00'}</span>
                <span style={{ fontSize: '18px', fontWeight: 700, color: '#B90101' }}>:</span>
                <span className="tp-clock-tile">{mm || '00'}</span>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748B', marginLeft: '2px' }}>
                  WIB
                </span>
              </div>

              {/* Location strip with multi-office & main office details */}
              <LocationSummaryBanner
                rules={rules}
                geoFix={geoFix}
                locationEval={locationEval}
                geoError={geoError}
                onRetryLocation={() => void refreshLocation()}
              />

              {/* Allocation / Cross-day Helper Notice */}
              {todayStatus?.isRejectedLembur && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#991B1B',
                    borderRadius: '10px',
                    padding: '9px 11px',
                    fontSize: '12px',
                    marginBottom: '12px',
                    lineHeight: 1.45,
                  }}
                >
                  <b>{todayStatus.absentLemburStatus || 'Ditolak (Absen Tidak Sah)'}</b>
                  {todayStatus.catatanVerifikasiLembur && (
                    <div style={{ marginTop: '2px' }}>
                      Catatan Verifikasi: {todayStatus.catatanVerifikasiLembur}
                    </div>
                  )}
                </div>
              )}

              {todayStatus?.isOvertimeInDone && !todayStatus?.isOvertimeOutDone && (
                <div className="tp-overnight-alert" style={{ marginBottom: '12px' }}>
                  <IonIcon icon={informationCircleOutline} style={{ fontSize: '18px', flexShrink: 0 }} />
                  <div>
                    Anda sedang dalam sesi lembur aktif. Jangan lupa menekan <b>Presensi Pulang</b> setelah selesai bekerja.
                  </div>
                </div>
              )}

              {Number(rules?.is_lembur_wajib_alokasi ?? 0) === 1 && Number(rules?.has_lembur_today ?? 0) === 0 && (
                <div
                  style={{
                    background: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
                    borderRadius: '10px',
                    padding: '9px 11px',
                    fontSize: '11.5px',
                    marginBottom: '12px',
                  }}
                >
                  Pegawai wajib memiliki alokasi jadwal lembur untuk memulai Presensi Masuk Lembur.
                </div>
              )}

              {/* Split Dual Action Pill matching Patriot AbsensiLemburPage */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 2px 1fr',
                  borderRadius: '999px',
                  overflow: 'hidden',
                  border: '1px solid var(--tp-border-light)',
                  boxShadow: 'var(--tp-shadow-sm)',
                }}
              >
                <button
                  type="button"
                  onClick={() => void handleOvertimeAction(otInElig)}
                  style={{
                    border: 'none',
                    padding: '13px 10px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    fontFamily: 'var(--ion-font-family)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    ...getSegmentStyle(otInElig),
                  }}
                >
                  {otInElig.isDone && <IonIcon icon={checkmarkCircle} style={{ fontSize: '16px' }} />}
                  <span>{otInElig.buttonLabel}</span>
                </button>

                <div style={{ background: '#FFFFFF' }} />

                <button
                  type="button"
                  onClick={() => void handleOvertimeAction(otOutElig)}
                  style={{
                    border: 'none',
                    padding: '13px 10px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    fontFamily: 'var(--ion-font-family)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    ...getSegmentStyle(otOutElig),
                  }}
                >
                  {otOutElig.isDone && <IonIcon icon={checkmarkCircle} style={{ fontSize: '16px' }} />}
                  <span>{otOutElig.buttonLabel}</span>
                </button>
              </div>
            </div>

            {/* Riwayat Header + Filter */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                Riwayat Lembur
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#B90101',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <IonIcon icon={calendarOutline} style={{ fontSize: '15px' }} />
                <span>{formatMonthYearLabel(selectedYear, selectedMonth)}</span>
              </button>
            </div>

            {historyLoading ? (
              <div style={{ padding: '28px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : historyError ? (
              <div className="tp-error-box">{historyError}</div>
            ) : historyItems.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  Belum ada data presensi lembur
                </div>
                <div style={{ fontSize: '12px', marginTop: '4px' }}>
                  Periode {formatMonthYearLabel(selectedYear, selectedMonth)}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {historyItems.map((item, idx) => {
                  const statusVis = resolveAttendanceStatusBadge({
                    status: item.status,
                    color: item.color,
                    isApprove: item.is_approve,
                    isRejected: item.is_rejected,
                    fallbackLabel: 'Lembur',
                  });
                  return (
                    <div
                      key={`${item.date}-${idx}`}
                      className="tp-card-soft"
                      onClick={() => setSelectedDetail(item)}
                      role="button"
                      style={{
                        padding: '13px 14px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                            {item.date}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--tp-text-secondary)', marginTop: '4px' }}>
                            Masuk:{' '}
                            <b>
                              {hasRealAttendanceTime(item.inpresent)
                                ? formatTimeNoSeconds(item.inpresent)
                                : '-'}
                            </b>{' '}
                            · Pulang:{' '}
                            <b>
                              {hasRealAttendanceTime(item.outpresent)
                                ? formatTimeNoSeconds(item.outpresent)
                                : '-'}
                            </b>
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '4px 9px',
                            borderRadius: '999px',
                            background: statusVis.background,
                            color: statusVis.color,
                            flexShrink: 0,
                          }}
                        >
                          {statusVis.label}
                        </span>
                      </div>

                      {item.catatan_verifikasi && (
                        <div
                          style={{
                            padding: '6px 9px',
                            borderRadius: '8px',
                            background: statusVis.isRejected ? '#FEF2F2' : '#FFFBEB',
                            color: statusVis.isRejected ? '#991B1B' : '#92400E',
                            fontSize: '11.5px',
                          }}
                        >
                          Catatan Verifikasi: {item.catatan_verifikasi}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <MonthYearPicker
          isOpen={pickerOpen}
          year={selectedYear}
          month={selectedMonth}
          onDismiss={() => setPickerOpen(false)}
          onSelect={(y, m) => {
            setSelectedYear(y);
            setSelectedMonth(m);
          }}
        />

        <AttendanceDetailSheet
          detail={selectedDetail ? { kind: 'LEMBUR', item: selectedDetail } : null}
          onDismiss={() => setSelectedDetail(null)}
          onPreviewPhoto={(url, title) => setPreviewState({ url, title })}
        />

        <ImagePreviewModal
          isOpen={Boolean(previewState)}
          imageUrl={previewState?.url ?? null}
          title={previewState?.title}
          onDismiss={() => setPreviewState(null)}
        />

        <IonToast
          isOpen={Boolean(toastMsg)}
          message={toastMsg ?? ''}
          duration={3000}
          color="dark"
          className="tp-toast"
          onDidDismiss={() => setToastMsg(null)}
        />
      </IonContent>
    </IonPage>
  );
};
