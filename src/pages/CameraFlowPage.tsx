import React, { useEffect, useRef, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
} from '@ionic/react';
import {
  alertCircleOutline,
  arrowBackOutline,
  cameraOutline,
  cameraReverseOutline,
  checkmarkCircle,
  cloudUploadOutline,
  refreshOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { AnomaliSheet } from '../components/AnomaliSheet';
import {
  CameraFlowParams,
  clearCameraFlowParams,
  loadCameraFlowParams,
} from '../domain/attendanceLauncher';
import {
  CameraFacingMode,
  CameraFlowStep,
  canSwitchCameraForStep,
  canUploadFileForStep,
  getCameraStepsForParams,
  getDefaultFacingForStep,
  getNextStepAfterFace,
  getNextStepAfterKondisi,
  getPreviousStep,
} from '../domain/cameraFlowSteps';
import { getWibComponents } from '../lib/time';
import {
  buildAbsenUploadPayload,
  submitAbsenUpload,
} from '../services/attendanceService';
import { enqueuePhotoUpload } from '../services/photoUploadQueue';
import { useAttendanceStore } from '../stores/attendanceStore';
import { useAuthStore } from '../stores/authStore';

export const CameraFlowPage: React.FC = () => {
  const history = useHistory();
  const user = useAuthStore((s) => s.user);
  const {
    geoFix,
    clockOffsetMs,
    refreshLocation,
    refreshAll,
    setLastUploadResult,
  } = useAttendanceStore();

  const [params] = useState<CameraFlowParams | null>(() => loadCameraFlowParams());
  const [step, setStep] = useState<CameraFlowStep>('face');
  const [facingMode, setFacingMode] = useState<CameraFacingMode>('user');
  const [cameraRetryTick, setCameraRetryTick] = useState(0);

  const [faceDataUrl, setFaceDataUrl] = useState<string | null>(null);
  const [kondisiDataUrl, setKondisiDataUrl] = useState<string | null>(null);
  const [letterDataUrl, setLetterDataUrl] = useState<string | null>(null);
  const [letterFileMeta, setLetterFileMeta] = useState<{ name: string; type: string } | null>(null);
  const [anomalyReason, setAnomalyReason] = useState<string | undefined>(undefined);

  const [anomaliOpen, setAnomaliOpen] = useState(false);
  const [anomaliRequireDropdown, setAnomaliRequireDropdown] = useState(false);

  const [streamError, setStreamError] = useState<string | null>(null);
  const [submitErrorMsg, setSubmitErrorMsg] = useState<string | null>(null);
  const [processingFile, setProcessingFile] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const faceRef = useRef<string | null>(null);
  const kondisiRef = useRef<string | null>(null);
  const letterRef = useRef<string | null>(null);
  const letterMetaRef = useRef<{ name: string; type: string } | null>(null);
  const captureFnRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!params) {
      history.replace('/tabs/beranda');
    }
  }, [params, history]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject = null;
    }
  };

  const currentPreviewUrl =
    step === 'face' && anomaliOpen && faceDataUrl ? faceDataUrl : null;

  const isCameraActiveStep = step !== 'submitting' && !anomaliOpen && !currentPreviewUrl;
  const activeFacing: CameraFacingMode = step === 'face' ? 'user' : facingMode;

  useEffect(() => {
    if (!isCameraActiveStep) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    setStreamError(null);

    const startCamera = async () => {
      stopCameraStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStreamError(
          activeFacing === 'user' && step === 'face'
            ? 'Browser tidak mendukung akses kamera depan langsung. Gunakan browser modern dan izinkan kamera.'
            : 'Browser tidak mendukung akses kamera langsung. Gunakan tombol Unggah Foto.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: activeFacing },
            width: { ideal: 960 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        if (!cancelled) {
          setStreamError(
            step === 'face'
              ? 'Kamera depan tidak dapat diakses. Mohon izinkan akses kamera lalu klik Coba Lagi.'
              : 'Kamera tidak dapat diakses secara langsung. Gunakan tombol Unggah / Pilih Foto.'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
    // Sengaja tidak menyertakan `step` agar stream kamera tidak putus-sambung saat transisi kondisi -> surat (sama-sama environment)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCameraActiveStep, activeFacing, cameraRetryTick]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      captureFnRef.current();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const moveToStep = (nextStep: CameraFlowStep) => {
    setCountdown(null);
    setSubmitErrorMsg(null);
    if (nextStep === 'face') {
      faceRef.current = null;
      setFaceDataUrl(null);
    } else if (nextStep === 'kondisi') {
      kondisiRef.current = null;
      setKondisiDataUrl(null);
    } else if (nextStep === 'surat') {
      letterRef.current = null;
      letterMetaRef.current = null;
      setLetterDataUrl(null);
      setLetterFileMeta(null);
    }
    setFacingMode(getDefaultFacingForStep(nextStep));
    setStep(nextStep);
  };

  const handleToggleFacing = () => {
    if (!canSwitchCameraForStep(step)) return;
    setCountdown(null);
    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'));
  };

  const handleHeaderBack = () => {
    if (submitting) return;
    const prev = getPreviousStep(step);
    if (prev === 'exit') {
      stopCameraStream();
      clearCameraFlowParams();
      history.goBack();
      return;
    }
    moveToStep(prev);
  };

  const stampAndEncodeCanvas = (
    sourceCanvas: HTMLCanvasElement,
    options?: { skipWatermark?: boolean }
  ): string => {
    if (!options?.skipWatermark) {
      const ctx = sourceCanvas.getContext('2d');
      if (ctx) {
        const nowWib = getWibComponents(new Date(Date.now() + clockOffsetMs));
        const barHeight = Math.max(54, Math.round(sourceCanvas.height * 0.095));
        ctx.fillStyle = 'rgba(185, 1, 1, 0.82)';
        ctx.fillRect(0, sourceCanvas.height - barHeight, sourceCanvas.width, barHeight);

        ctx.fillStyle = '#FFFFFF';
        const fontSize = Math.max(14, Math.round(sourceCanvas.width * 0.028));
        ctx.font = `600 ${fontSize}px Poppins, sans-serif`;
        const nameLine = `${user?.name || ''} · ${nowWib.capturedAtWib} WIB`;
        const locLine = params?.officeName
          ? `${params.officeName} (${geoFix?.latitude.toFixed(5) ?? '-'}, ${geoFix?.longitude.toFixed(5) ?? '-'})`
          : `${geoFix?.latitude.toFixed(5) ?? '-'}, ${geoFix?.longitude.toFixed(5) ?? '-'}`;
        ctx.fillText(nameLine, 16, sourceCanvas.height - barHeight + fontSize + 6);
        ctx.font = `400 ${Math.max(12, Math.round(fontSize * 0.85))}px Poppins, sans-serif`;
        ctx.fillText(locLine, 16, sourceCanvas.height - 12);
      }
    }
    return sourceCanvas.toDataURL('image/jpeg', 0.88);
  };

  const executeFinalSubmit = async (overrides?: {
    anomaly?: string;
    face?: string | null;
    kondisi?: string | null;
    letter?: string | null;
    letterMeta?: { name: string; type: string } | null;
  }) => {
    if (submitting) return;
    const resolvedFace = overrides?.face ?? faceRef.current ?? faceDataUrl;
    if (!params) return;
    if (!resolvedFace) {
      const msg = 'Foto wajah belum diambil. Silakan ambil foto wajah terlebih dahulu.';
      setToastMsg(msg);
      setSubmitErrorMsg(msg);
      moveToStep('face');
      return;
    }

    const returnStep: CameraFlowStep = params.location === 0 ? 'surat' : 'face';

    setSubmitErrorMsg(null);
    setStep('submitting');
    setSubmitting(true);

    try {
      const fix = geoFix ?? (await refreshLocation());
      if (!fix) {
        throw new Error('Koordinat GPS tidak tersedia. Mohon aktifkan GPS lalu coba lagi.');
      }

      const wib = getWibComponents(new Date(Date.now() + clockOffsetMs));
      const finalAnomaly = overrides?.anomaly ?? anomalyReason;

      const resolvedLetterMeta = overrides?.letterMeta ?? letterMetaRef.current ?? letterFileMeta;
      const resolvedKondisi =
        overrides?.kondisi !== undefined ? overrides.kondisi : kondisiRef.current ?? kondisiDataUrl;
      const resolvedLetter =
        overrides?.letter !== undefined ? overrides.letter : letterRef.current ?? letterDataUrl;

      if (params.location === 0 && (!resolvedFace || !resolvedKondisi || !resolvedLetter)) {
        throw new Error(
          'Presensi di luar kantor wajib melampirkan 3 foto lengkap: Foto Wajah, Foto Lokasi, dan Foto Surat Tugas/Izin.'
        );
      }

      const payload = buildAbsenUploadPayload({
        geoFix: fix,
        isWithinRadius: params.location === 1,
        type: params.type,
        method: params.method,
        anomaly: finalAnomaly,
        timeClient: wib.hhmmss,
      });

      const result = await submitAbsenUpload(payload);

      try {
        await enqueuePhotoUpload({
          id: `${params.method}_${params.type}_${Date.now()}`,
          method: params.method,
          type: params.type,
          location: params.location,
          latitude: fix.latitude,
          longitude: fix.longitude,
          preciseLocation: payload.precise_location,
          accuracy: payload.accuracy,
          capturedAtWib: wib.capturedAtWib,
          faceDataUrl: resolvedFace,
          locationDataUrl: resolvedKondisi,
          letterDataUrl: resolvedLetter,
          letterFileName: resolvedLetterMeta?.name ?? null,
          letterMimeType: resolvedLetterMeta?.type ?? null,
        });
      } catch {
        // Abaikan error antrean/storage gambar agar proses kirim presensi tetap selesai aman
      }

      setLastUploadResult({
        ...result,
        name: result.name !== '-' ? result.name : user?.name || '-',
        nup: result.nup !== '-' ? result.nup : user?.nup || '-',
        office: result.office !== '-' ? result.office : params.officeName || user?.office || '-',
        department: result.department !== '-' ? result.department : user?.department || '-',
        position: result.position !== '-' ? result.position : user?.position || '-',
      });
      clearCameraFlowParams();
      stopCameraStream();
      void refreshAll();
      history.replace('/attendance-success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim presensi.';
      setSubmitting(false);
      setStep(returnStep);
      setSubmitErrorMsg(msg);
      setToastMsg(msg);
    }
  };

  const handleFaceCaptured = (capturedFaceUrl: string) => {
    if (!params || !capturedFaceUrl) return;
    faceRef.current = capturedFaceUrl;
    setFaceDataUrl(capturedFaceUrl);
    const outcome = getNextStepAfterFace(params);

    if (outcome === 'anomali-submit') {
      setAnomaliRequireDropdown(false);
      setAnomaliOpen(true);
      return;
    }
    if (outcome === 'submit') {
      void executeFinalSubmit({ face: capturedFaceUrl });
      return;
    }
    if (outcome === 'anomali-kondisi') {
      setAnomaliRequireDropdown(true);
      setAnomaliOpen(true);
      return;
    }
    moveToStep('kondisi');
  };

  const handleKondisiCaptured = (capturedKondisiUrl: string) => {
    if (!params || !capturedKondisiUrl) return;
    kondisiRef.current = capturedKondisiUrl;
    setKondisiDataUrl(capturedKondisiUrl);
    const next = getNextStepAfterKondisi(params);
    if (next === 'surat') {
      moveToStep('surat');
      return;
    }
    void executeFinalSubmit({ kondisi: capturedKondisiUrl });
  };

  const saveAndAdvanceStep = (dataUrl: string, fileMeta?: { name: string; type: string }) => {
    setCountdown(null);
    setSubmitErrorMsg(null);
    if (step === 'face') {
      handleFaceCaptured(dataUrl);
      return;
    }
    if (step === 'kondisi') {
      handleKondisiCaptured(dataUrl);
      return;
    }
    if (step === 'surat') {
      const meta = fileMeta ?? { name: `surat_${Date.now()}.jpg`, type: 'image/jpeg' };
      letterRef.current = dataUrl;
      letterMetaRef.current = meta;
      setLetterDataUrl(dataUrl);
      setLetterFileMeta(meta);
      void executeFinalSubmit({ letter: dataUrl, letterMeta: meta });
    }
  };

  const captureFrameFromVideo = () => {
    if (submitting || processingFile) return;
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      const msg =
        step === 'face'
          ? 'Video kamera depan belum siap. Mohon tunggu sebentar lalu ulangi.'
          : 'Video kamera belum siap. Tunggu sesaat atau gunakan tombol Unggah Gambar.';
      setToastMsg(msg);
      return;
    }
    try {
      const maxW = step === 'surat' ? 1120 : 800;
      const scale = Math.min(1, maxW / video.videoWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setToastMsg('Browser gagal menyiapkan kanvas kamera. Gunakan Unggah Foto.');
        return;
      }

      const useFrontMirror = step === 'face' || facingMode === 'user';
      if (useFrontMirror) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (useFrontMirror) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }

      const dataUrl = stampAndEncodeCanvas(canvas, { skipWatermark: step === 'surat' });
      if (!dataUrl || dataUrl === 'data:,') {
        throw new Error('Hasil tangkapan gambar kosong.');
      }
      saveAndAdvanceStep(dataUrl);
    } catch {
      setToastMsg('Gagal menangkap foto dari kamera. Silakan coba lagi atau unggah dari galeri.');
    }
  };

  captureFnRef.current = captureFrameFromVideo;

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    const resetInput = () => {
      try {
        inputEl.value = '';
      } catch {
        // ignore
      }
    };

    if (!file || !canUploadFileForStep(step)) {
      resetInput();
      return;
    }

    const looksLikeImage =
      (file.type && file.type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif|svg)$/i.test(file.name);
    if (!looksLikeImage) {
      resetInput();
      const msg = 'Format file harus berupa gambar (JPG, PNG, atau WEBP).';
      setToastMsg(msg);
      setSubmitErrorMsg(msg);
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      resetInput();
      const msg = 'Ukuran file gambar maksimal 15 MB.';
      setToastMsg(msg);
      setSubmitErrorMsg(msg);
      return;
    }

    setProcessingFile(true);
    setSubmitErrorMsg(null);
    const reader = new FileReader();

    reader.onerror = () => {
      setProcessingFile(false);
      resetInput();
      const msg = 'Gagal membaca file gambar. Silakan pilih file gambar lain.';
      setToastMsg(msg);
      setSubmitErrorMsg(msg);
    };

    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (!rawUrl) {
        setProcessingFile(false);
        resetInput();
        setToastMsg('File gambar kosong atau tidak dapat dibaca.');
        return;
      }

      const finishWithUrl = (encodedUrl: string, mimeType: string) => {
        setProcessingFile(false);
        resetInput();
        saveAndAdvanceStep(encodedUrl, { name: file.name, type: mimeType });
      };

      const img = new Image();
      img.onload = () => {
        try {
          if (!img.width || !img.height) {
            finishWithUrl(rawUrl, file.type || 'image/jpeg');
            return;
          }
          const maxW = step === 'surat' ? 1200 : 900;
          const scale = Math.min(1, maxW / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finishWithUrl(rawUrl, file.type || 'image/jpeg');
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const encoded = stampAndEncodeCanvas(canvas, { skipWatermark: step === 'surat' });
          finishWithUrl(encoded && encoded !== 'data:,' ? encoded : rawUrl, 'image/jpeg');
        } catch {
          finishWithUrl(rawUrl, file.type || 'image/jpeg');
        }
      };
      img.onerror = () => {
        if (rawUrl.startsWith('data:image/')) {
          finishWithUrl(rawUrl, file.type || 'image/jpeg');
          return;
        }
        setProcessingFile(false);
        resetInput();
        setToastMsg('Format gambar tidak didukung peramban. Gunakan JPG atau PNG.');
      };
      img.src = rawUrl;
    };

    reader.readAsDataURL(file);
  };

  if (!params) return null;

  const steps = getCameraStepsForParams(params);
  const currentStepIdx = steps.findIndex((s) => s.key === step);

  const titleText =
    step === 'face'
      ? `Foto Wajah (${params.method === 'LEMBUR' ? 'Lembur' : 'Harian'} ${params.isMasuk ? 'Masuk' : 'Pulang'})`
      : step === 'kondisi'
        ? 'Foto Lokasi Saat Ini'
        : step === 'surat'
          ? 'Foto / Unggah Surat'
          : 'Mengirim Presensi...';

  const facingLabel = activeFacing === 'user' ? 'Kamera Depan' : 'Kamera Belakang';

  const openGalleryPicker = () => {
    if (!canUploadFileForStep(step) || !fileInputRef.current || submitting || processingFile) return;
    fileInputRef.current.removeAttribute('capture');
    fileInputRef.current.click();
  };

  return (
    <IonPage>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="Input file gambar presensi"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: '1px',
          height: '1px',
          opacity: 0,
          pointerEvents: 'none',
        }}
        onChange={handleFilePicked}
      />

      <IonHeader>
        <IonToolbar style={{ '--background': '#B90101', '--color': '#FFFFFF' } as React.CSSProperties}>
          <IonButtons slot="start">
            <IonButton color="light" onClick={handleHeaderBack} disabled={submitting}>
              <IonIcon icon={arrowBackOutline} />
            </IonButton>
          </IonButtons>
          <IonTitle style={{ fontSize: '15px', fontWeight: 600 }}>{titleText}</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent>

        {step === 'submitting' ? (
          <div
            style={{
              minHeight: '80vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '14px',
              padding: '24px',
              textAlign: 'center',
            }}
          >
            <IonSpinner name="crescent" style={{ width: '48px', height: '48px', color: '#B90101' }} />
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--tp-text-primary)' }}>
              Menyimpan Presensi Anda...
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--tp-text-muted)' }}>
              Mohon tunggu sebentar, sedang mencatat waktu dan lokasi Anda.
            </div>
          </div>
        ) : (
          <div style={{ padding: '14px 16px 24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Step Progress Indicator when multi-step (di luar kantor) */}
            {steps.length > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  padding: '8px 10px',
                  borderRadius: '12px',
                  background: '#FFFFFF',
                  border: '1px solid var(--tp-border-light)',
                }}
              >
                {steps.map((st, idx) => {
                  const isActive = st.key === step;
                  const isCompleted =
                    (st.key === 'face' && Boolean(faceDataUrl) && step !== 'face') ||
                    (st.key === 'kondisi' && Boolean(kondisiDataUrl) && step !== 'kondisi') ||
                    idx < currentStepIdx;

                  return (
                    <div
                      key={st.key}
                      style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        padding: '5px 6px',
                        borderRadius: '8px',
                        background: isActive
                          ? '#FEF2F2'
                          : isCompleted
                            ? '#DCFCE7'
                            : '#F8FAFD',
                        border: `1px solid ${
                          isActive ? '#FECACA' : isCompleted ? '#BBF7D0' : '#E2E8F0'
                        }`,
                        color: isActive ? '#B90101' : isCompleted ? '#15803D' : '#64748B',
                        fontSize: '11px',
                        fontWeight: isActive || isCompleted ? 700 : 500,
                      }}
                    >
                      {isCompleted ? (
                        <IonIcon icon={checkmarkCircle} style={{ fontSize: '13px', flexShrink: 0 }} />
                      ) : (
                        <span>{st.number}.</span>
                      )}
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {st.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Location Status Pill */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                borderRadius: '12px',
                background: params.location === 1 ? '#F0FDF4' : '#FEF3C7',
                border: `1px solid ${params.location === 1 ? '#BBF7D0' : '#FDE68A'}`,
                fontSize: '12px',
                color: 'var(--tp-text-primary)',
              }}
            >
              <span>
                Lokasi:{' '}
                <b>
                  {params.location === 1
                    ? `Dalam Radius (${params.officeName})`
                    : 'Di Luar Area Kantor'}
                </b>
              </span>
              {params.checkLate && params.isLate === 1 && (
                <span style={{ color: '#B45309', fontWeight: 700 }}>Terlambat</span>
              )}
            </div>

            {/* Inline Error Alert & Retry Action if Submit Failed */}
            {submitErrorMsg && (
              <div className="tp-error-box" role="alert" style={{ flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <IonIcon icon={alertCircleOutline} style={{ fontSize: '18px', flexShrink: 0, marginTop: '1px' }} />
                  <span>{submitErrorMsg}</span>
                </div>
                {((step === 'surat' && Boolean(letterRef.current || letterDataUrl)) ||
                  (step === 'face' && Boolean(faceRef.current || faceDataUrl))) && (
                  <button
                    type="button"
                    className="tp-pill-button tp-btn-primary"
                    style={{ minHeight: '38px', fontSize: '12.5px' }}
                    onClick={() => void executeFinalSubmit()}
                  >
                    <IonIcon icon={refreshOutline} style={{ fontSize: '16px' }} />
                    <span>Kirim Ulang Presensi</span>
                  </button>
                )}
              </div>
            )}

            {/* Step Hint Subtitle */}
            <div style={{ fontSize: '12px', color: 'var(--tp-text-secondary)', lineHeight: 1.4 }}>
              {step === 'face' &&
                'Ambil foto wajah langsung menggunakan kamera depan. Setelah foto diambil akan langsung lanjut otomatis.'}
              {step === 'kondisi' &&
                'Ambil foto lokasi/kondisi sekitar Anda (kamera depan/belakang atau unggah). Setelah itu langsung lanjut otomatis.'}
              {step === 'surat' &&
                'Ambil foto surat tugas/izin (kamera depan/belakang) atau unggah file foto dari galeri untuk langsung mengirim presensi.'}
            </div>

            {/* Camera Viewfinder */}
            <div
              className="tp-card"
              style={{
                overflow: 'hidden',
                position: 'relative',
                background: '#0F172A',
                aspectRatio: '3 / 4',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {currentPreviewUrl ? (
                <img
                  src={currentPreviewUrl}
                  alt={`Preview ${titleText}`}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#0F172A' }}
                />
              ) : streamError ? (
                <div style={{ padding: '24px', textAlign: 'center', color: '#E2E8F0' }}>
                  <IonIcon icon={cameraOutline} style={{ fontSize: '46px', opacity: 0.7 }} />
                  <div style={{ fontSize: '13px', marginTop: '10px', lineHeight: 1.5 }}>
                    {streamError}
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transform: activeFacing === 'user' ? 'scaleX(-1)' : 'none',
                    }}
                  />

                  {/* Top overlay pill showing active camera mode & quick switch button (disabled on face step) */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      left: '12px',
                      right: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <span
                      style={{
                        background: 'rgba(15, 23, 42, 0.72)',
                        color: '#FFFFFF',
                        padding: '5px 10px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 600,
                      }}
                    >
                      {facingLabel}
                    </span>

                    {canSwitchCameraForStep(step) && (
                      <button
                        type="button"
                        onClick={handleToggleFacing}
                        aria-label="Ganti kamera depan atau belakang"
                        style={{
                          background: 'rgba(185, 1, 1, 0.9)',
                          border: '1px solid rgba(255,255,255,0.35)',
                          color: '#FFFFFF',
                          padding: '6px 11px',
                          borderRadius: '999px',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          cursor: 'pointer',
                        }}
                      >
                        <IonIcon icon={cameraReverseOutline} style={{ fontSize: '15px' }} />
                        <span>Switch Kamera</span>
                      </button>
                    )}
                  </div>

                  {/* Oval Guide Overlay on Face Step */}
                  {step === 'face' && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        pointerEvents: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '62%',
                          height: '58%',
                          borderRadius: '50%',
                          border: '2.5px dashed rgba(255, 255, 255, 0.85)',
                          boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.32)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          bottom: '16px',
                          background: 'rgba(15, 23, 42, 0.7)',
                          color: '#FFFFFF',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          fontSize: '11.5px',
                          fontWeight: 500,
                        }}
                      >
                        Posisikan wajah di dalam bingkai oval
                      </div>
                    </div>
                  )}

                  {/* Subtle Rectangular Guide Frame on Surat Step */}
                  {step === 'surat' && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        pointerEvents: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '82%',
                          height: '72%',
                          borderRadius: '14px',
                          border: '2px dashed rgba(255, 255, 255, 0.85)',
                          boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.25)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          bottom: '16px',
                          background: 'rgba(15, 23, 42, 0.72)',
                          color: '#FFFFFF',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          fontSize: '11.5px',
                          fontWeight: 500,
                        }}
                      >
                        Posisikan surat di dalam bingkai agar terbaca jelas
                      </div>
                    </div>
                  )}

                  {countdown !== null && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(185, 1, 1, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '64px',
                        fontWeight: 700,
                        color: '#FFFFFF',
                      }}
                    >
                      {countdown}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Direct Capture / Upload Controls (Auto-Next without Confirmation Screen) */}
            {step === 'face' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {streamError ? (
                  <button
                    type="button"
                    className="tp-pill-button tp-btn-primary"
                    onClick={() => setCameraRetryTick((n) => n + 1)}
                  >
                    <IonIcon icon={refreshOutline} style={{ fontSize: '18px' }} />
                    <span>Coba Akses Kamera Depan</span>
                  </button>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px' }}>
                    <button
                      type="button"
                      className="tp-pill-button tp-btn-primary"
                      onClick={captureFrameFromVideo}
                    >
                      <IonIcon icon={cameraOutline} style={{ fontSize: '18px' }} />
                      <span>Ambil Foto Wajah</span>
                    </button>
                    <button
                      type="button"
                      className="tp-pill-button tp-btn-outline"
                      style={{ width: 'auto', padding: '0 16px' }}
                      onClick={() => setCountdown(3)}
                      disabled={countdown !== null}
                    >
                      3s
                    </button>
                  </div>
                )}
              </div>
            )}

            {step === 'kondisi' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {!streamError && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px' }}>
                    <button
                      type="button"
                      className="tp-pill-button tp-btn-primary"
                      onClick={captureFrameFromVideo}
                    >
                      <IonIcon icon={cameraOutline} style={{ fontSize: '18px' }} />
                      <span>Ambil Foto Lokasi</span>
                    </button>
                    <button
                      type="button"
                      className="tp-pill-button tp-btn-outline"
                      style={{ width: 'auto', padding: '0 14px' }}
                      aria-label="Ganti kamera lokasi"
                      onClick={handleToggleFacing}
                    >
                      <IonIcon icon={cameraReverseOutline} style={{ fontSize: '18px' }} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="tp-pill-button tp-btn-outline"
                  disabled={processingFile || submitting}
                  onClick={openGalleryPicker}
                >
                  <IonIcon icon={cloudUploadOutline} style={{ fontSize: '18px' }} />
                  <span>{processingFile ? 'Memproses Foto...' : 'Unggah Foto Lokasi / Galeri'}</span>
                </button>
              </div>
            )}

            {step === 'surat' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {!streamError && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px' }}>
                    <button
                      type="button"
                      className="tp-pill-button tp-btn-primary"
                      disabled={processingFile || submitting}
                      onClick={captureFrameFromVideo}
                    >
                      <IonIcon icon={cameraOutline} style={{ fontSize: '18px' }} />
                      <span>Ambil Foto Surat</span>
                    </button>
                    <button
                      type="button"
                      className="tp-pill-button tp-btn-outline"
                      style={{ width: 'auto', padding: '0 14px' }}
                      aria-label="Ganti kamera surat"
                      onClick={handleToggleFacing}
                    >
                      <IonIcon icon={cameraReverseOutline} style={{ fontSize: '18px' }} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="tp-pill-button tp-btn-outline"
                  disabled={processingFile || submitting}
                  onClick={openGalleryPicker}
                >
                  <IonIcon icon={cloudUploadOutline} style={{ fontSize: '18px' }} />
                  <span>{processingFile ? 'Memproses Foto...' : 'Unggah Foto Surat (Galeri/File)'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        <AnomaliSheet
          isOpen={anomaliOpen}
          isMasuk={params.isMasuk}
          requireDropdown={anomaliRequireDropdown}
          onCancel={() => {
            setAnomaliOpen(false);
            setFaceDataUrl(null);
          }}
          onConfirm={(selected) => {
            setAnomaliOpen(false);
            setAnomalyReason(selected);
            if (params.location === 1) {
              void executeFinalSubmit({ anomaly: selected, face: faceDataUrl });
            } else {
              moveToStep('kondisi');
            }
          }}
        />

        <IonToast
          isOpen={Boolean(toastMsg)}
          message={toastMsg ?? ''}
          duration={3200}
          color="dark"
          className="tp-toast"
          onDidDismiss={() => setToastMsg(null)}
        />
      </IonContent>
    </IonPage>
  );
};
