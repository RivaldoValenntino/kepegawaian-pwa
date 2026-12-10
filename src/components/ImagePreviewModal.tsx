import React from 'react';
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
import { closeOutline } from 'ionicons/icons';
import { AttendancePhoto } from './AttendancePhoto';

interface ImagePreviewModalProps {
  isOpen: boolean;
  imageUrl: string | null;
  title?: string;
  onDismiss: () => void;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
  isOpen,
  imageUrl,
  title = 'Pratinjau Foto',
  onDismiss,
}) => {
  return (
    <IonModal isOpen={isOpen} onDidDismiss={onDismiss}>
      <IonHeader>
        <IonToolbar style={{ '--background': '#0F172A', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonTitle style={{ fontSize: '15px', fontWeight: 600 }}>{title}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={onDismiss} color="light">
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent style={{ '--background': '#0F172A' } as React.CSSProperties}>
        <div
          style={{
            minHeight: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          {imageUrl && (
            <AttendancePhoto
              rawUrl={imageUrl}
              alt={title}
              imageStyle={{
                width: 'auto',
                height: 'auto',
                maxWidth: '100%',
                maxHeight: '80vh',
                borderRadius: '14px',
                objectFit: 'contain',
                boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
              }}
              fallbackStyle={{
                width: '180px',
                height: '180px',
                padding: '16px',
                objectFit: 'contain',
              }}
            />
          )}
        </div>
      </IonContent>
    </IonModal>
  );
};
