// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canSwitchCameraForStep,
  canUploadFileForStep,
  getCameraStepsForParams,
  getDefaultFacingForStep,
  getNextStepAfterFace,
  getNextStepAfterKondisi,
  getPreviousStep,
} from '../cameraFlowSteps';
import { CameraFlowParams, clearCameraFlowParams, saveCameraFlowParams } from '../attendanceLauncher';
import { apiClient } from '../../lib/apiClient';
import { CameraFlowPage } from '../../pages/CameraFlowPage';
import * as attendanceService from '../../services/attendanceService';
import { clearPhotoUploadQueue, getPendingPhotoUploads, enqueuePhotoUpload } from '../../services/photoUploadQueue';
import { useAttendanceStore } from '../../stores/attendanceStore';

const makeParams = (overrides: Partial<CameraFlowParams> = {}): CameraFlowParams => ({
  method: 'ABSEN',
  type: '1',
  isMasuk: true,
  location: 0,
  isLate: 0,
  checkLate: true,
  officeName: 'Luar Area Kantor',
  ...overrides,
});

describe('cameraFlowSteps', () => {
  it('returns exact step lists for inside office, outside ABSEN, and outside LEMBUR', () => {
    expect(getCameraStepsForParams(makeParams({ location: 1 })).map((s) => s.label)).toEqual([
      'Foto Wajah',
    ]);

    expect(getCameraStepsForParams(makeParams({ location: 0, method: 'ABSEN' })).map((s) => s.label)).toEqual([
      'Foto Wajah',
      'Foto Lokasi',
      'Foto Surat',
    ]);

    expect(getCameraStepsForParams(makeParams({ location: 0, method: 'LEMBUR' })).map((s) => s.label)).toEqual([
      'Foto Wajah',
      'Foto Lokasi',
      'Foto Surat',
    ]);
  });

  it('defaults face camera to user (front) and lokasi/surat cameras to environment (back)', () => {
    expect(getDefaultFacingForStep('face')).toBe('user');
    expect(getDefaultFacingForStep('kondisi')).toBe('environment');
    expect(getDefaultFacingForStep('surat')).toBe('environment');
  });

  it('restricts camera switching and file upload exclusively to kondisi and surat steps (never face)', () => {
    expect(canSwitchCameraForStep('face')).toBe(false);
    expect(canUploadFileForStep('face')).toBe(false);

    expect(canSwitchCameraForStep('kondisi')).toBe(true);
    expect(canUploadFileForStep('kondisi')).toBe(true);

    expect(canSwitchCameraForStep('surat')).toBe(true);
    expect(canUploadFileForStep('surat')).toBe(true);
  });

  it('computes accurate branching after face & kondisi and back-step navigation', () => {
    expect(getNextStepAfterFace(makeParams({ location: 1, isLate: 0 }))).toBe('submit');
    expect(getNextStepAfterFace(makeParams({ location: 1, isLate: 1, checkLate: true }))).toBe(
      'anomali-submit'
    );
    expect(getNextStepAfterFace(makeParams({ location: 0, isLate: 0 }))).toBe('kondisi');
    expect(getNextStepAfterFace(makeParams({ location: 0, isLate: 1, checkLate: true }))).toBe(
      'anomali-kondisi'
    );

    expect(getNextStepAfterKondisi(makeParams({ location: 0, method: 'ABSEN' }))).toBe('surat');
    expect(getNextStepAfterKondisi(makeParams({ location: 0, method: 'LEMBUR' }))).toBe('surat');
    expect(getNextStepAfterKondisi(makeParams({ location: 1, method: 'LEMBUR' }))).toBe('submit');

    expect(getPreviousStep('surat')).toBe('kondisi');
    expect(getPreviousStep('kondisi')).toBe('face');
    expect(getPreviousStep('face')).toBe('exit');
  });
});

