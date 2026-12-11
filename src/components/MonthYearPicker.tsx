import React, { useEffect, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { chevronBackOutline, chevronForwardOutline, closeOutline } from 'ionicons/icons';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

interface MonthYearPickerProps {
  isOpen: boolean;
  year: number;
  month: number; // 0 (Semua Bulan) or 1..12
  allowAllYear?: boolean;
  onDismiss: () => void;
  onSelect: (year: number, month: number) => void;
}

export const MonthYearPicker: React.FC<MonthYearPickerProps> = ({
  isOpen,
  year,
  month,
  allowAllYear = false,
  onDismiss,
  onSelect,
}) => {
  const [draftYear, setDraftYear] = useState(year);

  useEffect(() => {
    if (isOpen) setDraftYear(year);
  }, [isOpen, year]);

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onDismiss} className="tp-sheet-modal">
      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15.5px', fontWeight: 600 }}>Pilih Periode Bulan</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onDismiss} color="light">
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <div style={{ padding: '18px 16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '16px',
              padding: '8px 12px',
              background: '#F1F5F9',
              borderRadius: '12px',
            }}
          >
            <button
              type="button"
              onClick={() => setDraftYear((y) => y - 1)}
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                width: '34px',
                height: '34px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <IonIcon icon={chevronBackOutline} />
            </button>

            <span style={{ fontSize: '16px', fontWeight: 700, color: '#B90101' }}>
              {draftYear}
            </span>

            <button
              type="button"
              onClick={() => setDraftYear((y) => y + 1)}
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                width: '34px',
                height: '34px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <IonIcon icon={chevronForwardOutline} />
            </button>
          </div>

          {allowAllYear && (
            <button
              type="button"
              onClick={() => {
                onSelect(draftYear, 0);
                onDismiss();
              }}
              style={{
                width: '100%',
                marginBottom: '12px',
                padding: '11px 12px',
                borderRadius: '12px',
                border:
                  draftYear === year && month === 0 ? '1.5px solid #B90101' : '1px solid #E2E8F0',
                background: draftYear === year && month === 0 ? '#B90101' : '#FFFFFF',
                color: draftYear === year && month === 0 ? '#FFFFFF' : '#1E293B',
                fontSize: '13.5px',
                fontWeight: draftYear === year && month === 0 ? 700 : 600,
                cursor: 'pointer',
              }}
            >
              Semua Bulan (Tahun Ini)
            </button>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '10px',
            }}
          >
            {MONTHS_SHORT.map((label, idx) => {
              const m = idx + 1;
              const isSelected = draftYear === year && m === month;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    onSelect(draftYear, m);
                    onDismiss();
                  }}
                  style={{
                    padding: '12px 8px',
                    borderRadius: '12px',
                    border: isSelected ? '1.5px solid #B90101' : '1px solid #E2E8F0',
                    background: isSelected ? '#B90101' : '#FFFFFF',
                    color: isSelected ? '#FFFFFF' : '#1E293B',
                    fontSize: '13.5px',
                    fontWeight: isSelected ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
};
