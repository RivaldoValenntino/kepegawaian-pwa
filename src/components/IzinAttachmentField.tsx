import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import {
  cameraOutline,
  cameraReverseOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  closeOutline,
  cloudUploadOutline,
  documentTextOutline,
  eyeOutline,
  openOutline,
  refreshOutline,
  trashOutline,
} from 'ionicons/icons';
import { resolveAssetUrl } from '../config/env';
import { uploadIzinAttachment } from '../services/menuService';
import { ImagePreviewModal } from './ImagePreviewModal';

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);
const ALLOWED_EXT_REGEX = /\.(pdf|jpe?g|png|webp|heic|heif)$/i;

interface IzinAttachmentFieldProps {
  disabled?: boolean;
  resetToken?: number;
  filename: string | null;
  allowCamera?: boolean;
  allowGallery?: boolean;
  allowFile?: boolean;
  required?: boolean;
  onFilenameChange: (filename: string | null) => void;
  onUploadingChange?: (uploading: boolean) => void;
  onError?: (message: string) => void;
}

const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const isImageAttachment = (file: File | null, uploadedMime: string | null): boolean => {
  if (uploadedMime && uploadedMime.startsWith('image/')) return true;
  if (file?.type?.startsWith('image/')) return true;
  if (file?.name && /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) return true;
  return false;
};

