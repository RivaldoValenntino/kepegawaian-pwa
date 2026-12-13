import React, { useMemo, useState } from 'react';
import { IonContent, IonIcon, IonModal } from '@ionic/react';
import { calendarOutline, closeOutline, timeOutline } from 'ionicons/icons';
import { RekapKehadiranData, RekapKehadiranItem } from '../types/api';

type RekapCategory = 'hadir' | 'izin' | 'tidak_hadir';

export interface DashboardRekapSectionProps {
  rekap: RekapKehadiranData | null;
  isLoading?: boolean;
  onNavigate?: (path: string) => void;
}

function formatRekapTime(value?: string | null): string {
  if (!value) return '-';
  const trimmed = value.trim();
  if (!trimmed || trimmed === '00:00:00' || trimmed === '00:00' || trimmed === '-') {
    return '-';
  }
  return trimmed;
}

function resolveBadgeStyle(
  statusText: string,
  color?: string,
  isRejected?: number
): {
  label: string;
  bg: string;
  color: string;
} {
  const upper = (statusText || '').trim().toUpperCase();
  const colorUpper = (color || '').trim().toUpperCase();
  if (Number(isRejected ?? 0) === 1 || upper.includes('DITOLAK') || upper.includes('TIDAK SAH')) {
    return { label: upper || 'DITOLAK (ABSEN TIDAK SAH)', bg: '#FEE2E2', color: '#B91C1C' };
  }
  if (colorUpper === 'F2994A' || upper.includes('MENUNGGU VERIFIKASI')) {
    return { label: upper || 'MENUNGGU VERIFIKASI', bg: '#FEF3C7', color: '#B45309' };
  }
  if (!upper) {
    return { label: '-', bg: '#F1F5F9', color: '#475569' };
  }
  if (upper.includes('TERLAMBAT') && (upper.includes('PULANG') || upper.includes('CPT'))) {
    return { label: upper, bg: '#FFEDD5', color: '#C2410C' };
  }
  if (upper.includes('TERLAMBAT')) {
    return { label: upper, bg: '#FEF3C7', color: '#B45309' };
  }
  if (upper.includes('PULANG CPT') || upper.includes('PULANG CEPAT')) {
    return { label: upper, bg: '#FEF3C7', color: '#B45309' };
  }
  if (upper.includes('TIDAK') || upper.includes('ALPA')) {
    return { label: upper, bg: '#FEE2E2', color: '#B91C1C' };
  }
  if (upper.includes('IZIN') || upper.includes('CUTI') || upper.includes('SAKIT')) {
    return { label: upper, bg: '#FEF3C7', color: '#B45309' };
  }
  return { label: upper, bg: '#DCFCE7', color: '#15803D' };
}