describe('CameraFlowPage outside-office flow UI', () => {
  const originalMediaDevices = navigator.mediaDevices;
  const originalPlay = HTMLMediaElement.prototype.play;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToDataUrl = HTMLCanvasElement.prototype.toDataURL;

  beforeEach(async () => {
    await clearPhotoUploadQueue();
    saveCameraFlowParams(makeParams({ location: 0, method: 'ABSEN' }));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: vi.fn() }],
        }),
      },
    });
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      fillStyle: '',
      font: '',
      fillRect: vi.fn(),
      fillText: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      drawImage: vi.fn(),
      setTransform: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    HTMLCanvasElement.prototype.toDataURL = vi.fn().mockReturnValue('data:image/jpeg;base64,abc123');
  });

  afterEach(() => {
    cleanup();
    clearCameraFlowParams();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
    HTMLMediaElement.prototype.play = originalPlay;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toDataURL = originalToDataUrl;
  });

  it('locks face step to front camera only (no switch, no upload) and auto-advances on capture without confirmation', async () => {
    const { container, getByText, queryByLabelText, queryByText } = render(
      <MemoryRouter>
        <CameraFlowPage />
      </MemoryRouter>
    );

    expect(container.textContent).toContain('Foto Wajah');
    expect(container.textContent).toContain('Foto Lokasi');
    expect(container.textContent).toContain('Foto Surat');
    expect(container.textContent).toContain('Kamera Depan');

    // Step face forbids switching camera and uploading file
    expect(queryByLabelText('Ganti kamera depan atau belakang')).toBeNull();
    expect(queryByText('Switch Kamera')).toBeNull();
    expect(queryByText('Unggah / Kamera Perangkat')).toBeNull();

    // Provide video dimensions so capture succeeds immediately
    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    Object.defineProperty(videoEl!, 'videoWidth', { value: 640, configurable: true });
    Object.defineProperty(videoEl!, 'videoHeight', { value: 480, configurable: true });

    fireEvent.click(getByText('Ambil Foto Wajah'));

    // Auto-advances straight to Foto Lokasi without "Gunakan Foto Wajah" or "Ulangi" confirmation
    await waitFor(() => {
      expect(container.textContent).toContain('Foto Lokasi Saat Ini');
    });
    expect(queryByText('Gunakan Foto Wajah')).toBeNull();
    expect(queryByText('Ulangi')).toBeNull();

    // Kondisi step allows Switch Kamera & Unggah Foto Lokasi
    expect(container.textContent).toContain('Kamera Belakang');
    expect(queryByText('Unggah Foto Lokasi / Galeri')).not.toBeNull();

    const switchBtn = queryByLabelText('Ganti kamera depan atau belakang');
    expect(switchBtn).not.toBeNull();
    fireEvent.click(switchBtn!);
    expect(container.textContent).toContain('Kamera Depan');
  });

  it('keeps camera stream warm from kondisi to surat, captures surat, and tolerates upload-photo storage failures', async () => {
    await clearPhotoUploadQueue();

    useAttendanceStore.setState({
      geoFix: {
        latitude: -6.48,
        longitude: 106.82,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
        speedAccuracy: null,
        headingAccuracy: null,
        timestamp: Date.now(),
      },
      lastUploadResult: null,
    });

    vi.spyOn(useAttendanceStore.getState(), 'refreshAll').mockResolvedValue(undefined as never);
    const submitSpy = vi.spyOn(attendanceService, 'submitAbsenUpload').mockResolvedValue({
      name: 'Pegawai Uji',
      nup: '1001',
      office: 'Kantor Luar',
      department: 'TI',
      position: 'Staf',
      status: 'Presensi Tercatat',
      date: '09 Des 2026',
      time: '12:00:00',
      location: 'Di Luar Kantor',
    });

    // Simulate Object Storage not implemented on /upload-photo (HTTP 500 server error)
    const uploadPhotoSpy = vi.spyOn(apiClient, 'post').mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { message: 'Object storage belum dikonfigurasi' } },
    });

    const getUserMediaSpy = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;

    const { container, getByText } = render(
      <MemoryRouter initialEntries={['/camera-flow']}>
        <CameraFlowPage />
      </MemoryRouter>
    );

    const videoEl = container.querySelector('video')!;
    Object.defineProperty(videoEl, 'videoWidth', { value: 640, configurable: true });
    Object.defineProperty(videoEl, 'videoHeight', { value: 480, configurable: true });

    // Step 1: Foto Wajah
    fireEvent.click(getByText('Ambil Foto Wajah'));
    await waitFor(() => {
      expect(container.textContent).toContain('Foto Lokasi Saat Ini');
    });

    const callsAfterKondisi = getUserMediaSpy.mock.calls.length;

    // Step 2: Foto Lokasi
    fireEvent.click(getByText('Ambil Foto Lokasi'));
    await waitFor(() => {
      expect(container.textContent).toContain('Foto / Unggah Surat');
    });

    // Camera stream should NOT have been torn down & re-requested when transitioning kondisi -> surat
    expect(getUserMediaSpy.mock.calls.length).toBe(callsAfterKondisi);

    // Step 3: Capture Foto Surat
    fireEvent.click(getByText('Ambil Foto Surat'));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledTimes(1);
      expect(useAttendanceStore.getState().lastUploadResult?.status).toBe('Presensi Tercatat');
    });

    // Wait for best-effort upload-photo attempt to finish and clear from queue despite server storage error
    await waitFor(async () => {
      expect(uploadPhotoSpy).toHaveBeenCalled();
      const pending = await getPendingPhotoUploads();
      expect(pending).toHaveLength(0);
    });

    await clearPhotoUploadQueue();
  });

  it('uploads letter photo via file picker on surat step with fallback when img decode fails', async () => {
    useAttendanceStore.setState({
      geoFix: {
        latitude: -6.48,
        longitude: 106.82,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
        speedAccuracy: null,
        headingAccuracy: null,
        timestamp: Date.now(),
      },
      lastUploadResult: null,
    });
    vi.spyOn(useAttendanceStore.getState(), 'refreshAll').mockResolvedValue(undefined as never);
    const submitSpy = vi.spyOn(attendanceService, 'submitAbsenUpload').mockResolvedValue({
      name: 'Pegawai Uji',
      nup: '1001',
      office: 'Kantor Luar',
      department: 'TI',
      position: 'Staf',
      status: 'Masuk',
      date: '09 Des 2026',
      time: '12:05:00',
      location: 'Di Luar Kantor',
    });

    const OrigImage = globalThis.Image;
    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_val: string) {
        setTimeout(() => this.onerror?.(), 0);
      }
    }
    vi.stubGlobal('Image', MockImage);

    try {
      const { container, getByLabelText, getByText } = render(
        <MemoryRouter initialEntries={['/camera-flow']}>
          <CameraFlowPage />
        </MemoryRouter>
      );

      const videoEl = container.querySelector('video')!;
      Object.defineProperty(videoEl, 'videoWidth', { value: 640, configurable: true });
      Object.defineProperty(videoEl, 'videoHeight', { value: 480, configurable: true });

      fireEvent.click(getByText('Ambil Foto Wajah'));
      await waitFor(() => expect(container.textContent).toContain('Foto Lokasi Saat Ini'));

      fireEvent.click(getByText('Ambil Foto Lokasi'));
      await waitFor(() => expect(container.textContent).toContain('Foto / Unggah Surat'));

      const fileInput = getByLabelText('Input file gambar presensi') as HTMLInputElement;
      expect(fileInput.getAttribute('accept')).toBe('image/*');
      const imgFile = new File(['raw-image-data'], 'surat-tugas.jpg', { type: 'image/jpeg' });
      fireEvent.change(fileInput, { target: { files: [imgFile] } });

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledTimes(1);
      });
    } finally {
      vi.stubGlobal('Image', OrigImage);
      vi.restoreAllMocks();
    }
  });

  it('preserves surat photo & offers retry when submitAbsenUpload fails, and accepts minimal HTTP 200 status shapes', async () => {
    // 1. Minimal HTTP 200 response from submitAbsenUpload
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { error: false, message: 'Absen Berhasil' },
    } as never);

    const payload = attendanceService.buildAbsenUploadPayload({
      geoFix: {
        latitude: -6.48,
        longitude: 106.82,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
        speedAccuracy: null,
        headingAccuracy: null,
        timestamp: Date.now(),
      },
      isWithinRadius: false,
      type: '1',
      method: 'ABSEN',
      timeClient: '12:10:00',
    });

    const minRes = await attendanceService.submitAbsenUpload(payload);
    expect(minRes.status).toBe('Absen Berhasil');
    expect(minRes.location).toBe('Di Luar Kantor');

    // 2. Retry preservation on failed submit
    useAttendanceStore.setState({
      geoFix: {
        latitude: -6.48,
        longitude: 106.82,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
        speedAccuracy: null,
        headingAccuracy: null,
        timestamp: Date.now(),
      },
    });
    const submitMock = vi
      .spyOn(attendanceService, 'submitAbsenUpload')
      .mockRejectedValueOnce(new Error('Koneksi timeout saat kirim'))
      .mockResolvedValueOnce(minRes);
    vi.spyOn(apiClient, 'post').mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: {} },
    });
    vi.spyOn(useAttendanceStore.getState(), 'refreshAll').mockResolvedValue(undefined as never);

    const { container, getByRole, getByText } = render(
      <MemoryRouter initialEntries={['/camera-flow']}>
        <CameraFlowPage />
      </MemoryRouter>
    );

    const videoEl = container.querySelector('video')!;
    Object.defineProperty(videoEl, 'videoWidth', { value: 640, configurable: true });
    Object.defineProperty(videoEl, 'videoHeight', { value: 480, configurable: true });

    fireEvent.click(getByText('Ambil Foto Wajah'));
    await waitFor(() => expect(container.textContent).toContain('Foto Lokasi Saat Ini'));

    fireEvent.click(getByText('Ambil Foto Lokasi'));
    await waitFor(() => expect(container.textContent).toContain('Foto / Unggah Surat'));

    fireEvent.click(getByText('Ambil Foto Surat'));

    await waitFor(() => {
      expect(getByRole('alert').textContent).toContain('Koneksi timeout saat kirim');
      expect(getByText('Kirim Ulang Presensi')).toBeTruthy();
    });

    fireEvent.click(getByText('Kirim Ulang Presensi'));

    await waitFor(() => {
      expect(submitMock).toHaveBeenCalledTimes(2);
    });

    await clearPhotoUploadQueue();

    // Also verify enqueuePhotoUpload handles direct call without rejection when upload fails on server
    await act(async () => {
      await enqueuePhotoUpload({
        id: 'test-ignore-storage',
        method: 'ABSEN',
        type: '1',
        latitude: -6.48,
        longitude: 106.82,
        preciseLocation: 1,
        accuracy: 10,
        capturedAtWib: '2026-12-09 12:10:00',
        faceDataUrl: 'data:image/jpeg;base64,abc',
      });
    });
    await waitFor(async () => {
      const pending = await getPendingPhotoUploads();
      expect(pending.find((i) => i.id === 'test-ignore-storage')).toBeUndefined();
    });
  });

  it('requires all 3 photos (Wajah, Lokasi, Surat) for outside-office LEMBUR and sends location=0 in upload-foto', async () => {
    await clearPhotoUploadQueue();
    saveCameraFlowParams(makeParams({ location: 0, method: 'LEMBUR' }));

    useAttendanceStore.setState({
      geoFix: {
        latitude: -6.48,
        longitude: 106.82,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
        speedAccuracy: null,
        headingAccuracy: null,
        timestamp: Date.now(),
      },
      lastUploadResult: null,
    });

    vi.spyOn(useAttendanceStore.getState(), 'refreshAll').mockResolvedValue(undefined as never);
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { error: false, status: 'Presensi Lembur Berhasil' },
    } as never);

    const { container, getByText } = render(
      <MemoryRouter initialEntries={['/camera-flow']}>
        <CameraFlowPage />
      </MemoryRouter>
    );

    const videoEl = container.querySelector('video')!;
    Object.defineProperty(videoEl, 'videoWidth', { value: 640, configurable: true });
    Object.defineProperty(videoEl, 'videoHeight', { value: 480, configurable: true });

    // Step 1 -> Step 2
    fireEvent.click(getByText('Ambil Foto Wajah'));
    await waitFor(() => expect(container.textContent).toContain('Foto Lokasi Saat Ini'));

    // Step 2 -> Step 3 (must go to Foto Surat, NOT auto-submit)
    fireEvent.click(getByText('Ambil Foto Lokasi'));
    await waitFor(() => expect(container.textContent).toContain('Foto / Unggah Surat'));
    expect(postSpy).not.toHaveBeenCalled();

    // Step 3 -> submit + upload-foto with location=0 and all 3 files
    fireEvent.click(getByText('Ambil Foto Surat'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v3/mobile/upload-presensi',
        expect.objectContaining({ method: 'LEMBUR', location: 0 })
      );
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v3/mobile/upload-foto',
        expect.any(FormData),
        expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } })
      );
    });

    const uploadPhotoCall = postSpy.mock.calls.find((c) => c[0] === '/api/v3/mobile/upload-foto');
    expect(uploadPhotoCall).toBeDefined();
    const sentForm = uploadPhotoCall![1] as FormData;
    expect(sentForm.get('method')).toBe('LEMBUR');
    expect(sentForm.get('location')).toBe('0');
    expect(sentForm.get('filename_image')).toBeTruthy();
    expect(sentForm.get('filename_location')).toBeTruthy();
    expect(sentForm.get('filename_letter')).toBeTruthy();

    await clearPhotoUploadQueue();
  });
});
