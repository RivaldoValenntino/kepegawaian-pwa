import React, { useEffect, useState } from 'react';
import { IonIcon } from '@ionic/react';
import { searchOutline } from 'ionicons/icons';
import { DEFAULT_ATTENDANCE_PHOTO, resolveValidPhotoUrl } from '../config/env';

interface AttendancePhotoProps {
  rawUrl?: string | null;
  alt: string;
  fallbackSrc?: string;
  imageStyle?: React.CSSProperties;
  fallbackStyle?: React.CSSProperties;
  onFallbackStateChange?: (isFallback: boolean, resolvedUrl: string) => void;
}

/**
 * Renders a remote attendance photo and automatically falls back to
 * `/assets/person-circle-outline.png` when empty, placeholder, or broken on load.
 */
export const AttendancePhoto: React.FC<AttendancePhotoProps> = ({
  rawUrl,
  alt,
  fallbackSrc = DEFAULT_ATTENDANCE_PHOTO,
  imageStyle,
  fallbackStyle,
  onFallbackStateChange,
}) => {
  const resolvedUrl = resolveValidPhotoUrl(rawUrl);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedUrl]);

  const isFallback = !resolvedUrl || hasError;

  useEffect(() => {
    onFallbackStateChange?.(isFallback, resolvedUrl);
  }, [isFallback, resolvedUrl, onFallbackStateChange]);

  const activeSrc = isFallback ? fallbackSrc : resolvedUrl;

  const appliedStyle: React.CSSProperties = isFallback
    ? {
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        padding: '18px',
        boxSizing: 'border-box',
        display: 'block',
        ...fallbackStyle,
      }
    : {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        display: 'block',
        ...imageStyle,
      };

  return (
    <img
      src={activeSrc}
      alt={alt}
      style={appliedStyle}
      onError={() => {
        if (!hasError) {
          setHasError(true);
        }
      }}
    />
  );
};

interface AttendancePhotoSlotProps {
  rawUrl?: string | null;
  alt: string;
  previewTitle?: string;
  onPreview?: (url: string, title: string) => void;
  hasAttendanceData?: boolean;
  emptyIllustration?: {
    src: string;
    alt: string;
    style?: React.CSSProperties;
  };
  slotClassName?: string;
  slotStyle?: React.CSSProperties;
  fallbackPadding?: string;
  showZoomBadge?: boolean;
}

/**
 * Unified attendance photo container supporting pre-attendance illustrations
 * (when `hasAttendanceData === false`), real photo zoom preview, and automatic
 * `/assets/person-circle-outline.png` fallback when missing or broken.
 */
export const AttendancePhotoSlot: React.FC<AttendancePhotoSlotProps> = ({
  rawUrl,
  alt,
  previewTitle,
  onPreview,
  hasAttendanceData = true,
  emptyIllustration,
  slotClassName,
  slotStyle,
  fallbackPadding = '20px',
  showZoomBadge = false,
}) => {
  const resolvedUrl = resolveValidPhotoUrl(rawUrl);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedUrl]);

  const showEmptyIllustration = !hasAttendanceData && !resolvedUrl && Boolean(emptyIllustration);
  const canPreview = Boolean(!showEmptyIllustration && resolvedUrl && !hasError && onPreview);

  return (
    <div
      className={slotClassName}
      onClick={() => {
        if (canPreview && onPreview) {
          onPreview(resolvedUrl, previewTitle || alt);
        }
      }}
      role={canPreview ? 'button' : undefined}
      style={{
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: showEmptyIllustration ? 'transparent' : '#F1F5F9',
        cursor: canPreview ? 'pointer' : 'default',
        ...slotStyle,
      }}
    >
      {showEmptyIllustration && emptyIllustration ? (
        <img
          src={emptyIllustration.src}
          alt={emptyIllustration.alt}
          style={{
            width: '88px',
            height: '88px',
            objectFit: 'contain',
            display: 'block',
            ...emptyIllustration.style,
          }}
        />
      ) : (
        <>
          <AttendancePhoto
            rawUrl={rawUrl}
            alt={alt}
            fallbackStyle={{ padding: fallbackPadding }}
            onFallbackStateChange={(isFallback) => {
              if (isFallback !== hasError && resolvedUrl) {
                setHasError(isFallback);
              }
            }}
          />
          {showZoomBadge && canPreview && (
            <span
              style={{
                position: 'absolute',
                right: '5px',
                bottom: '5px',
                width: '22px',
                height: '22px',
                borderRadius: '999px',
                background: 'rgba(15, 23, 42, 0.7)',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IonIcon icon={searchOutline} style={{ fontSize: '12px' }} />
            </span>
          )}
        </>
      )}
    </div>
  );
};
