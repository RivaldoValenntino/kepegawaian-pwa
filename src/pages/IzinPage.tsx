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
  addOutline,
  calendarOutline,
  chevronDownOutline,
  chevronUpOutline,
  closeOutline,
  documentTextOutline,
  trashOutline,
} from 'ionicons/icons';
import { AttachmentViewButton } from '../components/AttachmentViewButton';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { IzinAttachmentField } from '../components/IzinAttachmentField';
import {
  LeaveApprovalMiniStepper,
  LeaveApprovalTimeline,
} from '../components/LeaveApprovalTimeline';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { Select2Field } from '../components/Select2Field';
import { SubpageHeader } from '../components/SubpageHeader';
import {
  buildLeaveProgressSummary,
  formatLeaveBadgeWithProgress,
  resolveLeaveStatusVisual,
} from '../domain/leaveApproval';
import { useServerClock } from '../hooks/useServerClock';
import { formatMonthYearLabel, formatPeriodYYYYMM } from '../lib/time';
import {
  deleteIzinRequest,
  fetchAlasanIzin,
  fetchIzinList,
  fetchKuotaCuti,
  submitIzinInsert,
} from '../services/menuService';
import { AlasanIzinItem, IzinListItem, KuotaCutiResponse } from '../types/api';

export const IzinPage: React.FC = () => {
  const { wib } = useServerClock();
  const [selectedYear, setSelectedYear] = useState(wib.year);
  const [selectedMonth, setSelectedMonth] = useState(wib.month);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [items, setItems] = useState<IzinListItem[]>([]);
  const [kuota, setKuota] = useState<KuotaCutiResponse | null>(null);
  const [reasons, setReasons] = useState<AlasanIzinItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const [formOpen, setFormOpen] = useState(false);
  const [selectedReasonLabel, setSelectedReasonLabel] = useState('');
  const [startDate, setStartDate] = useState(wib.isoDate);
  const [endDate, setEndDate] = useState(wib.isoDate);
  const [description, setDescription] = useState('');
  const [attachmentFilename, setAttachmentFilename] = useState<string | null>(null);
  const [attachmentUploading, setAttachmentUploading] = useState(false);
  const [attachmentResetToken, setAttachmentResetToken] = useState(0);
  const [formErrorMsg, setFormErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [historyPreviewUrl, setHistoryPreviewUrl] = useState<string | null>(null);
  const [historyPreviewTitle, setHistoryPreviewTitle] = useState('Lampiran Pengajuan');
  const [cancelTarget, setCancelTarget] = useState<IzinListItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async (yr: number, mo: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [listRes, kuotaRes] = await Promise.allSettled([
        fetchIzinList(formatPeriodYYYYMM(yr, mo)),
        fetchKuotaCuti(),
      ]);
      if (listRes.status === 'fulfilled') setItems(listRes.value);
      else setErrorMsg(listRes.reason instanceof Error ? listRes.reason.message : 'Gagal memuat riwayat izin.');
      if (kuotaRes.status === 'fulfilled') setKuota(kuotaRes.value);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth, loadData]);

  const activeReason = reasons.find((r) => r.label === selectedReasonLabel);

  const syncDatesToReasonMin = useCallback(
    (reasonItem?: AlasanIzinItem) => {
      const minDate = reasonItem?.min_date?.trim();
      if (!minDate) return;
      setStartDate((prevStart) => {
        const nextStart = !prevStart || prevStart < minDate ? minDate : prevStart;
        setEndDate((prevEnd) => (!prevEnd || prevEnd < nextStart ? nextStart : prevEnd));
        return nextStart;
      });
    },
    []
  );

  const handleOpenForm = async () => {
    setFormErrorMsg(null);
    setFormOpen(true);
    if (reasons.length === 0) {
      try {
        const ref = await fetchAlasanIzin();
        setReasons(ref);
        if (ref.length > 0 && !selectedReasonLabel) {
          setSelectedReasonLabel(ref[0].label);
          syncDatesToReasonMin(ref[0]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal memuat alasan izin.';
        setFormErrorMsg(msg);
        setToastMsg(msg);
      }
    } else if (activeReason) {
      syncDatesToReasonMin(activeReason);
    }
  };

  const handleReasonChange = (nextLabel: string) => {
    setSelectedReasonLabel(nextLabel);
    setFormErrorMsg(null);
    const matched = reasons.find((r) => r.label === nextLabel);
    syncDatesToReasonMin(matched);
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    setFormErrorMsg(null);
    if (nextStart && (!endDate || endDate < nextStart)) {
      setEndDate(nextStart);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrorMsg(null);

    if (attachmentUploading) {
      setToastMsg('Mohon tunggu hingga unggahan lampiran selesai.');
      return;
    }

    const matched = reasons.find((r) => r.label === selectedReasonLabel);
    if (!selectedReasonLabel || !description.trim()) {
      setFormErrorMsg('Alasan dan keterangan wajib diisi.');
      return;
    }

    if (!startDate || !endDate) {
      setFormErrorMsg('Tanggal mulai dan tanggal selesai wajib diisi.');
      return;
    }

    if (matched?.min_date && startDate < matched.min_date) {
      setFormErrorMsg(
        `Tanggal mulai minimal ${matched.min_date} sesuai aturan alasan yang dipilih.`
      );
      return;
    }

    if (endDate < startDate) {
      setFormErrorMsg('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    if (matched?.attachment_required && !attachmentFilename) {
      setFormErrorMsg('Lampiran dokumen wajib diunggah untuk alasan pengajuan ini.');
      return;
    }

    setSubmitting(true);
    try {
      await submitIzinInsert({
        reason: selectedReasonLabel,
        description: description.trim(),
        start_date: startDate,
        end_date: endDate,
        alasan_id: matched?.alasan_id,
        is_potong_cuti: matched?.is_potong_cuti,
        filename: attachmentFilename || undefined,
      });
      setFormOpen(false);
      setDescription('');
      setAttachmentFilename(null);
      setAttachmentResetToken((prev) => prev + 1);
      setFormErrorMsg(null);
      setToastMsg('Pengajuan izin berhasil dikirim.');
      await loadData(selectedYear, selectedMonth);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim pengajuan izin.';
      setFormErrorMsg(msg);
      setToastMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      await deleteIzinRequest(cancelTarget.id);
      setCancelTarget(null);
      setToastMsg('Pengajuan izin dibatalkan.');
      await loadData(selectedYear, selectedMonth);
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Gagal membatalkan pengajuan.');
    }
  };

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData(selectedYear, selectedMonth);
    e.detail.complete();
  };

  const toggleExpanded = (id: string | number) => {
    const key = String(id);
    setExpandedIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sisaKuotaValue = kuota?.sisa_kuota ?? kuota?.akhir_sisa_kuota ?? kuota?.sisa_cuti;
  const kuotaAwalValue = kuota?.kuota_awal;
  const cutiTerpakaiValue = kuota?.total_cuti ?? kuota?.cuti_terpakai;
  const hasKuotaData =
    kuota &&
    (sisaKuotaValue !== undefined ||
      kuotaAwalValue !== undefined ||
      cutiTerpakaiValue !== undefined);

  const effectiveMinEndDate =
    startDate && activeReason?.min_date
      ? startDate > activeReason.min_date
        ? startDate
        : activeReason.min_date
      : startDate || activeReason?.min_date || undefined;

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Pengajuan Izin & Cuti"
            subtitle={formatMonthYearLabel(selectedYear, selectedMonth)}
            rightSlot={
              <button
                type="button"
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
            {hasKuotaData && (
              <div
                className="tp-card-soft"
                style={{
                  padding: '12px 14px',
                  background: '#FEF2F2',
                  borderColor: '#FECACA',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#991B1B' }}>
                    Sisa Kuota Cuti Tahunan
                  </span>
                  <span style={{ fontSize: '15px', fontWeight: 700, color: '#B90101' }}>
                    {String(sisaKuotaValue ?? '-')} Hari
                  </span>
                </div>

                {(kuotaAwalValue !== undefined ||
                  cutiTerpakaiValue !== undefined ||
                  (kuota?.akhir_sisa_kuota !== undefined &&
                    kuota.akhir_sisa_kuota !== sisaKuotaValue)) && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        kuota?.akhir_sisa_kuota !== undefined &&
                        kuota.akhir_sisa_kuota !== sisaKuotaValue
                          ? 'repeat(3, 1fr)'
                          : 'repeat(2, 1fr)',
                      gap: '8px',
                      paddingTop: '8px',
                      borderTop: '1px dashed #FCA5A5',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '10.5px', color: '#7F1D1D' }}>Kuota Awal</div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#991B1B' }}>
                        {String(kuotaAwalValue ?? '-')} Hari
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '10.5px', color: '#7F1D1D' }}>Terpakai</div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#991B1B' }}>
                        {String(cutiTerpakaiValue ?? '-')} Hari
                      </div>
                    </div>
                    {kuota?.akhir_sisa_kuota !== undefined &&
                      kuota.akhir_sisa_kuota !== sisaKuotaValue && (
                        <div>
                          <div style={{ fontSize: '10.5px', color: '#7F1D1D' }}>Akhir Sisa</div>
                          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#B90101' }}>
                            {String(kuota.akhir_sisa_kuota)} Hari
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="tp-pill-button tp-btn-primary"
              onClick={() => void handleOpenForm()}
            >
              <IonIcon icon={addOutline} style={{ fontSize: '19px' }} />
              <span>Buat Pengajuan Izin / Cuti</span>
            </button>

            {loading ? (
              <div style={{ padding: '28px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : items.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={documentTextOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  Belum ada pengajuan izin pada periode ini
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {items.map((item) => {
                  const statusVisual = resolveLeaveStatusVisual(item.status_label, item.status);
                  const badgeLabel = formatLeaveBadgeWithProgress(statusVisual, item.status);
                  const isExpanded = Boolean(expandedIds[String(item.id)]);
                  const hasApprovalInfo = Boolean(
                    item.approved_3 ||
                      item.approved_2 ||
                      item.approved_1 ||
                      item.approve_3_dt ||
                      item.approve_2_dt ||
                      item.approve_1_dt ||
                      item.approve_3 !== undefined ||
                      item.approve_2 !== undefined ||
                      item.approve_1 !== undefined ||
                      item.approved_by ||
                      item.catatan_3 ||
                      item.catatan_2 ||
                      item.catatan_1 ||
                      (typeof item.status === 'string' && /\d+\/\d+/.test(item.status))
                  );
                  const progressSummary = hasApprovalInfo
                    ? buildLeaveProgressSummary(item, statusVisual.tone)
                    : null;

                  return (
                    <div key={String(item.id)} className="tp-card-soft" style={{ padding: '14px' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '10px',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '14px', fontWeight: 700 }}>{item.reason}</div>
                          <div style={{ fontSize: '12px', color: 'var(--tp-text-muted)', marginTop: '2px' }}>
                            {item.date}
                          </div>
                          {item.submission_date && (
                            <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                              Diajukan: {item.submission_date}
                            </div>
                          )}
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '4px 9px',
                            borderRadius: '999px',
                            background: statusVisual.background,
                            color: statusVisual.color,
                            flexShrink: 0,
                          }}
                        >
                          {badgeLabel}
                        </span>
                      </div>

                      {item.description && (
                        <div style={{ fontSize: '12.5px', color: 'var(--tp-text-secondary)', marginTop: '8px' }}>
                          {item.description}
                        </div>
                      )}

                      {hasApprovalInfo && (
                        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <LeaveApprovalMiniStepper source={item} summaryText={progressSummary} />

                          <button
                            type="button"
                            onClick={() => toggleExpanded(item.id)}
                            aria-expanded={isExpanded}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '7px 10px',
                              borderRadius: '9px',
                              border: '1px solid #E2E8F0',
                              background: '#F8FAFC',
                              color: '#334155',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <span>Alur Persetujuan (3 Tahap)</span>
                            <IonIcon
                              icon={isExpanded ? chevronUpOutline : chevronDownOutline}
                              style={{ fontSize: '15px' }}
                            />
                          </button>

                          {isExpanded && (
                            <div>
                              <LeaveApprovalTimeline source={item} compact />
                            </div>
                          )}
                        </div>
                      )}

                      {(item.file || item.can_cancel) && (
                        <div
                          style={{
                            marginTop: '10px',
                            display: 'flex',
                            justifyContent: 'flex-end',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <AttachmentViewButton
                            rawUrl={item.file}
                            previewTitle={`Lampiran ${item.reason}`}
                            onPreviewImage={(resolvedUrl, title) => {
                              setHistoryPreviewTitle(title);
                              setHistoryPreviewUrl(resolvedUrl);
                            }}
                          />

                          {item.can_cancel && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(item)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: '1px solid #FECACA',
                                background: '#FEF2F2',
                                color: '#DC2626',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              <IonIcon icon={trashOutline} style={{ fontSize: '14px' }} />
                              <span>Batalkan</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <IonModal isOpen={formOpen} onDidDismiss={() => setFormOpen(false)} className="tp-sheet-modal">
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Pengajuan Izin / Cuti</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setFormOpen(false)} color="light">
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <form
              noValidate
              onSubmit={(e) => void handleSubmitForm(e)}
              style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              {formErrorMsg && <div className="tp-error-box">{formErrorMsg}</div>}

              <div className="tp-input-group">
                <Select2Field
                  id="izin-alasan"
                  label="Alasan Izin / Cuti"
                  required
                  placeholder={reasons.length === 0 ? 'Memuat daftar alasan...' : '-- Pilih Alasan --'}
                  searchPlaceholder="Cari alasan izin atau cuti..."
                  disabled={reasons.length === 0}
                  value={selectedReasonLabel}
                  onChange={handleReasonChange}
                  options={reasons.map((r) => ({
                    value: r.label,
                    label: r.label,
                    sublabel: r.is_potong_cuti === 1 ? 'Potong Cuti' : r.alasan_group || undefined,
                    keywords: r.alasan_group || undefined,
                  }))}
                />
                {activeReason?.date_rule_hint && (
                  <span style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)', marginTop: '4px', display: 'block' }}>
                    {activeReason.date_rule_hint}
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="tp-input-group">
                  <label className="tp-input-label" htmlFor="izin-start-date">
                    Tanggal Mulai
                  </label>
                  <div className="tp-input-box">
                    <input
                      id="izin-start-date"
                      type="date"
                      value={startDate}
                      min={activeReason?.min_date || undefined}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="tp-input-group">
                  <label className="tp-input-label" htmlFor="izin-end-date">
                    Tanggal Selesai
                  </label>
                  <div className="tp-input-box">
                    <input
                      id="izin-end-date"
                      type="date"
                      value={endDate}
                      min={effectiveMinEndDate}
                      onChange={(e) => {
                        setEndDate(e.target.value);
                        setFormErrorMsg(null);
                      }}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="tp-input-group">
                <label className="tp-input-label" htmlFor="izin-description">
                  Keterangan
                </label>
                <div className="tp-input-box" style={{ padding: '10px 14px', minHeight: '84px' }}>
                  <textarea
                    id="izin-description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tuliskan keterangan izin/cuti Anda..."
                    style={{
                      width: '100%',
                      border: 'none',
                      outline: 'none',
                      resize: 'vertical',
                      fontFamily: 'var(--ion-font-family)',
                      fontSize: '14px',
                      background: 'transparent',
                    }}
                    required
                  />
                </div>
              </div>

              <IzinAttachmentField
                disabled={submitting}
                resetToken={attachmentResetToken}
                filename={attachmentFilename}
                allowCamera={activeReason?.allow_camera ?? true}
                allowGallery={activeReason?.allow_gallery ?? true}
                allowFile={activeReason?.allow_file ?? true}
                required={activeReason?.attachment_required ?? false}
                onFilenameChange={setAttachmentFilename}
                onUploadingChange={setAttachmentUploading}
                onError={(msg) => {
                  setFormErrorMsg(msg);
                  setToastMsg(msg);
                }}
              />

              <button
                type="submit"
                className={`tp-pill-button ${submitting || attachmentUploading ? 'tp-btn-disabled' : 'tp-btn-primary'}`}
                disabled={submitting || attachmentUploading}
              >
                {submitting ? (
                  <IonSpinner name="crescent" />
                ) : attachmentUploading ? (
                  <span>Mengunggah Lampiran...</span>
                ) : (
                  <span>Kirim Pengajuan</span>
                )}
              </button>
            </form>
          </IonContent>
        </IonModal>

        <IonAlert
          isOpen={Boolean(cancelTarget)}
          onDidDismiss={() => setCancelTarget(null)}
          header="Batalkan Pengajuan"
          message={`Apakah Anda yakin ingin membatalkan pengajuan "${cancelTarget?.reason || ''}"?`}
          buttons={[
            { text: 'Tidak', role: 'cancel' },
            {
              text: 'Ya, Batalkan',
              role: 'destructive',
              handler: () => {
                void handleConfirmCancel();
              },
            },
          ]}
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
          isOpen={Boolean(historyPreviewUrl)}
          imageUrl={historyPreviewUrl}
          title={historyPreviewTitle}
          onDismiss={() => setHistoryPreviewUrl(null)}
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
