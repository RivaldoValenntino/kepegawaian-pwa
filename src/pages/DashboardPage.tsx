import React, { useEffect, useState } from 'react';
import {
  IonContent,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonToast,
  RefresherCustomEvent,
} from '@ionic/react';
import {
  alertCircleOutline,
  calendarOutline,
  chevronForwardOutline,
  megaphoneOutline,
  timeOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { AttendanceCard } from '../components/AttendanceCard';
import { DashboardRekapSection } from '../components/DashboardRekapSection';
import { HeroHeader } from '../components/HeroHeader';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { NotificationPermissionBanner } from '../components/NotificationPermissionBanner';
import { PwaInstallPopup } from '../components/PwaInstallBanner';
import { ShiftScheduleModal } from '../components/ShiftScheduleModal';
import {
  AttendanceEligibility,
  checkOutEmptyText,
  evaluateAttendance,
  resolveShiftOrGreeting,
} from '../domain/attendanceEvaluator';
import { prepareAttendanceCameraFlow } from '../domain/attendanceLauncher';
import { useServerClock } from '../hooks/useServerClock';
import { formatIndonesianShortDate } from '../lib/time';
import {
  BrowserNotificationPermission,
  dismissNotificationBanner,
  getBrowserNotificationPermission,
  isNotificationBannerDismissed,
  needsIosHomeScreenForPush,
  requestNotificationPermissionAndSync,
} from '../services/fcmService';
import { subscribePhotoQueue } from '../services/photoUploadQueue';
import { useAttendanceStore } from '../stores/attendanceStore';
import { useAuthStore } from '../stores/authStore';
import { useMenuStore } from '../stores/menuStore';

export const DashboardPage: React.FC = () => {
  const history = useHistory();
  const user = useAuthStore((s) => s.user);
  const {
    rules,
    info,
    todayStatus,
    rekapKehadiran,
    rekapLoading,
    announcements,
    unreadNotifCount,
    geoFix,
    locationEval,
    geoError,
    isLoading,
    isRefreshing,
    errorMessage,
    loadInitial,
    refreshAll,
    refreshLocation,
  } = useAttendanceStore();

  const { nowDate, wib } = useServerClock();
  const loadMenus = useMenuStore((s) => s.loadMenus);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [previewState, setPreviewState] = useState<{ url: string; title: string } | null>(null);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [notifPermission, setNotifPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission()
  );
  const [notifDismissed, setNotifDismissed] = useState<boolean>(() =>
    isNotificationBannerDismissed()
  );
  const [requestingNotif, setRequestingNotif] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    void loadInitial();
    void loadMenus();
  }, [loadInitial, loadMenus]);

  useEffect(() => {
    return subscribePhotoQueue((items) => {
      setPendingQueueCount(items.length);
    });
  }, []);

  useEffect(() => {
    const syncPermissionState = () => {
      setNotifPermission(getBrowserNotificationPermission());
      setNotifDismissed(isNotificationBannerDismissed());
    };
    window.addEventListener('focus', syncPermissionState);
    document.addEventListener('visibilitychange', syncPermissionState);
    return () => {
      window.removeEventListener('focus', syncPermissionState);
      document.removeEventListener('visibilitychange', syncPermissionState);
    };
  }, []);

  const handlePullRefresh = async (e: RefresherCustomEvent) => {
    await refreshAll();
    e.detail.complete();
  };

  const shiftResolution = resolveShiftOrGreeting(nowDate, rules);

  const checkInElig = evaluateAttendance({
    action: 'checkIn',
    now: nowDate,
    today: todayStatus,
    rules,
    geoFix,
    isLoading,
    isRefreshing,
    requireTodayData: true,
  });

  const checkOutElig = evaluateAttendance({
    action: 'checkOut',
    now: nowDate,
    today: todayStatus,
    rules,
    geoFix,
    isLoading,
    isRefreshing,
    requireTodayData: true,
  });

  const checkOutEmptyLabel = checkOutEmptyText(nowDate, todayStatus, rules);

  const handleActionClick = async (elig: AttendanceEligibility) => {
    const verdict = await prepareAttendanceCameraFlow(elig);
    if (!verdict.allowed) {
      setToastMsg(verdict.message || elig.disabledReason || 'Presensi belum tersedia.');
      return;
    }
    history.push('/camera-flow');
  };

  const lemburList = rules?.lembur_list ?? [];
  const iosNeedsHomeScreen = needsIosHomeScreenForPush();
  const shouldShowNotifBanner =
    !notifDismissed &&
    (notifPermission === 'default' ||
      notifPermission === 'denied' ||
      (iosNeedsHomeScreen && notifPermission !== 'granted'));

  const handleEnableNotifications = async () => {
    setRequestingNotif(true);
    try {
      const res = await requestNotificationPermissionAndSync({ isAuthenticated: true });
      setNotifPermission(res.permission);
      if (res.permission === 'granted') {
        dismissNotificationBanner();
        setNotifDismissed(true);
      }
      setToastMsg(res.message);
    } finally {
      setRequestingNotif(false);
    }
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handlePullRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div style={{ minHeight: '100%', background: 'var(--tp-canvas)', paddingBottom: '24px' }}>
          {shouldShowNotifBanner && (
            <NotificationPermissionBanner
              permission={notifPermission}
              iosInstallRequired={iosNeedsHomeScreen}
              isLoading={requestingNotif}
              onEnable={() => void handleEnableNotifications()}
              onDismiss={() => {
                dismissNotificationBanner();
                setNotifDismissed(true);
              }}
            />
          )}

          <HeroHeader
            employeeName={info?.name || user?.name || '-'}
            position={info?.position || user?.position}
            department={info?.department || user?.department}
            office={info?.office || user?.office}
            shiftResolution={shiftResolution}
            pendingUploadsCount={pendingQueueCount}
            unreadNotifCount={unreadNotifCount}
            isRefreshing={isRefreshing}
            onRefresh={() => void refreshAll()}
            onOpenShiftModal={shiftResolution.isShiftEmployee ? () => setShiftModalOpen(true) : undefined}
            onOpenNotifications={() => history.push('/notifikasi')}
          />

          <AttendanceCard
            indonesianDate={wib.indonesianDate}
            hhmm={wib.hhmm}
            todayStatus={todayStatus}
            rules={rules}
            shiftResolution={shiftResolution}
            geoFix={geoFix}
            locationEval={locationEval}
            geoError={geoError}
            checkInElig={checkInElig}
            checkOutElig={checkOutElig}
            checkOutEmptyLabel={checkOutEmptyLabel}
            onActionClick={(elig) => void handleActionClick(elig)}
            onPreviewPhoto={(url, title) => setPreviewState({ url, title })}
            onRetryLocation={() => void refreshLocation()}
            onOpenShiftModal={shiftResolution.isShiftEmployee ? () => setShiftModalOpen(true) : undefined}
          />

          <DashboardRekapSection
            rekap={rekapKehadiran}
            isLoading={rekapLoading}
            onNavigate={(path) => history.push(path)}
          />

          {errorMessage && (
            <div style={{ margin: '0 16px 12px' }}>
              <div className="tp-error-box">
                <IonIcon icon={alertCircleOutline} style={{ fontSize: '18px', flexShrink: 0 }} />
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          {/* Shift Quick Info Panel */}
          {shiftResolution.isShiftEmployee && (
            <div style={{ margin: '0 16px 12px' }}>
              <div
                className="tp-card-soft"
                onClick={() => setShiftModalOpen(true)}
                role="button"
                style={{
                  padding: '13px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      background: '#FEF2F2',
                      color: '#B90101',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <IonIcon icon={calendarOutline} style={{ fontSize: '20px' }} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '12px', color: 'var(--tp-text-muted)' }}>
                      Jadwal Kerja Pegawai Shift
                    </div>
                    <div
                      style={{
                        fontSize: '13.5px',
                        fontWeight: 700,
                        color: 'var(--tp-text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {shiftResolution.text}
                    </div>
                  </div>
                </div>
                <IonIcon icon={chevronForwardOutline} style={{ fontSize: '18px', color: '#64748B' }} />
              </div>
            </div>
          )}

          {/* Overtime Shortcut Card */}
          <div style={{ margin: '0 16px 12px' }}>
            <div
              className="tp-card-soft"
              onClick={() => history.push('/absen-lembur')}
              role="button"
              style={{
                padding: '13px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: Number(rules?.has_lembur_today ?? 0) === 1 ? '#DCFCE7' : '#FEF2F2',
                    color: Number(rules?.has_lembur_today ?? 0) === 1 ? '#15803D' : '#B90101',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IonIcon icon={timeOutline} style={{ fontSize: '20px' }} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
                    Presensi Lembur
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)' }}>
                    {todayStatus?.isOvertimeInDone && !todayStatus?.isOvertimeOutDone
                      ? 'Lembur aktif: jangan lupa Presensi Pulang Lembur'
                      : todayStatus?.isOvertimeOutDone
                        ? 'Lembur hari ini sudah selesai'
                        : lemburList.length > 0
                          ? `${lemburList.length} alokasi jadwal lembur`
                          : 'Masuk ke halaman presensi & riwayat lembur'}
                  </div>
                </div>
              </div>
              <IonIcon icon={chevronForwardOutline} style={{ fontSize: '18px', color: '#64748B' }} />
            </div>
          </div>

          {/* Upcoming Holiday List (if returned by rules) */}
          {Boolean(rules?.holiday_list?.length) && (
            <div style={{ margin: '0 16px 14px' }}>
              <div className="tp-card-soft" style={{ padding: '12px 14px' }}>
                <div
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 700,
                    color: 'var(--tp-text-primary)',
                    marginBottom: '8px',
                  }}
                >
                  Informasi Hari Libur / Cuti Bersama
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {rules?.holiday_list?.slice(0, 3).map((h, i) => (
                    <div
                      key={`${h.tanggal || h.tgl || i}`}
                      style={{
                        fontSize: '11.5px',
                        color: 'var(--tp-text-secondary)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <span>{h.keterangan || h.nama || 'Hari Libur'}</span>
                      <span style={{ fontWeight: 600, color: '#B90101', flexShrink: 0 }}>
                        {formatIndonesianShortDate(h.tanggal || h.tgl)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Pengumuman Perusahaan (Patriot parity) */}
          <div style={{ margin: '0 16px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
              }}
            >
              <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>
                Pengumuman Perusahaan
              </span>
              <button
                type="button"
                onClick={() => history.push('/pengumuman')}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '2px 0',
                  color: '#B90101',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '2px',
                  cursor: 'pointer',
                }}
              >
                <span>Lihat Semua</span>
                <IonIcon icon={chevronForwardOutline} style={{ fontSize: '15px' }} />
              </button>
            </div>

            {announcements && announcements.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {announcements.slice(0, 3).map((ann, idx) => (
                  <div
                    key={`${ann.title}-${idx}`}
                    className="tp-card-soft"
                    onClick={() => history.push('/pengumuman')}
                    role="button"
                    style={{
                      padding: '13px 14px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: '#FEF2F2',
                        color: '#B90101',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <IonIcon icon={megaphoneOutline} style={{ fontSize: '18px' }} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A' }}>
                        {ann.title}
                      </div>
                      {ann.start_date && (
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          {ann.start_date}
                          {ann.end_date ? ` - ${ann.end_date}` : ''}
                        </div>
                      )}
                      {ann.description && (
                        <div
                          style={{
                            fontSize: '12px',
                            color: '#475569',
                            marginTop: '4px',
                            lineHeight: 1.4,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {ann.description}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                className="tp-card-soft"
                style={{
                  padding: '18px 14px',
                  textAlign: 'center',
                  fontSize: '12.5px',
                  color: '#64748B',
                }}
              >
                {announcements === null
                  ? 'Memuat pengumuman perusahaan...'
                  : 'Belum ada pengumuman perusahaan saat ini.'}
              </div>
            )}
          </div>
        </div>

        <ShiftScheduleModal
          isOpen={shiftModalOpen}
          onDismiss={() => setShiftModalOpen(false)}
          rules={rules}
          todayIso={wib.isoDate}
        />

        <ImagePreviewModal
          isOpen={Boolean(previewState)}
          imageUrl={previewState?.url ?? null}
          title={previewState?.title}
          onDismiss={() => setPreviewState(null)}
        />

        <PwaInstallPopup
          onOutcome={(outcome) => {
            if (outcome === 'accepted') {
              setToastMsg('Aplikasi SITAMPAN berhasil dipasang.');
            }
          }}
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
