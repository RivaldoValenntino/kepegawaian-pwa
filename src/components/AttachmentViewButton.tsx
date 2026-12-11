import React from 'react';
import { IonIcon } from '@ionic/react';
import { attachOutline, eyeOutline } from 'ionicons/icons';
import { resolveAssetUrl } from '../config/env';

interface AttachmentViewButtonProps {
  rawUrl?: string | null;
  previewTitle: string;
  label?: string;
  onPreviewImage: (resolvedUrl: string, title: string) => void;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|heic|heif)(\?|#|$)/i;

/**
 * Renders a button that opens `ImagePreviewModal` for images or a new tab for PDF/documents.
 */
export const AttachmentViewButton: React.FC<AttachmentViewButtonProps> = ({
  rawUrl,
  previewTitle,
  label = 'Lihat Lampiran',
  onPreviewImage,
}) => {
  if (!rawUrl || !rawUrl.trim()) return null;
  const resolvedUrl = resolveAssetUrl(rawUrl);
  if (!resolvedUrl) return null;

  const isImg = IMAGE_EXT_REGEX.test(resolvedUrl);

  if (isImg) {
    return (
      <button
        type="button"
        onClick={() => onPreviewImage(resolvedUrl, previewTitle)}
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
        <span>{label}</span>
      </button>
    );
  }

  return (
    <a
      href={resolvedUrl}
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
      <span>{label}</span>
    </a>
  );
};
