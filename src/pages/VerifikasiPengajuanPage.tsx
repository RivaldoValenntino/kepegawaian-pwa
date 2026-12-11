import React, { useCallback, useEffect, useState } from 'react';
import {
  IonAlert,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  RefresherCustomEvent,
} from '@ionic/react';
import {
  alertCircleOutline,
  calendarOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  closeOutline,
  documentTextOutline,
  informationCircleOutline,
  lockClosedOutline,
  refreshOutline,
  searchOutline,
} from 'ionicons/icons';
import { AttachmentViewButton } from '../components/AttachmentViewButton';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { LeaveApprovalTimeline } from '../components/LeaveApprovalTimeline';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { Select2Field } from '../components/Select2Field';
import { SubpageHeader } from '../components/SubpageHeader';
import {
  getUnverifyEligibility,
  resolveLeaveStatusVisual,
  resolveVerifikasiErrorHeader,
} from '../domain/leaveApproval';
import { useServerClock } from '../hooks/useServerClock';
import { extractStructuredApiError } from '../lib/apiClient';
import {
  formatIndonesianShortDate,
  formatMonthYearLabel,
  formatPeriodYYYYMM,
} from '../lib/time';
import { fetchAlasanIzin } from '../services/menuService';
import {
  fetchVerifikasiPengajuanList,
  rejectPengajuan,
  unverifyPengajuan,
  verifyPengajuan,
} from '../services/verifikasiService';
import { useAttendanceStore } from '../stores/attendanceStore';
import {
  AlasanIzinItem,
  VerifikasiPengajuanItem,
} from '../types/api';

type VerifikasiSegment = 'undone' | 'done';
type VerifikasiActionMode = 'verify' | 'reject' | 'unverify';

interface ActionConfirmState {
  mode: VerifikasiActionMode;
  item: VerifikasiPengajuanItem;
}

interface TypedAlertState {
  header: string;
  message: string;
}

