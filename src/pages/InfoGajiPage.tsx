import React, { useCallback, useEffect, useState } from 'react';
import {
  IonContent,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  RefresherCustomEvent,
} from '@ionic/react';
import { calendarOutline, walletOutline } from 'ionicons/icons';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { SubpageHeader } from '../components/SubpageHeader';
import { useServerClock } from '../hooks/useServerClock';
import { formatMonthYearLabel, formatPeriodYYYYMM } from '../lib/time';
import { fetchInformasiGaji } from '../services/menuService';
import { InformasiGajiResponse } from '../types/api';

export const InfoGajiPage: React.FC = () => {
  const { wib } = useServerClock();
  const [selectedYear, setSelectedYear] = useState(wib.year);
  const [selectedMonth, setSelectedMonth] = useState(wib.month);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [data, setData] = useState<InformasiGajiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async (yr: number, mo: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchInformasiGaji(formatPeriodYYYYMM(yr, mo));
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat slip gaji.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth, loadData]);

  const handleRefresh = async (e: RefresherCustomEvent) => {
    await loadData(selectedYear, selectedMonth);
    e.detail.complete();
  };

  return (
    <IonPage>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent pullingText="Tarik untuk memperbarui..." refreshingSpinner="crescent" />
        </IonRefresher>

        <div className="tp-page-backdrop">
          <SubpageHeader
            title="Informasi Gaji"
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

          <div className="tp-sheet-canvas" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {loading ? (
              <div style={{ padding: '32px', textAlign: 'center' }}>
                <IonSpinner name="crescent" style={{ color: '#B90101' }} />
              </div>
            ) : errorMsg ? (
              <div className="tp-error-box">{errorMsg}</div>
            ) : !data?.summary_items?.length ? (
              <div
                className="tp-card-soft"
                style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--tp-text-muted)' }}
              >
                <IonIcon icon={walletOutline} style={{ fontSize: '36px', marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--tp-text-primary)' }}>
                  Data slip gaji tidak tersedia untuk periode ini
                </div>
              </div>
            ) : (
              <>
                <div className="tp-card-soft" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px' }}>Ringkasan Gaji</div>
                  {data.summary_items.map((item) => (
                    <div
                      key={item.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        fontSize: item.is_highlight ? '13.5px' : '12.5px',
                        fontWeight: item.is_highlight ? 700 : 500,
                        borderBottom: '1px solid #F1F5F9',
                        paddingBottom: '6px',
                        color: item.key === 'total' ? '#B90101' : 'var(--tp-text-primary)',
                      }}
                    >
                      <span style={{ color: item.key === 'total' ? '#B90101' : 'var(--tp-text-muted)' }}>
                        {item.label}
                      </span>
                      <span style={{ textAlign: 'right' }}>{item.value}</span>
                    </div>
                  ))}
                </div>

                {data.allowance?.length > 0 && (
                  <div className="tp-card-soft" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px' }}>Tunjangan</div>
                    {data.allowance.map((row, idx) => (
                      <div
                        key={`${row.label}-${idx}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '12px',
                          fontSize: '12.5px',
                          fontWeight: row.font_weight === 'bold' ? 700 : 500,
                          borderBottom: '1px solid #F1F5F9',
                          paddingBottom: '6px',
                        }}
                      >
                        <span style={{ color: 'var(--tp-text-muted)' }}>{row.label}</span>
                        <span>{row.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {data.deduction?.length > 0 && (
                  <div className="tp-card-soft" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px' }}>Potongan</div>
                    {data.deduction.map((row, idx) => (
                      <div
                        key={`${row.label}-${idx}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '12px',
                          fontSize: '12.5px',
                          fontWeight: row.font_weight === 'bold' ? 700 : 500,
                          borderBottom: '1px solid #F1F5F9',
                          paddingBottom: '6px',
                        }}
                      >
                        <span style={{ color: 'var(--tp-text-muted)' }}>{row.label}</span>
                        <span>{row.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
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
      </IonContent>
    </IonPage>
  );
};