export const DashboardRekapSection: React.FC<DashboardRekapSectionProps> = ({
  rekap,
  isLoading = false,
  onNavigate,
}) => {
  const [activeCategory, setActiveCategory] = useState<RekapCategory | null>(null);

  const hadir = Number(rekap?.hadir ?? 0);
  const izin = Number(rekap?.izin ?? 0);
  const tidakHadir = Number(rekap?.tidak_hadir ?? 0);
  const total = hadir + izin + tidakHadir;
  const attendancePct = total > 0 ? Math.round((hadir / total) * 100) : 0;

  const activeConfig = useMemo(() => {
    if (!activeCategory || !rekap) return null;

    if (activeCategory === 'hadir') {
      return {
        title: 'Rincian Hadir',
        count: hadir,
        items: rekap.hadir_items ?? [],
        badgeBg: '#DCFCE7',
        badgeColor: '#15803D',
        ctaLabel: 'Lihat Info Presensi Lengkap',
        ctaPath: '/riwayat-absen',
        isIzinOrAlpha: false,
      };
    }

    if (activeCategory === 'izin') {
      return {
        title: 'Rincian Izin',
        count: izin,
        items: rekap.izin_items ?? [],
        badgeBg: '#FEF3C7',
        badgeColor: '#B45309',
        ctaLabel: 'Lihat Riwayat Izin Lengkap',
        ctaPath: '/pengajuan-izin',
        isIzinOrAlpha: true,
      };
    }

    return {
      title: 'Rincian Tidak Hadir',
      count: tidakHadir,
      items: rekap.tidak_hadir_items ?? [],
      badgeBg: '#FEE2E2',
      badgeColor: '#B91C1C',
      ctaLabel: 'Lihat Info Presensi Lengkap',
      ctaPath: '/riwayat-absen',
      isIzinOrAlpha: true,
    };
  }, [activeCategory, rekap, hadir, izin, tidakHadir]);

  const periodeLabel =
    rekap?.periode_label ||
    (rekap?.tgl_awal && rekap?.tgl_akhir ? `${rekap.tgl_awal} s/d ${rekap.tgl_akhir}` : '');

  return (
    <>
      <div
        className="tp-card"
        style={{
          margin: '0 16px 14px',
          padding: '16px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '14.5px', fontWeight: 700, color: '#0F172A' }}>
            Rekap Bulan Ini
          </span>

          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '999px',
              background: isLoading && !rekap ? '#F1F5F9' : total > 0 ? '#DCFCE7' : '#F1F5F9',
              color: isLoading && !rekap ? '#64748B' : total > 0 ? '#15803D' : '#64748B',
            }}
          >
            {isLoading && !rekap ? 'Memuat...' : `${attendancePct}% Kehadiran`}
          </span>
        </div>

        {/* Segmented Progress Bar */}
        <div
          style={{
            height: '8px',
            borderRadius: '999px',
            background: '#E2E8F0',
            overflow: 'hidden',
            display: 'flex',
            margin: '12px 0 14px',
          }}
        >
          {total > 0 && (
            <>
              {hadir > 0 && (
                <div
                  style={{
                    width: `${(hadir / total) * 100}%`,
                    background: '#16A34A',
                    height: '100%',
                  }}
                />
              )}
              {izin > 0 && (
                <div
                  style={{
                    width: `${(izin / total) * 100}%`,
                    background: '#F59E0B',
                    height: '100%',
                  }}
                />
              )}
              {tidakHadir > 0 && (
                <div
                  style={{
                    width: `${(tidakHadir / total) * 100}%`,
                    background: '#EF4444',
                    height: '100%',
                  }}
                />
              )}
            </>
          )}
        </div>

        {/* 3 Clickable Summary Columns */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            alignItems: 'center',
          }}
        >
          <button
            type="button"
            onClick={() => rekap && setActiveCategory('hadir')}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '4px 6px',
              textAlign: 'center',
              cursor: rekap ? 'pointer' : 'default',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                color: '#64748B',
                marginBottom: '4px',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#16A34A',
                  display: 'inline-block',
                }}
              />
              <span>Hadir</span>
            </div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }}>
              {hadir}
            </div>
          </button>

          <button
            type="button"
            onClick={() => rekap && setActiveCategory('izin')}
            style={{
              background: 'transparent',
              border: 'none',
              borderLeft: '1px solid #E2E8F0',
              borderRight: '1px solid #E2E8F0',
              padding: '4px 6px',
              textAlign: 'center',
              cursor: rekap ? 'pointer' : 'default',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                color: '#64748B',
                marginBottom: '4px',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#F59E0B',
                  display: 'inline-block',
                }}
              />
              <span>Izin</span>
            </div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }}>
              {izin}
            </div>
          </button>

          <button
            type="button"
            onClick={() => rekap && setActiveCategory('tidak_hadir')}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '4px 6px',
              textAlign: 'center',
              cursor: rekap ? 'pointer' : 'default',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                color: '#64748B',
                marginBottom: '4px',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#EF4444',
                  display: 'inline-block',
                }}
              />
              <span>Tidak Hadir</span>
            </div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }}>
              {tidakHadir}
            </div>
          </button>
        </div>
      </div>

      {/* Bottom Sheet Detail Modal */}
      <IonModal
        isOpen={Boolean(activeConfig)}
        onDidDismiss={() => setActiveCategory(null)}
        initialBreakpoint={0.75}
        breakpoints={[0, 0.75, 0.94]}
        style={{ '--border-radius': '24px 24px 0 0' } as React.CSSProperties}
      >
        <IonContent>
          {activeConfig && (
            <div style={{ padding: '18px 16px 28px', background: '#FFFFFF', minHeight: '100%' }}>
              {/* Sheet Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '12px',
                      background: activeConfig.badgeBg,
                      color: activeConfig.badgeColor,
                      fontWeight: 700,
                      fontSize: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {activeConfig.count}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A' }}>
                      {activeConfig.title}
                    </div>
                    {periodeLabel && (
                      <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                        Periode: {periodeLabel}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveCategory(null)}
                  aria-label="Tutup rincian"
                  style={{
                    background: '#F1F5F9',
                    border: 'none',
                    borderRadius: '999px',
                    width: '34px',
                    height: '34px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#475569',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <IonIcon icon={closeOutline} style={{ fontSize: '19px' }} />
                </button>
              </div>

              {/* Detail Items */}
              {activeConfig.items.length === 0 ? (
                <div
                  className="tp-card-soft"
                  style={{
                    padding: '28px 16px',
                    textAlign: 'center',
                    color: '#64748B',
                    fontSize: '13px',
                    marginBottom: '16px',
                  }}
                >
                  Belum ada catatan untuk kategori ini pada periode ini.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                  {activeConfig.items.map((item: RekapKehadiranItem, idx: number) => {
                    const badge = resolveBadgeStyle(item.status, item.color, item.is_rejected);
                    return (
                      <div
                        key={`${item.raw_date || item.date}-${idx}`}
                        style={{
                          borderRadius: '14px',
                          border: '1px solid #E2E8F0',
                          padding: '12px 14px',
                          background: '#FFFFFF',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            marginBottom: '6px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                            <IonIcon
                              icon={calendarOutline}
                              style={{ fontSize: '15px', color: badge.color, flexShrink: 0 }}
                            />
                            <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>
                              {item.date}
                            </span>
                          </div>

                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: '999px',
                              background: badge.bg,
                              color: badge.color,
                              flexShrink: 0,
                            }}
                          >
                            {badge.label}
                          </span>
                        </div>

                        {activeConfig.isIzinOrAlpha ? (
                          <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>
                            {item.description || item.status}
                          </div>
                        ) : (
                          <div style={{ fontSize: '12px', color: '#475569' }}>
                            Waktu Masuk: {formatRekapTime(item.inpresent)} • Waktu Pulang:{' '}
                            {formatRekapTime(item.outpresent)}
                          </div>
                        )}
                        {item.catatan_verifikasi && (
                          <div
                            style={{
                              marginTop: '6px',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              background: '#FEF2F2',
                              color: '#991B1B',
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

              {/* Bottom Full Report Button */}
              {onNavigate && (
                <button
                  type="button"
                  className="tp-pill-button tp-btn-outline"
                  onClick={() => {
                    const target = activeConfig.ctaPath;
                    setActiveCategory(null);
                    onNavigate(target);
                  }}
                >
                  <IonIcon icon={timeOutline} style={{ fontSize: '17px' }} />
                  <span>{activeConfig.ctaLabel}</span>
                </button>
              )}
            </div>
          )}
        </IonContent>
      </IonModal>
    </>
  );
};