export const VerifikasiPengajuanPage: React.FC = () => {
  const { wib } = useServerClock();
  const [selectedYear, setSelectedYear] = useState(wib.year);
  const [selectedMonth, setSelectedMonth] = useState(wib.month);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<VerifikasiSegment>('undone');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedAlasanId, setSelectedAlasanId] = useState('');
  const [reasons, setReasons] = useState<AlasanIzinItem[]>([]);

  const [undoneItems, setUndoneItems] = useState<VerifikasiPengajuanItem[]>([]);
  const [doneItems, setDoneItems] = useState<VerifikasiPengajuanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [detailItem, setDetailItem] = useState<VerifikasiPengajuanItem | null>(null);
  const [actionConfirm, setActionConfirm] = useState<ActionConfirmState | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('Lampiran Pengajuan');
  const [typedAlert, setTypedAlert] = useState<TypedAlertState | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    void fetchAlasanIzin()
      .then((list) => setReasons(list))
      .catch(() => undefined);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const period = formatPeriodYYYYMM(selectedYear, selectedMonth);
      const isNumericQuery = /^\d+$/.test(debouncedSearch);
      const parsedAlasanId = selectedAlasanId ? Number(selectedAlasanId) : null;

      const res = await fetchVerifikasiPengajuanList({
        period,
        searchNama: debouncedSearch && !isNumericQuery ? debouncedSearch : undefined,
        searchNup: debouncedSearch && isNumericQuery ? debouncedSearch : undefined,
        alasanId: parsedAlasanId && Number.isFinite(parsedAlasanId) ? parsedAlasanId : null,
      });
      setUndoneItems(res.undone);
      setDoneItems(res.done);
    } catch (err) {
      const structured = extractStructuredApiError(
        err,
        'Gagal memuat daftar verifikasi pengajuan.'
      );
      setErrorMsg(structured.message);
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedMonth, debouncedSearch, selectedAlasanId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData();
    e.detail.complete();
  };

  const openActionModal = (mode: VerifikasiActionMode, item: VerifikasiPengajuanItem) => {
    setActionNote('');
    setActionConfirm({ mode, item });
  };

  const handleConfirmAction = async () => {
    if (!actionConfirm) return;
    const { mode, item } = actionConfirm;
    setActionSubmitting(true);

    try {
      let resultMsg = '';
      if (mode === 'verify') {
        const res = await verifyPengajuan({ id: item.id, catatan: actionNote });
        resultMsg = res.message;
      } else if (mode === 'reject') {
        const res = await rejectPengajuan({ id: item.id, catatan: actionNote });
        resultMsg = res.message;
      } else {
        const res = await unverifyPengajuan({ id: item.id });
        resultMsg = res.message;
      }

      setActionConfirm(null);
      setDetailItem(null);
      setActionNote('');
      setToastMsg(resultMsg);

      await loadData();
      void useAttendanceStore.getState().refreshNotificationsCount();
      void useAttendanceStore.getState().refreshRulesOnly();
    } catch (err) {
      const structured = extractStructuredApiError(err, 'Gagal memproses verifikasi.');
      const header = resolveVerifikasiErrorHeader(structured.reason, structured.type);
      setActionConfirm(null);
      setTypedAlert({ header, message: structured.message });

      if (
        structured.reason === 'DECIDED_BY_MANAGER' ||
        structured.reason === 'FINAL_REJECTED' ||
        structured.reason === 'LOCKED_BY_NEXT_LEVEL' ||
        structured.reason === 'LOCKED_BY_SDM'
      ) {
        setDetailItem(null);
        await loadData();
      }
    } finally {
      setActionSubmitting(false);
    }
  };

  const renderItemActions = (item: VerifikasiPengajuanItem, compact = false) => {
    const canDecide =
      item.state_button === 0 && item.is_final_rejected !== 1 && item.is_final_approved !== 1;
    const { canUnverify, lockedReason } = getUnverifyEligibility(item);

    if (!canDecide && !canUnverify && !lockedReason) {
      return null;
    }

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        {canDecide && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openActionModal('reject', item);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: compact ? '6px 11px' : '9px 14px',
                borderRadius: '10px',
                border: '1px solid #FECACA',
                background: '#FEF2F2',
                color: '#DC2626',
                fontSize: compact ? '12px' : '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <IonIcon icon={closeCircleOutline} style={{ fontSize: '15px' }} />
              <span>Tolak</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openActionModal('verify', item);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: compact ? '6px 12px' : '9px 16px',
                borderRadius: '10px',
                border: '1px solid #15803D',
                background: '#15803D',
                color: '#FFFFFF',
                fontSize: compact ? '12px' : '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <IonIcon icon={checkmarkCircleOutline} style={{ fontSize: '15px' }} />
              <span>Setujui</span>
            </button>
          </>
        )}

        {canUnverify && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openActionModal('unverify', item);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: compact ? '6px 11px' : '9px 14px',
              borderRadius: '10px',
              border: '1px solid #CBD5E1',
              background: '#FFFFFF',
              color: '#334155',
              fontSize: compact ? '12px' : '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <IonIcon icon={refreshOutline} style={{ fontSize: '15px', color: '#B90101' }} />
            <span>Batalkan Keputusan</span>
          </button>
        )}

        {!canDecide && !canUnverify && lockedReason && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '11.5px',
              color: '#64748B',
              background: '#F1F5F9',
              padding: '5px 10px',
              borderRadius: '8px',
            }}
          >
            <IonIcon icon={lockClosedOutline} style={{ fontSize: '13px' }} />
            <span>{lockedReason}</span>
          </span>
        )}
      </div>
    );
  };

  const activeItems = activeTab === 'undone' ? undoneItems : doneItems;

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Verifikasi Izin / Cuti"
            subtitle={formatMonthYearLabel(selectedYear, selectedMonth)}
            rightSlot={
              <button
                type="button"
                aria-label="Pilih periode verifikasi"
                onClick={() => setPickerOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: '999px',
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'var(--tp-appbar-action-bg)',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <IonIcon icon={calendarOutline} style={{ fontSize: '15px' }} />
                <span>{formatMonthYearLabel(selectedYear, selectedMonth)}</span>
              </button>
            }
          />

          <div className="tp-sheet-canvas" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Segment Tabs */}
            <div
              role="tablist"
              aria-label="Status Verifikasi"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px',
                padding: '4px',
                background: '#F1F5F9',
                borderRadius: '14px',
              }}
            >
              {(
                [
                  { key: 'undone', label: 'Menunggu', count: undoneItems.length },
                  { key: 'done', label: 'Selesai', count: doneItems.length },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.key)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: 'none',
                      background: isSelected ? '#FFFFFF' : 'transparent',
                      color: isSelected ? '#B90101' : '#475569',
                      boxShadow: isSelected ? '0 1px 4px rgba(15,23,42,0.08)' : 'none',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{tab.label}</span>
                    <span
                      style={{
                        minWidth: '22px',
                        padding: '1px 7px',
                        borderRadius: '999px',
                        background: isSelected ? '#FEE2E2' : '#E2E8F0',
                        color: isSelected ? '#B90101' : '#475569',
                        fontSize: '11.5px',
                        fontWeight: 700,
                      }}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Filter Bar */}
            <div className="tp-card-soft" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="tp-input-box" style={{ padding: '0 12px' }}>
                <IonIcon icon={searchOutline} style={{ fontSize: '17px', color: '#64748B', flexShrink: 0 }} />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari Nama pegawai atau NUP..."
                  aria-label="Cari Nama pegawai atau NUP"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setSearchInput('')}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#64748B',
                      display: 'inline-flex',
                      padding: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    <IonIcon icon={closeOutline} style={{ fontSize: '16px' }} />
                  </button>
                )}
              </div>

              <Select2Field
                id="verifikasi-filter-alasan"
                ariaLabel="Filter alasan pengajuan"
                placeholder="Semua Alasan Izin / Cuti"
                searchPlaceholder="Cari jenis alasan..."
                allowClear
                value={selectedAlasanId}
                onChange={setSelectedAlasanId}
                options={reasons
                  .filter((r) => r.alasan_id !== undefined && r.alasan_id !== null)
                  .map((r) => ({
                    value: String(r.alasan_id),
                    label: r.label,
                    sublabel: r.is_potong_cuti === 1 ? 'Potong Cuti' : r.alasan_group || undefined,
                  }))}
              />
            </div>

            {/* List */}
            {loading ? (
              <div style={{ padding: '28px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : activeItems.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={documentTextOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  {activeTab === 'undone'
                    ? 'Tidak ada pengajuan menunggu verifikasi'
                    : 'Belum ada riwayat pengajuan selesai pada filter ini'}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {activeItems.map((item) => {
                  const statusVisual = resolveLeaveStatusVisual(item.status_label, item.status);
                  const reasonText = item.alasan_ket || item.alasan;
                  const startFormatted = formatIndonesianShortDate(item.tanggal_awal);
                  const endFormatted = formatIndonesianShortDate(item.tanggal_akhir);
                  const dateRangeText =
                    item.tanggal_awal && item.tanggal_akhir && item.tanggal_awal !== item.tanggal_akhir
                      ? `${startFormatted} s.d. ${endFormatted}`
                      : startFormatted;

                  return (
                    <div
                      key={item.id}
                      className="tp-card-soft"
                      style={{
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        cursor: 'pointer',
                      }}
                      onClick={() => setDetailItem(item)}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '10px',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#0F172A' }}>
                            {item.nama}
                          </div>
                          <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                            NUP {item.nup || '-'} · {item.jabatan || '-'}
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '4px 9px',
                            borderRadius: '999px',
                            background: statusVisual.background,
                            color: statusVisual.color,
                            flexShrink: 0,
                          }}
                        >
                          {statusVisual.label}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12.5px',
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 700,
                            color: '#B90101',
                            background: '#FEF2F2',
                            padding: '3px 8px',
                            borderRadius: '6px',
                          }}
                        >
                          {reasonText}
                        </span>
                        <span style={{ color: '#334155', fontWeight: 600 }}>{dateRangeText}</span>
                      </div>

                      {item.butuh_asman === 0 && activeTab === 'undone' && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            color: '#1D4ED8',
                            background: '#EFF6FF',
                            border: '1px solid #BFDBFE',
                            padding: '5px 8px',
                            borderRadius: '8px',
                          }}
                        >
                          <IonIcon icon={informationCircleOutline} style={{ fontSize: '14px', flexShrink: 0 }} />
                          <span>Dapat langsung diputuskan Manajer (Asisten Manajer tidak wajib / berhalangan).</span>
                        </div>
                      )}

                      {item.keterangan && (
                        <div style={{ fontSize: '12.5px', color: 'var(--tp-text-secondary)', lineHeight: 1.4 }}>
                          {item.keterangan}
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          paddingTop: '6px',
                          borderTop: '1px solid #F1F5F9',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={(e) => e.stopPropagation()}>
                          <AttachmentViewButton
                            rawUrl={item.lampiran}
                            previewTitle={`Lampiran ${item.nama}`}
                            onPreviewImage={(url, title) => {
                              setPreviewTitle(title);
                              setPreviewUrl(url);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#B90101',
                              fontSize: '12px',
                              fontWeight: 700,
                              padding: '4px 2px',
                              cursor: 'pointer',
                            }}
                          >
                            Lihat Detail & Alur
                          </button>
                        </div>

                        {renderItemActions(item, true)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Detail Modal */}
        <IonModal
          isOpen={Boolean(detailItem)}
          onDidDismiss={() => setDetailItem(null)}
          className="tp-sheet-modal"
        >
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Detail Pengajuan Izin / Cuti</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setDetailItem(null)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            {detailItem && (
              <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="tp-card-soft" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div>
                      <div style={{ fontSize: '15.5px', fontWeight: 700, color: '#0F172A' }}>{detailItem.nama}</div>
                      <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                        NUP {detailItem.nup || '-'} · {detailItem.jabatan || '-'}
                      </div>
                    </div>
                    {(() => {
                      const vis = resolveLeaveStatusVisual(detailItem.status_label, detailItem.status);
                      return (
                        <span
                          style={{
                            fontSize: '11.5px',
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            background: vis.background,
                            color: vis.color,
                          }}
                        >
                          {vis.label}
                        </span>
                      );
                    })()}
                  </div>

                  <div style={{ fontSize: '13px', color: '#1E293B', marginTop: '4px' }}>
                    <strong>Jenis / Alasan:</strong> {detailItem.alasan_ket || detailItem.alasan}
                  </div>
                  <div style={{ fontSize: '13px', color: '#1E293B' }}>
                    <strong>Periode Izin / Cuti:</strong>{' '}
                    {formatIndonesianShortDate(detailItem.tanggal_awal)} s.d.{' '}
                    {formatIndonesianShortDate(detailItem.tanggal_akhir)}
                  </div>
                  {detailItem.tanggal_pengajuan && (
                    <div style={{ fontSize: '12px', color: '#64748B' }}>
                      Tanggal Pengajuan: {formatIndonesianShortDate(detailItem.tanggal_pengajuan)}
                    </div>
                  )}
                  {detailItem.keterangan && (
                    <div
                      style={{
                        marginTop: '4px',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: '#F8FAFC',
                        fontSize: '12.5px',
                        color: '#334155',
                      }}
                    >
                      {detailItem.keterangan}
                    </div>
                  )}

                  {detailItem.lampiran && (
                    <div style={{ marginTop: '4px' }}>
                      <AttachmentViewButton
                        rawUrl={detailItem.lampiran}
                        previewTitle={`Lampiran ${detailItem.nama}`}
                        onPreviewImage={(url, title) => {
                          setPreviewTitle(title);
                          setPreviewUrl(url);
                        }}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', marginBottom: '8px' }}>
                    Alur Persetujuan 3 Tahap
                  </div>
                  <LeaveApprovalTimeline source={detailItem} />
                </div>

                {renderItemActions(detailItem, false)}
              </div>
            )}
          </IonContent>
        </IonModal>

        {/* Action Confirmation Modal */}
        <IonModal
          isOpen={Boolean(actionConfirm)}
          onDidDismiss={() => {
            if (!actionSubmitting) setActionConfirm(null);
          }}
          className="tp-sheet-modal"
        >
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>
                {actionConfirm?.mode === 'verify'
                  ? 'Konfirmasi Setujui Pengajuan'
                  : actionConfirm?.mode === 'reject'
                    ? 'Konfirmasi Tolak Pengajuan'
                    : 'Batalkan Keputusan Verifikasi'}
              </IonTitle>
              <IonButtons slot="end">
                <IonButton
                  onClick={() => {
                    if (!actionSubmitting) setActionConfirm(null);
                  }}
                  color="light"
                >
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            {actionConfirm && (
              <div style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="tp-card-soft" style={{ padding: '12px 14px', fontSize: '13px' }}>
                  <div style={{ fontWeight: 700, color: '#0F172A' }}>{actionConfirm.item.nama}</div>
                  <div style={{ color: '#475569', marginTop: '2px' }}>
                    {actionConfirm.item.alasan_ket || actionConfirm.item.alasan} ·{' '}
                    {formatIndonesianShortDate(actionConfirm.item.tanggal_awal)} s.d.{' '}
                    {formatIndonesianShortDate(actionConfirm.item.tanggal_akhir)}
                  </div>
                </div>

                {actionConfirm.mode === 'verify' &&
                  actionConfirm.item.approval_level === 2 &&
                  actionConfirm.item.butuh_asman === 1 &&
                  (actionConfirm.item.approve_3 === null || actionConfirm.item.approve_3 === undefined) && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '8px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: '#FFFBEB',
                        border: '1px solid #FDE68A',
                        color: '#92400E',
                        fontSize: '12.5px',
                        lineHeight: 1.4,
                      }}
                    >
                      <IonIcon icon={alertCircleOutline} style={{ fontSize: '17px', flexShrink: 0, marginTop: '1px' }} />
                      <span>
                        Asisten Manajer belum menyetujui pengajuan ini. Jika Asisten Manajer wajib menyetujui dan tidak
                        sedang berhalangan, persetujuan akan ditahan oleh sistem.
                      </span>
                    </div>
                  )}

                {actionConfirm.mode === 'reject' && (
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
                      lineHeight: 1.4,
                    }}
                  >
                    <IonIcon icon={alertCircleOutline} style={{ fontSize: '17px', flexShrink: 0, marginTop: '1px' }} />
                    <span>
                      Penolakan bersifat <strong>final</strong> dan menghentikan alur persetujuan ke tingkat
                      berikutnya. Dianjurkan mengisi catatan alasan penolakan.
                    </span>
                  </div>
                )}

                {actionConfirm.mode === 'unverify' ? (
                  <div style={{ fontSize: '13.5px', color: '#334155', lineHeight: 1.5 }}>
                    Apakah Anda yakin ingin membatalkan keputusan Anda pada pengajuan ini? Pengajuan akan kembali ke
                    tab <strong>Menunggu</strong> di level Anda.
                  </div>
                ) : (
                  <div className="tp-input-group">
                    <label className="tp-input-label" htmlFor="verifikasi-catatan-input">
                      {actionConfirm.mode === 'reject'
                        ? 'Catatan / Alasan Penolakan (Disarankan)'
                        : 'Catatan Verifikasi (Opsional)'}
                    </label>
                    <div className="tp-input-box" style={{ padding: '10px 14px', minHeight: '84px' }}>
                      <textarea
                        id="verifikasi-catatan-input"
                        rows={3}
                        value={actionNote}
                        onChange={(e) => setActionNote(e.target.value)}
                        placeholder={
                          actionConfirm.mode === 'reject'
                            ? 'Tuliskan alasan penolakan...'
                            : 'Tuliskan catatan tambahan jika ada...'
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
                    disabled={actionSubmitting}
                    onClick={() => setActionConfirm(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className={`tp-pill-button ${actionSubmitting ? 'tp-btn-disabled' : 'tp-btn-primary'}`}
                    disabled={actionSubmitting}
                    style={
                      actionConfirm.mode === 'verify'
                        ? { background: '#15803D', borderColor: '#15803D' }
                        : undefined
                    }
                    onClick={() => void handleConfirmAction()}
                  >
                    {actionSubmitting ? (
                      <IonSpinner name="crescent" />
                    ) : actionConfirm.mode === 'verify' ? (
                      <span>Ya, Setujui</span>
                    ) : actionConfirm.mode === 'reject' ? (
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

        <MonthYearPicker
          isOpen={pickerOpen}
          year={selectedYear}
          month={selectedMonth}
          allowAllYear
          onDismiss={() => setPickerOpen(false)}
          onSelect={(y, m) => {
            setSelectedYear(y);
            setSelectedMonth(m);
          }}
        />

        <ImagePreviewModal
          isOpen={Boolean(previewUrl)}
          imageUrl={previewUrl}
          title={previewTitle}
          onDismiss={() => setPreviewUrl(null)}
        />

        <IonAlert
          isOpen={Boolean(typedAlert)}
          onDidDismiss={() => setTypedAlert(null)}
          header={typedAlert?.header || 'Informasi'}
          message={typedAlert?.message || ''}
          buttons={[{ text: 'Mengerti', role: 'cancel' }]}
        />

        <IonToast
          isOpen={Boolean(toastMsg)}
          message={toastMsg ?? ''}
          duration={2800}
          color="dark"
          className="tp-toast"
          onDidDismiss={() => setToastMsg(null)}
        />
      </IonContent>
    </IonPage>
  );
};