export const IzinAttachmentField: React.FC<IzinAttachmentFieldProps> = ({
  disabled = false,
  resetToken = 0,
  filename,
  allowCamera = true,
  allowGallery = true,
  allowFile = true,
  required = false,
  onFilenameChange,
  onUploadingChange,
  onError,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const deviceCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imagePreviewOpen, setImagePreviewOpen] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const clearAttachment = useCallback(() => {
    setLocalPreviewUrl((prev) => {
      if (prev && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(prev);
      }
      return null;
    });
    setSelectedFile(null);
    setUploadedUrl(null);
    setUploadedMime(null);
    setUploadError(null);
    setUploading(false);
    onUploadingChange?.(false);
    onFilenameChange(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (deviceCameraInputRef.current) deviceCameraInputRef.current.value = '';
  }, [onFilenameChange, onUploadingChange]);

  useEffect(() => {
    if (resetToken > 0) {
      clearAttachment();
    }
  }, [resetToken, clearAttachment]);

  useEffect(() => {
    return () => {
      stopCameraStream();
      setLocalPreviewUrl((prev) => {
        if (prev && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(prev);
        }
        return null;
      });
    };
  }, [stopCameraStream]);

  useEffect(() => {
    if (!cameraOpen) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    setCameraError(null);
    setCameraReady(false);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Kamera browser tidak tersedia. Gunakan Kamera Perangkat di bawah.');
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: cameraFacing } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            setCameraReady(true);
          };
          videoRef.current.play().catch(() => undefined);
          setCameraReady(true);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak browser. Gunakan Kamera Perangkat atau Pilih File.'
            : 'Gagal membuka kamera langsung. Gunakan Kamera Perangkat atau Pilih File.';
        setCameraError(msg);
      });

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraOpen, cameraFacing, stopCameraStream]);

  const performUpload = useCallback(
    async (file: File) => {
      setUploading(true);
      setUploadError(null);
      onUploadingChange?.(true);
      onFilenameChange(null);

      try {
        const res = await uploadIzinAttachment(file);
        setUploadedMime(res.mime || file.type || null);
        setUploadedUrl(res.url ? resolveAssetUrl(res.url) : null);
        onFilenameChange(res.filename);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengunggah lampiran.';
        setUploadError(msg);
        onError?.(msg);
      } finally {
        setUploading(false);
        onUploadingChange?.(false);
      }
    },
    [onError, onFilenameChange, onUploadingChange]
  );

  const acceptAndUploadFile = useCallback(
    (file: File | null | undefined, source: 'camera' | 'picker' = 'picker') => {
      if (!file) return;
      const validType =
        (file.type && ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) ||
        ALLOWED_EXT_REGEX.test(file.name);
      if (!validType) {
        const msg = 'Format lampiran harus PDF, JPG, PNG, WEBP, atau HEIC.';
        setUploadError(msg);
        onError?.(msg);
        return;
      }
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      if (source === 'picker' && isPdf && !allowFile) {
        const msg = 'Jenis lampiran ini hanya menerima file gambar dari galeri atau kamera.';
        setUploadError(msg);
        onError?.(msg);
        return;
      }
      if (source === 'picker' && !isPdf && !allowGallery) {
        const msg = 'Jenis lampiran ini hanya menerima dokumen PDF.';
        setUploadError(msg);
        onError?.(msg);
        return;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        const msg = 'Ukuran lampiran maksimal 10 MB.';
        setUploadError(msg);
        onError?.(msg);
        return;
      }

      setLocalPreviewUrl((prev) => {
        if (prev && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(prev);
        }
        return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
      });
      setSelectedFile(file);
      setUploadedUrl(null);
      setUploadedMime(file.type || null);
      void performUpload(file);
    },
    [allowFile, allowGallery, onError, performUpload]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    acceptAndUploadFile(file, 'picker');
  };

  const handleOpenCamera = () => {
    if (disabled || uploading) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      deviceCameraInputRef.current?.click();
      return;
    }
    setCameraOpen(true);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !streamRef.current) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 960;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], `lampiran-izin-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        setCameraOpen(false);
        acceptAndUploadFile(capturedFile, 'camera');
      },
      'image/jpeg',
      0.88
    );
  };

  const previewIsImage = isImageAttachment(selectedFile, uploadedMime);
  const activePreviewUrl = uploadedUrl || localPreviewUrl;
  const canPickFromDevice = allowGallery || allowFile;
  const fileInputAccept =
    allowGallery && allowFile
      ? '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/*'
      : allowGallery
        ? 'image/*'
        : '.pdf,application/pdf';

  return (
    <div className="tp-input-group">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <label className="tp-input-label" style={{ marginBottom: 0 }}>
          Lampiran Dokumen{' '}
          <span style={{ fontWeight: required ? 700 : 500, color: required ? '#B90101' : '#64748B' }}>
            {required ? '(Wajib)' : '(Opsional)'}
          </span>
        </label>
        <span style={{ fontSize: '11px', color: '#64748B' }}>
          {allowFile && allowGallery
            ? 'PDF / Foto maks. 10 MB'
            : allowFile
              ? 'PDF maks. 10 MB'
              : 'Foto maks. 10 MB'}
        </span>
      </div>

      {/* Hidden inputs for file picker and fallback native device camera */}
      <input
        ref={fileInputRef}
        type="file"
        accept={fileInputAccept}
        onChange={handleFileInputChange}
        style={{ display: 'none' }}
        aria-label="Input file lampiran izin"
      />
      <input
        ref={deviceCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => acceptAndUploadFile(e.target.files?.[0], 'camera')}
        style={{ display: 'none' }}
        aria-label="Input kamera perangkat"
      />

      {(allowCamera || canPickFromDevice) && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: allowCamera && canPickFromDevice ? '1fr 1fr' : '1fr',
            gap: '10px',
            marginTop: '6px',
          }}
        >
          {allowCamera && (
            <button
              type="button"
              onClick={handleOpenCamera}
              disabled={disabled || uploading}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1.5px solid #B90101',
                background: '#FEF2F2',
                color: '#B90101',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: disabled || uploading ? 'not-allowed' : 'pointer',
                opacity: disabled || uploading ? 0.65 : 1,
              }}
            >
              <IonIcon icon={cameraOutline} style={{ fontSize: '17px' }} />
              <span>Ambil Foto</span>
            </button>
          )}

          {canPickFromDevice && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || uploading}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1px solid #CBD5E1',
                background: '#FFFFFF',
                color: '#0F172A',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: disabled || uploading ? 'not-allowed' : 'pointer',
                opacity: disabled || uploading ? 0.65 : 1,
              }}
            >
              <IonIcon icon={cloudUploadOutline} style={{ fontSize: '17px', color: '#B90101' }} />
              <span>Pilih File</span>
            </button>
          )}
        </div>
      )}

      {selectedFile && (
        <div
          data-testid="izin-attachment-preview"
          style={{
            marginTop: '10px',
            padding: '12px',
            borderRadius: '12px',
            border: uploadError ? '1px solid #FECACA' : '1px solid #E2E8F0',
            background: uploadError ? '#FEF2F2' : '#F8FAFC',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {previewIsImage && activePreviewUrl ? (
              <button
                type="button"
                onClick={() => setImagePreviewOpen(true)}
                aria-label="Lihat pratinjau gambar lampiran"
                style={{
                  position: 'relative',
                  width: '64px',
                  height: '64px',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  border: '1px solid #CBD5E1',
                  padding: 0,
                  background: '#FFFFFF',
                  flexShrink: 0,
                  cursor: 'pointer',
                }}
              >
                <img
                  src={activePreviewUrl}
                  alt={selectedFile.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                <span
                  style={{
                    position: 'absolute',
                    right: '4px',
                    bottom: '4px',
                    background: 'rgba(15, 23, 42, 0.72)',
                    color: '#FFFFFF',
                    borderRadius: '6px',
                    padding: '2px 4px',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  <IonIcon icon={eyeOutline} style={{ fontSize: '12px' }} />
                </span>
              </button>
            ) : (
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '10px',
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#B90101',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IonIcon icon={documentTextOutline} style={{ fontSize: '24px' }} />
                <span style={{ fontSize: '9.5px', fontWeight: 700, marginTop: '2px' }}>PDF</span>
              </div>
            )}

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#0F172A',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {selectedFile.name}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                {formatBytes(selectedFile.size)}
              </div>

              <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {uploading ? (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      color: '#B90101',
                    }}
                  >
                    <IonSpinner name="crescent" style={{ width: '14px', height: '14px', color: '#B90101' }} />
                    Mengunggah lampiran...
                  </span>
                ) : uploadError ? (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      color: '#B90101',
                    }}
                  >
                    <IonIcon icon={closeCircleOutline} style={{ fontSize: '14px' }} />
                    {uploadError}
                  </span>
                ) : filename ? (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: '#15803D',
                    }}
                  >
                    <IonIcon icon={checkmarkCircleOutline} style={{ fontSize: '14px' }} />
                    Siap dikirim
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '8px',
              marginTop: '10px',
              paddingTop: '8px',
              borderTop: '1px solid #E2E8F0',
              flexWrap: 'wrap',
            }}
          >
            {previewIsImage && activePreviewUrl && (
              <button
                type="button"
                onClick={() => setImagePreviewOpen(true)}
                style={{
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                }}
              >
                <IonIcon icon={eyeOutline} style={{ fontSize: '14px' }} />
                Pratinjau
              </button>
            )}

            {!previewIsImage && activePreviewUrl && (
              <a
                href={activePreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  textDecoration: 'none',
                }}
              >
                <IonIcon icon={openOutline} style={{ fontSize: '14px' }} />
                Buka PDF
              </a>
            )}

            {uploadError && !uploading && (
              <button
                type="button"
                onClick={() => void performUpload(selectedFile)}
                style={{
                  border: '1px solid #B90101',
                  background: '#B90101',
                  color: '#FFFFFF',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                }}
              >
                <IonIcon icon={refreshOutline} style={{ fontSize: '14px' }} />
                Coba Lagi
              </button>
            )}

            <button
              type="button"
              onClick={clearAttachment}
              disabled={disabled || uploading}
              style={{
                border: '1px solid #FECACA',
                background: '#FFFFFF',
                color: '#B90101',
                borderRadius: '8px',
                padding: '5px 10px',
                fontSize: '11.5px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: disabled || uploading ? 'not-allowed' : 'pointer',
              }}
            >
              <IonIcon icon={trashOutline} style={{ fontSize: '14px' }} />
              Hapus
            </button>
          </div>
        </div>
      )}

      {!selectedFile && uploadError && (
        <div
          style={{
            marginTop: '8px',
            padding: '8px 10px',
            borderRadius: '10px',
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#B90101',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {uploadError}
        </div>
      )}

      {/* Camera Modal */}
      <IonModal isOpen={cameraOpen} onDidDismiss={() => setCameraOpen(false)}>
        <IonHeader>
          <IonToolbar style={{ '--background': '#0F172A', '--color': '#FFFFFF' } as React.CSSProperties}>
            <IonTitle style={{ fontSize: '15px', fontWeight: 700 }}>Ambil Foto Lampiran</IonTitle>
            <IonButtons slot="end">
              <IonButton
                color="light"
                onClick={() => setCameraFacing((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                aria-label="Ganti kamera depan atau belakang"
              >
                <IonIcon icon={cameraReverseOutline} />
              </IonButton>
              <IonButton color="light" onClick={() => setCameraOpen(false)} aria-label="Tutup kamera">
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
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              gap: '16px',
            }}
          >
            {cameraError ? (
              <div
                style={{
                  width: '100%',
                  maxWidth: '380px',
                  background: '#1E293B',
                  borderRadius: '14px',
                  padding: '20px',
                  textAlign: 'center',
                  color: '#FFFFFF',
                }}
              >
                <p style={{ margin: '0 0 14px', fontSize: '13.5px', lineHeight: 1.5 }}>{cameraError}</p>
                <IonButton
                  expand="block"
                  style={{ '--background': '#B90101' } as React.CSSProperties}
                  onClick={() => {
                    setCameraOpen(false);
                    deviceCameraInputRef.current?.click();
                  }}
                >
                  <IonIcon slot="start" icon={cameraOutline} />
                  Buka Kamera Perangkat
                </IonButton>
              </div>
            ) : (
              <>
                <div
                  style={{
                    width: '100%',
                    maxWidth: '460px',
                    borderRadius: '16px',
                    overflow: 'hidden',
                    background: '#020617',
                    border: '2px solid rgba(255,255,255,0.16)',
                  }}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ width: '100%', maxHeight: '65vh', objectFit: 'cover', display: 'block' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '12px', width: '100%', maxWidth: '460px' }}>
                  <IonButton
                    expand="block"
                    fill="outline"
                    color="light"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setCameraOpen(false);
                      deviceCameraInputRef.current?.click();
                    }}
                  >
                    Kamera HP
                  </IonButton>
                  <IonButton
                    expand="block"
                    disabled={!cameraReady}
                    onClick={handleCapturePhoto}
                    style={{ flex: 2, '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}
                  >
                    <IonIcon slot="start" icon={cameraOutline} />
                    Ambil Foto
                  </IonButton>
                </div>
              </>
            )}
          </div>
        </IonContent>
      </IonModal>

      <ImagePreviewModal
        isOpen={imagePreviewOpen}
        imageUrl={activePreviewUrl}
        title={selectedFile?.name || 'Pratinjau Lampiran'}
        onDismiss={() => setImagePreviewOpen(false)}
      />
    </div>
  );
};
