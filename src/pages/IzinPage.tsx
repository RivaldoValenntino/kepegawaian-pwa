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
  attachOutline,
  calendarOutline,
  closeOutline,
  documentTextOutline,
  eyeOutline,
  trashOutline,
} from 'ionicons/icons';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { IzinAttachmentField } from '../components/IzinAttachmentField';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { Select2Field } from '../components/Select2Field';
import { SubpageHeader } from '../components/SubpageHeader';
import { resolveAssetUrl } from '../config/env';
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

  const [formOpen, setFormOpen] = useState(false);
  const [selectedReasonLabel, setSelectedReasonLabel] = useState('');
  const [startDate, setStartDate] = useState(wib.isoDate);
  const [endDate, setEndDate] = useState(wib.isoDate);
  const [description, setDescription] = useState('');
  const [attachmentFilename, setAttachmentFilename] = useState<string | null>(null);
  const [attachmentUploading, setAttachmentUploading] = useState(false);
  const [attachmentResetToken, setAttachmentResetToken] = useState(0);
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

  const handleOpenForm = async () => {
    setFormOpen(true);
    if (reasons.length === 0) {
      try {
        const ref = await fetchAlasanIzin();
        setReasons(ref);
        if (ref.length > 0 && !selectedReasonLabel) {
          setSelectedReasonLabel(ref[0].label);
        }
      } catch (err) {
        setToastMsg(err instanceof Error ? err.message : 'Gagal memuat alasan izin.');
      }
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (attachmentUploading) {
      setToastMsg('Mohon tunggu hingga unggahan lampiran selesai.');
      return;
    }
    const matched = reasons.find((r) => r.label === selectedReasonLabel);
    if (!selectedReasonLabel || !description.trim()) {
      setToastMsg('Alasan dan keterangan wajib diisi.');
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
      setToastMsg('Pengajuan izin berhasil dikirim.');
      await loadData(selectedYear, selectedMonth);
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Gagal mengirim pengajuan izin.');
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

  const activeReason = reasons.find((r) => r.label === selectedReasonLabel);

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
            {kuota &&
              (kuota.sisa_kuota !== undefined ||
                kuota.akhir_sisa_kuota !== undefined ||
                kuota.sisa_cuti !== undefined ||
                kuota.total_cuti !== undefined) && (
              <div
                className="tp-card-soft"
                style={{
                  padding: '12px 14px',
                  background: '#FEF2F2',
                  borderColor: '#FECACA',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#991B1B' }}>
                  Sisa Kuota Cuti Tahunan
                </span>
                <span style={{ fontSize: '15px', fontWeight: 700, color: '#B90101' }}>
                  {String(kuota.sisa_kuota ?? kuota.akhir_sisa_kuota ?? kuota.sisa_cuti ?? '-')} Hari
                </span>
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
                  const statusLabel = item.status_label || item.status || 'Menunggu';
                  const isApproved = statusLabel.toLowerCase().includes('setuju');
                  const isRejected = statusLabel.toLowerCase().includes('tolak');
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
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '4px 9px',
                            borderRadius: '999px',
                            background: isRejected ? '#FEE2E2' : isApproved ? '#DCFCE7' : '#FEF3C7',
                            color: isRejected ? '#DC2626' : isApproved ? '#15803D' : '#B45309',
                            flexShrink: 0,
                          }}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      {item.description && (
                        <div style={{ fontSize: '12.5px', color: 'var(--tp-text-secondary)', marginTop: '8px' }}>
                          {item.description}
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
                          {item.file &&
                            (() => {
                              const resolvedFileUrl = resolveAssetUrl(item.file);
                              const isImg = /\.(jpe?g|png|webp|gif|heic|heif)(\?|#|$)/i.test(resolvedFileUrl);
                              return isImg ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHistoryPreviewTitle(`Lampiran ${item.reason}`);
                                    setHistoryPreviewUrl(resolvedFileUrl);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid #CBD5E1',
                                    background: '#FFFFFF',
                                    color: '#0F172A',
                                    fontSize: '11.5px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  <IonIcon icon={eyeOutline} style={{ fontSize: '14px', color: '#B90101' }} />
                                  <span>Lihat Lampiran</span>
                                </button>
                              ) : (
                                <a
                                  href={resolvedFileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid #CBD5E1',
                                    background: '#FFFFFF',
                                    color: '#0F172A',
                                    fontSize: '11.5px',
                                    fontWeight: 600,
                                    textDecoration: 'none',
                                  }}
                                >
                                  <IonIcon icon={attachOutline} style={{ fontSize: '14px', color: '#B90101' }} />
                                  <span>Lihat Lampiran</span>
                                </a>
                              );
                            })()}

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
              onSubmit={(e) => void handleSubmitForm(e)}
              style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div className="tp-input-group">
                <Select2Field
                  id="izin-alasan"
                  label="Alasan Izin / Cuti"
                  required
                  placeholder={reasons.length === 0 ? 'Memuat daftar alasan...' : '-- Pilih Alasan --'}
                  searchPlaceholder="Cari alasan izin atau cuti..."
                  disabled={reasons.length === 0}
                  value={selectedReasonLabel}
                  onChange={setSelectedReasonLabel}
                  options={reasons.map((r) => ({
                    value: r.label,
                    label: r.label,
                    sublabel: r.is_potong_cuti === 1 ? 'Potong Cuti' : r.alasan_group || undefined,
                    keywords: r.alasan_group || undefined,
                  }))}
                />
                {activeReason?.date_rule_hint && (
                  <span style={{ fontSize: '11.5px', color: 'var(--tp-text-muted)', marginTop: '4px', display: 'block' }}>
                    {/minimal\s*h-?\d+/i.test(activeReason.date_rule_hint)
                      ? 'Pengajuan cuti berlaku untuk hari ini dan ke depan.'
                      : activeReason.date_rule_hint}
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="tp-input-group">
                  <label className="tp-input-label">Tanggal Mulai</label>
                  <div className="tp-input-box">
                    <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
                  </div>
                </div>
                <div className="tp-input-group">
                  <label className="tp-input-label">Tanggal Selesai</label>
                  <div className="tp-input-box">
                    <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
                  </div>
                </div>
              </div>

              <div className="tp-input-group">
                <label className="tp-input-label">Keterangan</label>
                <div className="tp-input-box" style={{ padding: '10px 14px', minHeight: '84px' }}>
                  <textarea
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
                onFilenameChange={setAttachmentFilename}
                onUploadingChange={setAttachmentUploading}
                onError={setToastMsg}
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
