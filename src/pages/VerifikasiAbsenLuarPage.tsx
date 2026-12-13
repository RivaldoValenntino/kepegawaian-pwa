import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IonAlert,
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
  calendarOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  closeOutline,
  documentTextOutline,
  locationOutline,
  refreshOutline,
  searchOutline,
} from 'ionicons/icons';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { SubpageHeader } from '../components/SubpageHeader';
import {
  AttendanceVerifyModalMode,
  VerifikasiDecisionModal,
  VerifikasiPhotoSessionBlock,
} from '../components/VerifikasiPhotoEvidence';
import { isPlaceholderPhotoUrl } from '../config/env';
import { resolveAttendanceStatusBadge } from '../domain/attendanceStatusVisual';
import { useServerClock } from '../hooks/useServerClock';
import { ApiTypedError } from '../lib/apiClient';
import {
  formatMonthYearLabel,
  formatPeriodYYYYMM,
  hasRealAttendanceTime,
} from '../lib/time';
import {
  approveVerifikasiAbsenLuar,
  fetchVerifikasiAbsenLuarList,
  rejectVerifikasiAbsenLuar,
  unverifyVerifikasiAbsenLuar,
} from '../services/verifikasiService';
import { useAttendanceStore } from '../stores/attendanceStore';
import { VerifikasiAbsenLuarItem } from '../types/api';

type OuterTab = 'undone' | 'done' | 'rejected';

