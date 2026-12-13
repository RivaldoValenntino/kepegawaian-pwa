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
  informationCircleOutline,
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
  approveVerifikasiAbsenLembur,
  fetchVerifikasiAbsenLemburList,
  rejectVerifikasiAbsenLembur,
  unverifyVerifikasiAbsenLembur,
} from '../services/verifikasiService';
import { useAttendanceStore } from '../stores/attendanceStore';
import { VerifikasiAbsenLemburItem } from '../types/api';

type LemburTab = 'undone' | 'done' | 'rejected';
type LocationFilter = 'all' | 'inside' | 'outside';

function isOvertimeOutside(item: VerifikasiAbsenLemburItem): boolean {
  if (typeof item.is_outside === 'boolean') return item.is_outside;
  return item.is_lokasi_masuk === 0 || item.is_lokasi_pulang === 0;
}

export const VerifikasiAbsenLemburPage: React.FC = () => {
  const { wib } = useServerClock();
  const [selectedYear, setSelectedYear] = useState(wib.year);
  const [selectedMonth, setSelectedMonth] = useState(wib.month);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<LemburTab>('undone');
  const [locationFilter, setLocationFilter] = useState<LocationFilter>('all');
  const [searchInput, setSearchInput] = useState('');

  const [undoneItems, setUndoneItems] = useState<VerifikasiAbsenLemburItem[]>([]);
  const [doneItems, setDoneItems] = useState<VerifikasiAbsenLemburItem[]>([]);
  const [rejectedItems, setRejectedItems] = useState<VerifikasiAbsenLemburItem[]>([]);
  const [wajibVerif, setWajibVerif] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewState, setPreviewState] = useState<{ url: string; title: string } | null>(null);
  const [modalState, setModalState] = useState<{
    item: VerifikasiAbsenLemburItem;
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
      const res = await fetchVerifikasiAbsenLemburList(periodParam);
      setUndoneItems(res.undone);
      setDoneItems(res.done);
      setRejectedItems(res.rejected);
      if (typeof res.is_lembur_wajib_verifikasi === 'boolean') {
        setWajibVerif(res.is_lembur_wajib_verifikasi);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat daftar verifikasi presensi lembur.'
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

  const openModal = (item: VerifikasiAbsenLemburItem, mode: AttendanceVerifyModalMode) => {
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
        res = await approveVerifikasiAbsenLembur({
          id: item.id,
          catatan: actionNote,
        });
      } else if (mode === 'reject') {
        res = await rejectVerifikasiAbsenLembur({
          id: item.id,
          catatan: actionNote,
        });
      } else {
        res = await unverifyVerifikasiAbsenLembur({
          id: item.id,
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
        setToastMsg(err instanceof Error ? err.message : 'Gagal memproses verifikasi lembur.');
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

    const byLoc = raw.filter((item) => {
      if (locationFilter === 'outside') return isOvertimeOutside(item);
      if (locationFilter === 'inside') return !isOvertimeOutside(item);
      return true;
    });

    const kw = searchInput.trim().toLowerCase();
    if (!kw) return byLoc;
    return byLoc.filter((item) => {
      const displayName = item.nama_pegawai || item.name;
      const haystack = `${displayName} ${item.nup ?? ''} ${item.jabatan ?? ''} ${item.description ?? ''} ${item.reason ?? ''}`.toLowerCase();
      return haystack.includes(kw);
    });
  }, [activeTab, locationFilter, undoneItems, doneItems, rejectedItems, searchInput]);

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
            title="Verifikasi Absen Lembur"
            subtitle={`Dalam & Luar Kantor · ${formatMonthYearLabel(selectedYear, selectedMonth)}`}
            rightSlot={
              <button
                type="button"
                aria-label="Pilih periode verifikasi lembur"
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
            {!wajibVerif && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  background: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  color: '#1E40AF',
                  fontSize: '12px',
                }}
              >
                <IonIcon icon={informationCircleOutline} style={{ fontSize: '16px', flexShrink: 0, marginTop: '1px' }} />
                <span>
                  Verifikasi atasan untuk lembur sedang tidak diwajibkan di pengaturan sistem. Anda tetap
                  dapat meninjau dan memverifikasi riwayat lembur bawahan.
                </span>
              </div>
            )}

            {/* 3 Status Tabs */}
            <div
              role="tablist"
              aria-label="Status Verifikasi Lembur"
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

            {/* Location Scope Pills + Search */}
            <div className="tp-card-soft" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {(
                    [
                      { key: 'all', label: 'Semua' },
                      { key: 'inside', label: 'Dalam Kantor' },
                      { key: 'outside', label: 'Luar Kantor' },
                    ] as const
                  ).map((pill) => {
                    const active = locationFilter === pill.key;
                    return (
                      <button
                        key={pill.key}
                        type="button"
                        onClick={() => setLocationFilter(pill.key)}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '999px',
                          border: `1px solid ${active ? '#B90101' : '#CBD5E1'}`,
                          background: active ? '#FEF2F2' : '#FFFFFF',
                          color: active ? '#B90101' : '#475569',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Muat ulang daftar lembur"
                  onClick={() => void loadData()}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#64748B',
                    padding: '4px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                  }}
                >
                  <IonIcon icon={refreshOutline} style={{ fontSize: '17px' }} />
                </button>
              </div>

              <div className="tp-input-box" style={{ padding: '0 12px' }}>
                <IonIcon icon={searchOutline} style={{ fontSize: '17px', color: '#64748B', flexShrink: 0 }} />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari nama pegawai, NUP, atau keterangan lembur..."
                  aria-label="Cari pegawai lembur"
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
            </div>

            {/* List */}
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
                    ? 'Tidak ada presensi lembur menunggu verifikasi'
                    : activeTab === 'done'
                      ? 'Belum ada presensi lembur yang disetujui pada filter ini'
                      : 'Belum ada presensi lembur yang ditolak pada filter ini'}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {filteredItems.map((item) => {
                  const displayName = item.nama_pegawai || item.name;
                  const outside = isOvertimeOutside(item);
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
                      key={item.id}
                      className="tp-card-soft"
                      style={{
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      {/* Header */}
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
                            {displayName}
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
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '6px',
                              background: outside ? '#FEF3C7' : '#DCFCE7',
                              color: outside ? '#B45309' : '#15803D',
                            }}
                          >
                            {outside ? 'Lembur Luar Kantor' : 'Lembur Dalam Kantor'}
                          </span>
                        </div>
                      </div>

                      {/* Details */}
                      <div style={{ fontSize: '12.5px', color: '#1E293B', display: 'flex', flexWrap: 'wrap', gap: '6px 12px' }}>
                        <span>
                          <strong>Tanggal:</strong> {item.date || '-'}
                        </span>
                        {item.reason && (
                          <span>
                            <strong>Status:</strong> {item.reason}
                          </span>
                        )}
                      </div>

                      {item.description && item.description !== '-' && (
                        <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>
                          Keterangan: {item.description}
                        </div>
                      )}

                      {item.approved_1 && (
                        <div style={{ fontSize: '11.5px', color: '#64748B' }}>{item.approved_1}</div>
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

                      {/* Masuk Evidence */}
                      <VerifikasiPhotoSessionBlock
                        title="Masuk Lembur"
                        time={item.time}
                        isOutside={(item.is_lokasi_masuk ?? (outside ? 0 : 1)) === 0}
                        latitude={item.latitude}
                        longitude={item.longitude}
                        faceUrl={item.photo}
                        locationUrl={item.photo_location}
                        letterUrl={item.photo_letter}
                        employeeName={displayName}
                        onPreview={(url, title) => setPreviewState({ url, title })}
                      />

                      {/* Pulang Evidence */}
                      {hasPulangBlock && (
                        <VerifikasiPhotoSessionBlock
                          title="Pulang Lembur"
                          isCheckOut
                          time={item.time_out}
                          isOutside={(item.is_lokasi_pulang ?? 1) === 0}
                          latitude={item.latitude_out}
                          longitude={item.longitude_out}
                          faceUrl={item.photo_out}
                          locationUrl={item.photo_location_out}
                          letterUrl={item.photo_letter_out}
                          employeeName={displayName}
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
          titleMap={{
            approve: 'Konfirmasi Setujui Lembur',
            reject: 'Konfirmasi Tolak Lembur (Tidak Sah)',
            unverify: 'Batalkan Verifikasi Lembur',
          }}
          subjectName={modalState ? modalState.item.nama_pegawai || modalState.item.name : ''}
          subjectSubtitle={modalState ? `${modalState.item.date} · Lembur` : undefined}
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
