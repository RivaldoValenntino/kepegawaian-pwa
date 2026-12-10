import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../lib/apiClient';
import {
  buildAbsenUploadPayload,
  fetchAbsensiRules,
  fetchAbsentInformation,
  submitAbsenUpload,
} from '../attendanceService';
import { getOrCreateWebDeviceId } from '../../config/device';
import { changePasswordPwa, loginPwa } from '../authService';
import {
  fetchRekapKehadiran,
  fetchRiwayatAbsen,
  fetchRiwayatLembur,
} from '../historyService';
import { fetchPengumumanList } from '../menuService';
import { clearPhotoUploadQueue, enqueuePhotoUpload } from '../photoUploadQueue';

describe('PWA service endpoint contracts against Kahuripan v3 API', () => {
  afterEach(async () => {
    await clearPhotoUploadQueue();
    vi.restoreAllMocks();
  });

  it('calls /api/v3/mobile/riwayat-absen with period param', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: [] });

    await fetchRiwayatAbsen('202612');

    expect(getSpy).toHaveBeenCalledWith('/api/v3/mobile/riwayat-absen', {
      params: { period: '202612' },
    });
  });

  it('calls /api/v3/mobile/absen-lembur/riwayat-lembur with period param', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: [] });

    await fetchRiwayatLembur('202612');

    expect(getSpy).toHaveBeenCalledWith('/api/v3/mobile/absen-lembur/riwayat-lembur', {
      params: { period: '202612' },
    });
  });

  it('calls /api/v3/mobile/update-password with new_password & confirm_new_password payload keys', async () => {
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: { message: 'Ubah Password Berhasil' } });

    const res = await changePasswordPwa({
      old_password: 'OldPass123',
      password: 'NewPass123',
      confirm_password: 'NewPass123',
    });

    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/update-password', {
      old_password: 'OldPass123',
      new_password: 'NewPass123',
      confirm_new_password: 'NewPass123',
    });
    expect(res.message).toBe('Ubah Password Berhasil');
  });

  it('calls updated /api/v3/presensi/* routes for rules, daily status, monthly rekap, and announcements', async () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({ data: { data: { is_shift: 0, locations: [] } } })
      .mockResolvedValueOnce({ data: { name: 'Pegawai Uji', nup: '101' } })
      .mockResolvedValueOnce({ data: { hadir: 5, izin: 1, tidak_hadir: 0 } })
      .mockResolvedValueOnce({ data: [{ title: 'Edaran', start_date: '2026-12-01', end_date: '2026-12-31', description: 'Info' }] });

    await fetchAbsensiRules();
    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/v3/presensi/peraturan');

    await fetchAbsentInformation();
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v3/presensi/status-presensi-harian');

    const rekap = await fetchRekapKehadiran('202612');
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/v3/presensi/status-presensi-bulanan', {
      params: { periode: '202612' },
    });
    expect(rekap.hadir).toBe(5);

    const pengumuman = await fetchPengumumanList();
    expect(getSpy).toHaveBeenNthCalledWith(4, '/api/v3/presensi/pengumuman-perusahaan');
    expect(pengumuman).toHaveLength(1);
  });

  it('calls /api/v3/mobile/upload-presensi and /api/v3/mobile/upload-foto on submit & background photo upload', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { error: false, status: 'Presensi Berhasil' },
    });

    const payload = buildAbsenUploadPayload({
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
      isWithinRadius: true,
      type: '1',
      method: 'ABSEN',
      timeClient: '08:00:00',
    });

    await submitAbsenUpload(payload);
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/upload-presensi', payload);

    await enqueuePhotoUpload({
      id: 'contract-photo-1',
      method: 'ABSEN',
      type: '1',
      latitude: -6.48,
      longitude: 106.82,
      preciseLocation: 1,
      accuracy: 10,
      capturedAtWib: '2026-12-09 08:00:00',
      faceDataUrl: 'data:image/jpeg;base64,abc',
    });

      await vi.waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v3/mobile/upload-foto',
        expect.any(FormData),
        expect.objectContaining({
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      );
    });
  });

  it('calls /api/v3/pwa/login with web device_id payload', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        token: 'jwt-token',
        user: { emp_id: 14, name: 'Agus', nup: '101', is_absen_webview: 1 },
      },
    });

    await loginPwa({ username: '101', password: 'secret' });

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v3/pwa/login',
      expect.objectContaining({
        username: '101',
        password: 'secret',
        device_id: getOrCreateWebDeviceId(),
      })
    );
  });
});