export const VerifikasiAbsenLuarPage: React.FC = () => {
  const { wib } = useServerClock();
  const [selectedYear, setSelectedYear] = useState(wib.year);
  const [selectedMonth, setSelectedMonth] = useState(wib.month);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<OuterTab>('undone');
  const [searchInput, setSearchInput] = useState('');

  const [undoneItems, setUndoneItems] = useState<VerifikasiAbsenLuarItem[]>([]);
  const [doneItems, setDoneItems] = useState<VerifikasiAbsenLuarItem[]>([]);
  const [rejectedItems, setRejectedItems] = useState<VerifikasiAbsenLuarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewState, setPreviewState] = useState<{ url: string; title: string } | null>(null);
  const [modalState, setModalState] = useState<{
    item: VerifikasiAbsenLuarItem;
    mode: AttendanceVerifyModalMode;
  } | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [typedAlert, setTypedAlert] = useState<{ header: string; message: string } | null>(null);

  const periodParam = useMemo(
    () => formatPeriodYYYYMM(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchVerifikasiAbsenLuarList(periodParam);
      setUndoneItems(res.undone);
      setDoneItems(res.done);
      setRejectedItems(res.rejected);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat daftar verifikasi presensi luar kantor.'
      );
    } finally {
      setLoading(false);
    }
  }, [periodParam]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData();
    e.detail.complete();
  };

  const openModal = (item: VerifikasiAbsenLuarItem, mode: AttendanceVerifyModalMode) => {
    setActionNote('');
    setModalState({ item, mode });
  };

  const handleConfirmDecision = async () => {
    if (!modalState || submitting) return;
    setSubmitting(true);
    try {
      const { item, mode } = modalState;
      let res: { message: string };
      if (mode === 'approve') {
        res = await approveVerifikasiAbsenLuar({
          id: item.id,
          sumber: item.sumber,
          catatan: actionNote,
        });
      } else if (mode === 'reject') {
        res = await rejectVerifikasiAbsenLuar({
          id: item.id,
          sumber: item.sumber,
          catatan: actionNote,
        });
      } else {
        res = await unverifyVerifikasiAbsenLuar({
          id: item.id,
          sumber: item.sumber,
        });
      }

      setModalState(null);
      setToastMsg(res.message);
      await loadData();
      void useAttendanceStore.getState().refreshNotificationsCount();
    } catch (err) {
      if (err instanceof ApiTypedError) {
        setTypedAlert({
          header: 'Gagal Memproses Verifikasi',
          message: err.message,
        });
      } else {
        setToastMsg(err instanceof Error ? err.message : 'Gagal memproses verifikasi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = useMemo(() => {
    const raw =
      activeTab === 'undone'
        ? undoneItems
        : activeTab === 'done'
          ? doneItems
          : rejectedItems;

    const kw = searchInput.trim().toLowerCase();
    if (!kw) return raw;
    return raw.filter((item) => {
      const haystack = `${item.name} ${item.nup ?? ''} ${item.jabatan ?? ''} ${item.sumber ?? ''} ${item.reason ?? ''} ${item.ket_absen ?? ''}`.toLowerCase();
      return haystack.includes(kw);
    });
  }, [activeTab, undoneItems, doneItems, rejectedItems, searchInput]);

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent
            pullingText="Tarik untuk memperbarui..."
            refreshingSpinner="crescent"
          />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Verifikasi Absen Luar"
            subtitle={`Reguler & Shift · ${formatMonthYearLabel(selectedYear, selectedMonth)}`}
            rightSlot={
              <button
                type="button"
                aria-label="Pilih periode verifikasi absen luar"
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

          <div
            className="tp-sheet-canvas"
            style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            {/* Scope Notice */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '9px 12px',
                borderRadius: '10px',
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                color: '#1E40AF',
                fontSize: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <IonIcon icon={locationOutline} style={{ fontSize: '16px', flexShrink: 0 }} />
                <span>Verifikasi presensi reguler &amp; shift di luar kantor (3 bukti foto).</span>
              </div>
              <button
                type="button"
                aria-label="Muat ulang daftar verifikasi absen luar"
                onClick={() => void loadData()}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#1E40AF',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'inline-flex',
                }}
              >
                <IonIcon icon={refreshOutline} style={{ fontSize: '16px' }} />
              </button>
            </div>

            {/* 3 Segment Tabs */}
            <div
              role="tablist"
              aria-label="Status Verifikasi Absen Luar"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '6px',
                padding: '4px',
                background: '#F1F5F9',
                borderRadius: '14px',
              }}
            >
              {(
                [
                  { key: 'undone', label: 'Menunggu', count: undoneItems.length },
                  { key: 'done', label: 'Disetujui', count: doneItems.length },
                  { key: 'rejected', label: 'Ditolak', count: rejectedItems.length },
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
                      gap: '5px',
                      padding: '9px 6px',
                      borderRadius: '10px',
                      border: 'none',
                      background: isSelected ? '#FFFFFF' : 'transparent',
                      color: isSelected ? '#B90101' : '#475569',
                      boxShadow: isSelected ? '0 1px 4px rgba(15,23,42,0.08)' : 'none',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{tab.label}</span>
                    <span
                      style={{
                        minWidth: '20px',
                        padding: '1px 6px',
                        borderRadius: '999px',
                        background: isSelected ? '#FEE2E2' : '#E2E8F0',
                        color: isSelected ? '#B90101' : '#475569',
                        fontSize: '11px',
                        fontWeight: 700,
                      }}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Filter */}
            <div className="tp-input-box" style={{ padding: '0 12px', background: '#FFFFFF' }}>
              <IonIcon icon={searchOutline} style={{ fontSize: '17px', color: '#64748B', flexShrink: 0 }} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama pegawai, NUP, atau keterangan..."
                aria-label="Cari pegawai presensi luar"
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
                    padding: '4px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                  }}
                >
                  <IonIcon icon={closeOutline} style={{ fontSize: '16px' }} />
                </button>
              )}
            </div>

            {/* Content List */}
            {loading ? (
              <div style={{ padding: '28px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : filteredItems.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={documentTextOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  {activeTab === 'undone'
                    ? 'Tidak ada presensi luar menunggu verifikasi'
                    : activeTab === 'done'
                      ? 'Belum ada presensi luar yang disetujui pada periode ini'
                      : 'Belum ada presensi luar yang ditolak pada periode ini'}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {filteredItems.map((item) => {
                  const statusVis = resolveAttendanceStatusBadge({
                    status: item.status,
                    color: item.color,
                    isApprove: item.is_approve,
                    isRejected: item.is_rejected,
                  });
                  const hasPulangBlock =
                    hasRealAttendanceTime(item.time_out) ||
                    !isPlaceholderPhotoUrl(item.photo_out) ||
                    !isPlaceholderPhotoUrl(item.photo_location_out) ||
                    !isPlaceholderPhotoUrl(item.photo_letter_out);

                  return (
                    <div
                      key={`${item.sumber || 'reguler'}-${item.id}`}
                      className="tp-card-soft"
                      style={{
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      {/* Header Row */}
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
                            {item.name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                            NUP {item.nup || '-'} · {item.jabatan || '-'}
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '3px 9px',
                              borderRadius: '999px',
                              background: statusVis.background,
                              color: statusVis.color,
                            }}
                          >
                            {statusVis.label}
                          </span>
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: '6px',
                              background: item.sumber === 'shift' ? '#EEF2FF' : '#F1F5F9',
                              color: item.sumber === 'shift' ? '#3730A3' : '#475569',
                              textTransform: 'uppercase',
                            }}
                          >
                            {item.sumber === 'shift' ? 'Shift' : 'Reguler'}
                          </span>
                        </div>
                      </div>

                      {/* Date + Reason Meta */}
                      <div style={{ fontSize: '12.5px', color: '#1E293B', display: 'flex', flexWrap: 'wrap', gap: '6px 12px' }}>
                        <span>
                          <strong>Tanggal:</strong> {item.date || '-'}
                        </span>
                        {item.reason && (
                          <span>
                            <strong>Status Harian:</strong> {item.reason}
                          </span>
                        )}
                      </div>

                      {item.ket_absen && item.ket_absen !== '-' && (
                        <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>
                          Keterangan: {item.ket_absen}
                        </div>
                      )}

                      {item.user_approve_absen_luar && (
                        <div style={{ fontSize: '11.5px', color: '#64748B' }}>
                          {item.is_rejected === 1 ? 'Ditolak' : 'Diverifikasi'} oleh:{' '}
                          <strong>{item.user_approve_absen_luar}</strong>
                          {item.rejected_at ? ` (${item.rejected_at})` : ''}
                        </div>
                      )}

                      {item.catatan_verifikasi && (
                        <div
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            background: item.is_rejected === 1 ? '#FEF2F2' : '#FFFBEB',
                            border: `1px solid ${item.is_rejected === 1 ? '#FECACA' : '#FDE68A'}`,
                            color: item.is_rejected === 1 ? '#991B1B' : '#92400E',
                            fontSize: '12px',
                          }}
                        >
                          <strong>Catatan Verifikasi:</strong> {item.catatan_verifikasi}
                        </div>
                      )}

                      {/* Masuk 3-Photo Block */}
                      <VerifikasiPhotoSessionBlock
                        title="Masuk"
                        time={item.time}
                        isOutside={(item.is_lokasi_masuk ?? 0) === 0}
                        latitude={item.latitude}
                        longitude={item.longitude}
                        faceUrl={item.photo}
                        locationUrl={item.photo_location}
                        letterUrl={item.photo_letter}
                        employeeName={item.name}
                        showAllThreeSlots
                        onPreview={(url, title) => setPreviewState({ url, title })}
                      />

                      {/* Pulang 3-Photo Block */}
                      {hasPulangBlock && (
                        <VerifikasiPhotoSessionBlock
                          title="Pulang"
                          isCheckOut
                          time={item.time_out}
                          isOutside={(item.is_lokasi_pulang ?? 1) === 0}
                          latitude={item.latitude_out}
                          longitude={item.longitude_out}
                          faceUrl={item.photo_out}
                          locationUrl={item.photo_location_out}
                          letterUrl={item.photo_letter_out}
                          employeeName={item.name}
                          onPreview={(url, title) => setPreviewState({ url, title })}
                        />
                      )}

                      {/* Action Buttons */}
                      <div
                        style={{
                          display: 'flex',
                          gap: '8px',
                          justifyContent: 'flex-end',
                          paddingTop: '4px',
                        }}
                      >
                        {activeTab === 'undone' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openModal(item, 'reject')}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                                padding: '8px 12px',
                                borderRadius: '999px',
                                border: '1px solid #FECACA',
                                background: '#FEF2F2',
                                color: '#DC2626',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                flex: 1,
                              }}
                            >
                              <IonIcon icon={closeCircleOutline} style={{ fontSize: '15px' }} />
                              <span>Tolak (Tidak Sah)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openModal(item, 'approve')}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                                padding: '8px 12px',
                                borderRadius: '999px',
                                border: '1px solid #15803D',
                                background: '#15803D',
                                color: '#FFFFFF',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                flex: 1,
                              }}
                            >
                              <IonIcon icon={checkmarkCircleOutline} style={{ fontSize: '15px' }} />
                              <span>Setujui</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openModal(item, 'unverify')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              padding: '8px 14px',
                              borderRadius: '999px',
                              border: '1px solid #CBD5E1',
                              background: '#FFFFFF',
                              color: '#334155',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <IonIcon icon={refreshOutline} style={{ fontSize: '14px' }} />
                            <span>Batalkan Verifikasi</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <VerifikasiDecisionModal
          isOpen={Boolean(modalState)}
          mode={modalState?.mode ?? null}
          subjectName={modalState?.item.name ?? ''}
          subjectSubtitle={
            modalState
              ? `${modalState.item.date} · ${modalState.item.sumber === 'shift' ? 'Shift' : 'Reguler'}`
              : undefined
          }
          note={actionNote}
          onNoteChange={setActionNote}
          submitting={submitting}
          onDismiss={() => setModalState(null)}
          onConfirm={() => void handleConfirmDecision()}
        />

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

        <ImagePreviewModal
          isOpen={Boolean(previewState)}
          imageUrl={previewState?.url ?? null}
          title={previewState?.title}
          onDismiss={() => setPreviewState(null)}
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
