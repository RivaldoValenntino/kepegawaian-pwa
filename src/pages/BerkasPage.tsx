import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IonContent,
  IonIcon,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonToast,
  RefresherCustomEvent,
} from '@ionic/react';
import {
  checkmarkCircleOutline,
  closeOutline,
  cloudUploadOutline,
  documentTextOutline,
  openOutline,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';
import { ImagePreviewModal } from '../components/ImagePreviewModal';
import { Select2Field } from '../components/Select2Field';
import { SubpageHeader } from '../components/SubpageHeader';
import { resolveAssetUrl } from '../config/env';
import {
  fetchJenisBerkas,
  fetchPegawaiBerkas,
  uploadPegawaiBerkas,
} from '../services/menuService';
import { BerkasPegawaiItem, JenisBerkasItem } from '../types/api';

type VerificationFilter = 'all' | 'verified' | 'unverified';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);
}

export const BerkasPage: React.FC = () => {
  const [items, setItems] = useState<BerkasPegawaiItem[]>([]);
  const [jenisList, setJenisList] = useState<JenisBerkasItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<VerificationFilter>('all');
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedJenis, setSelectedJenis] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [berkas, jenis] = await Promise.all([fetchPegawaiBerkas(), fetchJenisBerkas()]);
      setItems(berkas);
      setJenisList(jenis);
      if (jenis.length > 0 && !selectedJenis) {
        setSelectedJenis(jenis[0].nama_berkas);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar berkas.');
    } finally {
      setLoading(false);
    }
  }, [selectedJenis]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData();
    e.detail.complete();
  };

  const filteredItems = useMemo(() => {
    if (filter === 'verified') return items.filter((it) => it.is_verified);
    if (filter === 'unverified') return items.filter((it) => !it.is_verified);
    return items;
  }, [items, filter]);

  const verifiedCount = useMemo(() => items.filter((it) => it.is_verified).length, [items]);
  const unverifiedCount = useMemo(() => items.filter((it) => !it.is_verified).length, [items]);

  const handleOpenBerkas = (item: BerkasPegawaiItem) => {
    if (!item.link) return;
    const resolved = resolveAssetUrl(item.link);
    if (!resolved) return;
    if (isImageUrl(resolved)) {
      setPreviewImage({ url: resolved, title: item.name });
      return;
    }
    window.open(resolved, '_blank', 'noopener,noreferrer');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setToastMsg('Ukuran file maksimal 10 MB.');
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJenis.trim()) {
      setToastMsg('Silakan pilih jenis berkas terlebih dahulu.');
      return;
    }
    if (!selectedFile) {
      setToastMsg('Silakan pilih file berkas untuk diunggah.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await uploadPegawaiBerkas({
        namaBerkas: selectedJenis,
        keterangan,
        file: selectedFile,
      });
      setToastMsg(res.message);
      setUploadOpen(false);
      setKeterangan('');
      setSelectedFile(null);
      await loadData();
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Berkas Pribadi"
            subtitle="Dokumen kepegawaian Anda"
            rightSlot={
              <>
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  aria-label="Unggah berkas baru"
                  style={{
                    background: '#FFFFFF',
                    border: 'none',
                    color: '#B90101',
                    borderRadius: '10px',
                    height: '36px',
                    padding: '0 10px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <IonIcon icon={cloudUploadOutline} style={{ fontSize: '16px' }} />
                  <span>Unggah</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  aria-label="Muat ulang berkas"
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
                  }}
                >
                  <IonIcon icon={refreshOutline} style={{ fontSize: '18px' }} />
                </button>
              </>
            }
          />

          <div className="tp-sheet-canvas">
            {/* Verification Status Filter Chips */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
              {[
                { key: 'all' as VerificationFilter, label: `Semua (${items.length})` },
                { key: 'verified' as VerificationFilter, label: `Terverifikasi (${verifiedCount})` },
                { key: 'unverified' as VerificationFilter, label: `Belum (${unverifiedCount})` },
              ].map((tab) => {
                const isActive = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    style={{
                      borderRadius: '999px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: 700,
                      border: isActive ? '1px solid #B90101' : '1px solid #CBD5E1',
                      background: isActive ? '#B90101' : '#FFFFFF',
                      color: isActive ? '#FFFFFF' : '#475569',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {loading ? (
              <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : filteredItems.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={documentTextOutline} style={{ fontSize: '34px', color: '#94A3B8' }} />
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A', marginTop: '8px' }}>
                  Belum Ada Berkas
                </div>
                <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                  Klik tombol Unggah di pojok kanan atas untuk menambahkan berkas kepegawaian.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {filteredItems.map((item, idx) => (
                  <div
                    key={`${item.id ?? item.name}-${idx}`}
                    className="tp-card-soft"
                    style={{ padding: '14px' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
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
                          <IonIcon icon={documentTextOutline} style={{ fontSize: '19px' }} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A' }}>
                            {item.name}
                          </div>
                          {item.date && (
                            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                              {item.date}
                            </div>
                          )}
                        </div>
                      </div>

                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          background: item.is_verified ? '#DCFCE7' : '#FEF3C7',
                          color: item.is_verified ? '#15803D' : '#B45309',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          flexShrink: 0,
                        }}
                      >
                        <IonIcon
                          icon={item.is_verified ? checkmarkCircleOutline : timeOutline}
                          style={{ fontSize: '13px' }}
                        />
                        <span>{item.is_verified ? 'Terverifikasi' : 'Menunggu'}</span>
                      </span>
                    </div>

                    {item.description && (
                      <div style={{ fontSize: '12px', color: '#475569', marginTop: '8px', lineHeight: 1.45 }}>
                        {item.description}
                      </div>
                    )}

                    {item.link && (
                      <button
                        type="button"
                        onClick={() => handleOpenBerkas(item)}
                        style={{
                          marginTop: '10px',
                          background: '#F8FAFC',
                          border: '1px solid #CBD5E1',
                          borderRadius: '10px',
                          padding: '7px 12px',
                          color: '#B90101',
                          fontSize: '12px',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                        }}
                      >
                        <IonIcon icon={openOutline} style={{ fontSize: '15px' }} />
                        <span>Lihat Berkas</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Upload Berkas Modal */}
        <IonModal
          isOpen={uploadOpen}
          onDidDismiss={() => !submitting && setUploadOpen(false)}
          initialBreakpoint={0.78}
          breakpoints={[0, 0.78, 0.94]}
          style={{ '--border-radius': '24px 24px 0 0' } as React.CSSProperties}
        >
          <IonContent>
            <form onSubmit={(e) => void handleUploadSubmit(e)} style={{ padding: '18px 16px 28px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '16px',
                }}
              >
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A' }}>
                  Unggah Berkas Pegawai
                </div>
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  aria-label="Tutup form unggah"
                  style={{
                    background: '#F1F5F9',
                    border: 'none',
                    borderRadius: '999px',
                    width: '32px',
                    height: '32px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IonIcon icon={closeOutline} style={{ fontSize: '18px' }} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <Select2Field
                  id="berkas-jenis"
                  label="Jenis Berkas"
                  required
                  disabled={jenisList.length === 0}
                  placeholder={jenisList.length === 0 ? 'Memuat daftar jenis...' : 'Pilih jenis berkas...'}
                  searchPlaceholder="Cari jenis berkas..."
                  value={selectedJenis}
                  onChange={setSelectedJenis}
                  options={jenisList.map((j) => ({
                    value: j.nama_berkas,
                    label: j.nama_berkas,
                    sublabel: j.kategori || undefined,
                    keywords: j.kategori || undefined,
                  }))}
                />

                <div>
                  <label
                    htmlFor="berkas-ket"
                    style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}
                  >
                    Keterangan (Opsional)
                  </label>
                  <input
                    id="berkas-ket"
                    type="text"
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                    placeholder="Contoh: Nomor dokumen atau tahun terbit"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      fontSize: '13px',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="berkas-file"
                    style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}
                  >
                    File Dokumen (PDF / JPG / PNG / WEBP, maks. 10 MB)
                  </label>
                  <input
                    id="berkas-file"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                    onChange={handleFileChange}
                    required
                    style={{
                      width: '100%',
                      padding: '8px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      background: '#F8FAFC',
                      fontSize: '12.5px',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  className="tp-pill-button tp-btn-primary"
                  disabled={submitting}
                  style={{ marginTop: '6px' }}
                >
                  {submitting ? 'Mengunggah...' : 'Simpan & Unggah Berkas'}
                </button>
              </div>
            </form>
          </IonContent>
        </IonModal>

        <ImagePreviewModal
          isOpen={Boolean(previewImage)}
          imageUrl={previewImage?.url ?? null}
          title={previewImage?.title}
          onDismiss={() => setPreviewImage(null)}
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
