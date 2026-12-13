import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  closeOutline,
  documentTextOutline,
  informationCircleOutline,
  lockClosedOutline,
  optionsOutline,
  refreshOutline,
  searchOutline,
  trashOutline,
} from 'ionicons/icons';
import { SubpageHeader } from '../components/SubpageHeader';
import { ApiTypedError } from '../lib/apiClient';
import { formatIndonesianShortDate } from '../lib/time';
import {
  batalIzinAbsenLuarRule,
  fetchIzinAbsenLuarList,
  setIzinAbsenLuarRule,
} from '../services/verifikasiService';
import { useAttendanceStore } from '../stores/attendanceStore';
import { IzinAbsenLuarItem, IzinAbsenLuarListResponse } from '../types/api';

function formatRulePeriod(mulai?: string | null, sampai?: string | null): string {
  if (!mulai && !sampai) return 'Permanen / Tanpa Batas';
  const startLabel = mulai ? formatIndonesianShortDate(mulai) : 'Sekarang';
  const endLabel = sampai ? formatIndonesianShortDate(sampai) : 'Seterusnya';
  return `${startLabel} s.d. ${endLabel}`;
}

export const IzinAbsenLuarPage: React.FC = () => {
  const [data, setData] = useState<IzinAbsenLuarListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');

  const [editItem, setEditItem] = useState<IzinAbsenLuarItem | null>(null);
  const [jenis, setJenis] = useState<'SEMUA' | 'ISTIRAHAT'>('SEMUA');
  const [nilai, setNilai] = useState<0 | 1>(1);
  const [mulai, setMulai] = useState('');
  const [sampai, setSampai] = useState('');
  const [alasan, setAlasan] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [batalTarget, setBatalTarget] = useState<{
    item: IzinAbsenLuarItem;
    ruleId: number;
    scopeLabel: string;
  } | null>(null);
  const [batalSubmitting, setBatalSubmitting] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [typedAlert, setTypedAlert] = useState<{ header: string; message: string } | null>(null);

  const loadData = useCallback(async (q?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchIzinAbsenLuarList(q);
      setData(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat daftar otoritas izin absen luar.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData(searchInput);
    e.detail.complete();
  };

  const applyDefaultsForScope = (item: IzinAbsenLuarItem, targetJenis: 'SEMUA' | 'ISTIRAHAT') => {
    setJenis(targetJenis);
    setFormError(null);
    if (targetJenis === 'ISTIRAHAT') {
      const eff = item.efektif_istirahat ?? item.efektif;
      setNilai(eff === 1 ? 1 : 0);
      setMulai(item.berlaku_mulai_istirahat ?? item.berlaku_mulai ?? '');
      setSampai(item.berlaku_sampai_istirahat ?? item.berlaku_sampai ?? '');
      setAlasan(item.alasan_istirahat ?? item.alasan ?? '');
    } else {
      setNilai(item.efektif === 1 ? 1 : 0);
      setMulai(item.berlaku_mulai ?? '');
      setSampai(item.berlaku_sampai ?? '');
      setAlasan(item.alasan ?? '');
    }
  };

  const openEditModal = (item: IzinAbsenLuarItem, defaultJenis: 'SEMUA' | 'ISTIRAHAT' = 'SEMUA') => {
    setEditItem(item);
    applyDefaultsForScope(item, defaultJenis);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadData(searchInput);
  };

  const handleSaveRule = async () => {
    if (!editItem || submitting) return;
    setFormError(null);
    if (mulai && sampai && sampai < mulai) {
      setFormError('Tanggal berakhir tidak boleh sebelum tanggal mulai.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await setIzinAbsenLuarRule({
        pgw_id: editItem.pgw_id,
        nilai,
        mulai: mulai.trim() || null,
        sampai: sampai.trim() || null,
        alasan: alasan.trim() || null,
        jenis,
      });

      setEditItem(null);
      setToastMsg(res.pesan || res.message || 'Aturan izin absen luar berhasil disimpan.');
      await loadData(searchInput);
      void useAttendanceStore.getState().refreshRulesOnly();
    } catch (err) {
      if (err instanceof ApiTypedError) {
        setTypedAlert({ header: 'Tidak Dapat Menyimpan Aturan', message: err.message });
      } else {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan aturan izin absen luar.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBatal = async () => {
    if (!batalTarget || batalSubmitting) return;
    setBatalSubmitting(true);
    try {
      const res = await batalIzinAbsenLuarRule({ rule_id: batalTarget.ruleId });
      setBatalTarget(null);
      setToastMsg(res.pesan || res.message || 'Aturan izin absen luar berhasil dibatalkan.');
      await loadData(searchInput);
      void useAttendanceStore.getState().refreshRulesOnly();
    } catch (err) {
      setBatalTarget(null);
      if (err instanceof ApiTypedError) {
        setTypedAlert({ header: 'Gagal Membatalkan Aturan', message: err.message });
      } else {
        setToastMsg(err instanceof Error ? err.message : 'Gagal membatalkan aturan.');
      }
    } finally {
      setBatalSubmitting(false);
    }
  };

  const isSdm = Boolean(data?.is_sdm);

  const visibleItems = useMemo(() => {
    const items = data?.items ?? [];
    const kw = searchInput.trim().toLowerCase();
    if (!kw) return items;
    return items.filter((item) => {
      const haystack = `${item.nama} ${item.nup} ${item.jabatan} ${item.dept_name ?? ''} ${item.penempatan ?? ''}`.toLowerCase();
      return haystack.includes(kw);
    });
  }, [data, searchInput]);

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
            title="Izin Absen Luar"
            subtitle={isSdm ? 'Mode SDM & Atasan' : 'Atur Durasi & Rule Bawahan'}
            rightSlot={
              <button
                type="button"
                aria-label="Muat ulang daftar izin absen luar"
                onClick={() => void loadData(searchInput)}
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
            }
          />

          <div
            className="tp-sheet-canvas"
            style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            {/* Role Hierarchy Info Banner */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                background: isSdm ? '#F0FDF4' : '#EFF6FF',
                border: `1px solid ${isSdm ? '#BBF7D0' : '#BFDBFE'}`,
                color: isSdm ? '#166534' : '#1E40AF',
                fontSize: '12px',
                lineHeight: 1.45,
              }}
            >
              <IonIcon icon={informationCircleOutline} style={{ fontSize: '17px', flexShrink: 0, marginTop: '1px' }} />
              <span>
                {isSdm
                  ? 'Hak Akses SDM aktif: Anda dapat mengaktifkan izin dasar absen luar (employee.is_absenluar) sekaligus menetapkan aturan durasi dan kunci SDM.'
                  : 'Atasan dapat mengatur durasi & cakupan izin absen luar untuk bawahan yang izin dasar SDM-nya sudah aktif (is_absenluar = 1).'}
              </span>
            </div>

            {/* Server + Local Search Form */}
            <form
              onSubmit={handleSearchSubmit}
              className="tp-card-soft"
              style={{ padding: '10px 12px', display: 'flex', gap: '8px', alignItems: 'center' }}
            >
              <div className="tp-input-box" style={{ padding: '0 12px', flex: 1 }}>
                <IonIcon icon={searchOutline} style={{ fontSize: '17px', color: '#64748B', flexShrink: 0 }} />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari nama pegawai, NUP, atau jabatan..."
                  aria-label="Cari pegawai izin absen luar"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Bersihkan pencarian"
                    onClick={() => {
                      setSearchInput('');
                      void loadData('');
                    }}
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

              <button
                type="submit"
                style={{
                  padding: '0 14px',
                  height: '42px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#B90101',
                  color: '#FFFFFF',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                Cari
              </button>
            </form>

            {loading ? (
              <div style={{ padding: '28px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : visibleItems.length === 0 ? (
              <div
                className="tp-card-soft"
                style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={documentTextOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  Tidak ada pegawai yang dapat dikelola pada filter ini
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {visibleItems.map((item) => {
                  const canManage = Boolean(item.can_manage);
                  const canBatalSemua = Boolean(
                    canManage && item.rule_id && !(item.sdm_terkunci === 1 && !isSdm)
                  );
                  const canBatalIstirahat = Boolean(
                    canManage &&
                      item.rule_id_istirahat &&
                      item.rule_id_istirahat !== item.rule_id &&
                      !(item.sdm_terkunci_istirahat === 1 && !isSdm)
                  );

                  return (
                    <div
                      key={item.pgw_id}
                      className="tp-card-soft"
                      style={{
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      {/* Employee Header */}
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
                          {(item.dept_name || item.penempatan) && (
                            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                              {[item.dept_name, item.penempatan]
                                .filter((v) => v && v !== '-')
                                .join(' · ')}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '3px 9px',
                              borderRadius: '999px',
                              background: item.efektif === 1 ? '#DCFCE7' : '#FEE2E2',
                              color: item.efektif === 1 ? '#15803D' : '#B91C1C',
                            }}
                          >
                            {item.efektif === 1 ? 'Diizinkan' : 'Tidak Diizinkan'}
                          </span>

                          {item.sumber_wewenang && item.sumber_wewenang !== 'DEFINITIF' && (
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: '6px',
                                background: '#EEF2FF',
                                color: '#3730A3',
                              }}
                            >
                              {item.sumber_wewenang}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Master SDM & Rule Status Strip */}
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '6px',
                          alignItems: 'center',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            background: item.dasar === 1 ? '#F0FDF4' : '#FEF2F2',
                            border: `1px solid ${item.dasar === 1 ? '#BBF7D0' : '#FECACA'}`,
                            color: item.dasar === 1 ? '#15803D' : '#B91C1C',
                          }}
                        >
                          Dasar SDM (is_absenluar): {item.dasar === 1 ? 'Aktif (1)' : 'Nonaktif (0)'}
                        </span>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            background: '#F1F5F9',
                            color: '#334155',
                          }}
                        >
                          Sumber: {item.sumber || 'DASAR'}
                        </span>

                        {item.sdm_terkunci === 1 && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: '6px',
                              background: '#FEF3C7',
                              color: '#92400E',
                            }}
                          >
                            <IonIcon icon={lockClosedOutline} style={{ fontSize: '12px' }} />
                            <span>Terkunci SDM</span>
                          </span>
                        )}
                      </div>

                      {/* Rule SEMUA detail */}
                      <div
                        style={{
                          padding: '9px 11px',
                          borderRadius: '8px',
                          background: '#F8FAFD',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                          color: '#334155',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                          <strong>Aturan Utama (SEMUA)</strong>
                          <span style={{ fontWeight: 700, color: item.efektif === 1 ? '#15803D' : '#B91C1C' }}>
                            {item.efektif === 1 ? 'Diizinkan (1)' : 'Nonaktif (0)'}
                          </span>
                        </div>
                        <div>Masa Berlaku: {formatRulePeriod(item.berlaku_mulai, item.berlaku_sampai)}</div>
                        {item.alasan && <div>Alasan: {item.alasan}</div>}
                        {item.oleh_nama && (
                          <div style={{ color: '#64748B', fontSize: '11.5px' }}>
                            Diatur oleh: {item.oleh_nama}
                          </div>
                        )}
                      </div>

                      {/* Rule ISTIRAHAT detail (shown when distinct rule or configured) */}
                      {(item.rule_id_istirahat ||
                        item.efektif_istirahat !== item.efektif ||
                        item.sdm_terkunci_istirahat === 1) && (
                        <div
                          style={{
                            padding: '9px 11px',
                            borderRadius: '8px',
                            background: '#F8FAFD',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                            color: '#334155',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                            <strong>Aturan Jam Istirahat (ISTIRAHAT)</strong>
                            <span
                              style={{
                                fontWeight: 700,
                                color: (item.efektif_istirahat ?? item.efektif) === 1 ? '#15803D' : '#B91C1C',
                              }}
                            >
                              {(item.efektif_istirahat ?? item.efektif) === 1 ? 'Diizinkan (1)' : 'Nonaktif (0)'}
                            </span>
                          </div>
                          <div>
                            Masa Berlaku:{' '}
                            {formatRulePeriod(item.berlaku_mulai_istirahat, item.berlaku_sampai_istirahat)}
                          </div>
                          {item.alasan_istirahat && <div>Alasan: {item.alasan_istirahat}</div>}
                        </div>
                      )}

                      {/* Locked / Blocked Warning for Non-SDM */}
                      {!canManage ? (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '7px',
                            padding: '9px 11px',
                            borderRadius: '8px',
                            background: '#FFFBEB',
                            border: '1px solid #FDE68A',
                            color: '#92400E',
                            fontSize: '12px',
                            lineHeight: 1.4,
                          }}
                        >
                          <IonIcon icon={lockClosedOutline} style={{ fontSize: '15px', flexShrink: 0, marginTop: '2px' }} />
                          <span>
                            {item.alasan_tidak_bisa_ubah ||
                              'Pegawai ini belum memiliki izin dasar absen luar dari SDM (is_absenluar = 0). Silakan hubungi SDM terlebih dahulu.'}
                          </span>
                        </div>
                      ) : (
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '8px',
                            justifyContent: 'flex-end',
                            paddingTop: '4px',
                          }}
                        >
                          {canBatalSemua && item.rule_id && (
                            <button
                              type="button"
                              onClick={() =>
                                setBatalTarget({
                                  item,
                                  ruleId: item.rule_id!,
                                  scopeLabel: 'Aturan Utama (SEMUA)',
                                })
                              }
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '8px 12px',
                                borderRadius: '999px',
                                border: '1px solid #FECACA',
                                background: '#FEF2F2',
                                color: '#DC2626',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <IonIcon icon={trashOutline} style={{ fontSize: '14px' }} />
                              <span>Batalkan Rule</span>
                            </button>
                          )}

                          {canBatalIstirahat && item.rule_id_istirahat && (
                            <button
                              type="button"
                              onClick={() =>
                                setBatalTarget({
                                  item,
                                  ruleId: item.rule_id_istirahat!,
                                  scopeLabel: 'Aturan Istirahat',
                                })
                              }
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '8px 12px',
                                borderRadius: '999px',
                                border: '1px solid #FECACA',
                                background: '#FEF2F2',
                                color: '#DC2626',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <IonIcon icon={trashOutline} style={{ fontSize: '14px' }} />
                              <span>Batal Rule Istirahat</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditModal(item, 'SEMUA')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '8px 14px',
                              borderRadius: '999px',
                              border: 'none',
                              background: '#B90101',
                              color: '#FFFFFF',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <IonIcon icon={optionsOutline} style={{ fontSize: '15px' }} />
                            <span>Atur Izin Luar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Rule Editor Modal */}
        <IonModal
          isOpen={Boolean(editItem)}
          onDidDismiss={() => {
            if (!submitting) setEditItem(null);
          }}
          className="tp-sheet-modal"
        >
          <IonHeader>
            <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
              <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>
                Atur Izin Absen Luar
              </IonTitle>
              <IonButtons slot="end">
                <IonButton
                  onClick={() => {
                    if (!submitting) setEditItem(null);
                  }}
                  color="light"
                >
                  <IonIcon icon={closeOutline} />
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>

          <IonContent>
            {editItem && (
              <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="tp-card-soft" style={{ padding: '12px 14px', fontSize: '13px' }}>
                  <div style={{ fontWeight: 700, color: '#0F172A' }}>{editItem.nama}</div>
                  <div style={{ color: '#475569', marginTop: '2px' }}>
                    NUP {editItem.nup || '-'} · {editItem.jabatan || '-'}
                  </div>
                  <div style={{ color: '#64748B', fontSize: '11.5px', marginTop: '4px' }}>
                    Status Dasar SDM: <strong>{editItem.dasar === 1 ? 'Aktif (1)' : 'Nonaktif (0)'}</strong>
                  </div>
                </div>

                {/* Jenis / Scope */}
                <div className="tp-input-group">
                  <div className="tp-input-label">Cakupan Aturan</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {(
                      [
                        { value: 'SEMUA', label: 'Semua Presensi' },
                        { value: 'ISTIRAHAT', label: 'Khusus Istirahat' },
                      ] as const
                    ).map((opt) => {
                      const active = jenis === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => applyDefaultsForScope(editItem, opt.value)}
                          style={{
                            padding: '10px',
                            borderRadius: '10px',
                            border: `1.5px solid ${active ? '#B90101' : '#CBD5E1'}`,
                            background: active ? '#FEF2F2' : '#FFFFFF',
                            color: active ? '#B90101' : '#334155',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Nilai Izin */}
                <div className="tp-input-group">
                  <div className="tp-input-label">Status Izin Presensi Luar</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setNilai(1)}
                      style={{
                        padding: '10px',
                        borderRadius: '10px',
                        border: `1.5px solid ${nilai === 1 ? '#15803D' : '#CBD5E1'}`,
                        background: nilai === 1 ? '#F0FDF4' : '#FFFFFF',
                        color: nilai === 1 ? '#15803D' : '#334155',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Izinkan (1)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNilai(0)}
                      style={{
                        padding: '10px',
                        borderRadius: '10px',
                        border: `1.5px solid ${nilai === 0 ? '#DC2626' : '#CBD5E1'}`,
                        background: nilai === 0 ? '#FEF2F2' : '#FFFFFF',
                        color: nilai === 0 ? '#DC2626' : '#334155',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Nonaktifkan / Cabut (0)
                    </button>
                  </div>
                </div>

                {/* Dates */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="tp-input-group">
                    <label className="tp-input-label" htmlFor="izin-luar-mulai">
                      Berlaku Mulai (Opsional)
                    </label>
                    <div className="tp-input-box" style={{ padding: '0 10px' }}>
                      <input
                        id="izin-luar-mulai"
                        type="date"
                        value={mulai}
                        onChange={(e) => setMulai(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="tp-input-group">
                    <label className="tp-input-label" htmlFor="izin-luar-sampai">
                      Sampai Tanggal (Opsional)
                    </label>
                    <div className="tp-input-box" style={{ padding: '0 10px' }}>
                      <input
                        id="izin-luar-sampai"
                        type="date"
                        value={sampai}
                        onChange={(e) => setSampai(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Alasan */}
                <div className="tp-input-group">
                  <label className="tp-input-label" htmlFor="izin-luar-alasan">
                    Alasan / Keterangan (Opsional)
                  </label>
                  <div className="tp-input-box" style={{ padding: '10px 12px', minHeight: '76px' }}>
                    <textarea
                      id="izin-luar-alasan"
                      rows={3}
                      value={alasan}
                      onChange={(e) => setAlasan(e.target.value)}
                      placeholder="Mis. Surat Tugas Penanganan Gangguan Wilayah Barat..."
                      style={{
                        width: '100%',
                        border: 'none',
                        outline: 'none',
                        resize: 'vertical',
                        fontFamily: 'var(--ion-font-family)',
                        fontSize: '13.5px',
                        background: 'transparent',
                      }}
                    />
                  </div>
                </div>

                {formError && <div className="tp-error-box">{formError}</div>}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <button
                    type="button"
                    className="tp-pill-button tp-btn-outline"
                    disabled={submitting}
                    onClick={() => setEditItem(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className={`tp-pill-button ${submitting ? 'tp-btn-disabled' : 'tp-btn-primary'}`}
                    disabled={submitting}
                    onClick={() => void handleSaveRule()}
                  >
                    {submitting ? <IonSpinner name="crescent" /> : <span>Simpan Aturan</span>}
                  </button>
                </div>
              </div>
            )}
          </IonContent>
        </IonModal>

        {/* Batal Rule Confirmation */}
        <IonAlert
          isOpen={Boolean(batalTarget)}
          onDidDismiss={() => {
            if (!batalSubmitting) setBatalTarget(null);
          }}
          header="Batalkan Aturan Izin Luar?"
          message={
            batalTarget
              ? `Aturan ${batalTarget.scopeLabel} milik ${batalTarget.item.nama} akan dibatalkan dan kembali mengikuti izin dasar SDM.`
              : ''
          }
          buttons={[
            { text: 'Tutup', role: 'cancel' },
            {
              text: 'Ya, Batalkan',
              handler: () => {
                void handleConfirmBatal();
              },
            },
          ]}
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
