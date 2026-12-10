import React from 'react';
import { IonIcon } from '@ionic/react';
import { arrowBackOutline } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';

interface SubpageHeaderProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}

export const SubpageHeader: React.FC<SubpageHeaderProps> = ({
  title,
  subtitle,
  rightSlot,
}) => {
  const history = useHistory();

  return (
    <div style={{ padding: '16px 16px 20px', color: '#FFFFFF' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
          <button
            type="button"
            onClick={() => history.goBack()}
            aria-label="Kembali"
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
              flexShrink: 0,
            }}
          >
            <IonIcon icon={arrowBackOutline} style={{ fontSize: '19px' }} />
          </button>

          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '17px', fontWeight: 700, lineHeight: 1.25 }}>{title}</div>
            {subtitle && (
              <div
                style={{
                  fontSize: '12px',
                  opacity: 0.88,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {rightSlot && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>{rightSlot}</div>}
      </div>
    </div>
  );
};
