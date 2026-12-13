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
import {
  approveVerifikasiAbsenLembur,
  approveVerifikasiAbsenLuar,
  batalIzinAbsenLuarRule,
  fetchIzinAbsenLuarList,
  fetchVerifikasiAbsenLemburList,
  fetchVerifikasiAbsenLuarList,
  rejectVerifikasiAbsenLembur,
  rejectVerifikasiAbsenLuar,
  setIzinAbsenLuarRule,
  unverifyVerifikasiAbsenLembur,
  unverifyVerifikasiAbsenLuar,
} from '../verifikasiService';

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

  it('calls verifikasi-absen-luar, verifikasi-absen-lembur, and izin-absen-luar v3 endpoints with expected payloads', async () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({ data: { done: [], undone: [], rejected: [] } })
      .mockResolvedValueOnce({ data: { list: [], done: [], undone: [], rejected: [], is_lembur_wajib_verifikasi: true } })
      .mockResolvedValueOnce({ data: { is_sdm: true, can_grant_master_sdm: true, items: [] } });

    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { code: 200, status: 1, success: true, message: 'OK', pesan: 'OK' } });

    await fetchVerifikasiAbsenLuarList('202612');
    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/v3/mobile/verifikasi-absen-luar/list', {
      params: { period: '202612' },
    });

    await fetchVerifikasiAbsenLemburList('202612');
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v3/mobile/verifikasi-absen-lembur/list', {
      params: { period: '202612' },
    });

    await fetchIzinAbsenLuarList('Budi');
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/v3/mobile/izin-absen-luar/list', {
      params: { q: 'Budi' },
    });

    await approveVerifikasiAbsenLuar({ id: 10, sumber: 'shift', catatan: 'Valid' });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/verifikasi-absen-luar/insert', {
      id: 10,
      status: 1,
      sumber: 'shift',
      catatan: 'Valid',
    });

    await rejectVerifikasiAbsenLuar({ id: 10, sumber: 'shift', catatan: 'Surat buram' });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/verifikasi-absen-luar/reject', {
      id: 10,
      sumber: 'shift',
      catatan: 'Surat buram',
    });

    await unverifyVerifikasiAbsenLuar({ id: 10, sumber: 'shift' });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/verifikasi-absen-luar/unverify', {
      id: 10,
      sumber: 'shift',
    });

    await approveVerifikasiAbsenLembur({ id: 20, catatan: 'OK' });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/verifikasi-absen-lembur/insert', {
      id: 20,
      status: 1,
      catatan: 'OK',
    });

    await rejectVerifikasiAbsenLembur({ id: 20, catatan: 'Tidak sesuai' });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/verifikasi-absen-lembur/reject', {
      id: 20,
      catatan: 'Tidak sesuai',
    });

    await unverifyVerifikasiAbsenLembur({ id: 20 });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/verifikasi-absen-lembur/unverify', {
      id: 20,
    });

    await setIzinAbsenLuarRule({
      pgw_id: 55,
      nilai: 1,
      mulai: '2026-12-13',
      sampai: '2026-12-20',
      alasan: 'Tugas lapangan',
      jenis: 'SEMUA',
    });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/izin-absen-luar/set', {
      pgw_id: 55,
      nilai: 1,
      mulai: '2026-12-13',
      sampai: '2026-12-20',
      alasan: 'Tugas lapangan',
      jenis: 'SEMUA',
    });

    await batalIzinAbsenLuarRule({ rule_id: 99 });
    expect(postSpy).toHaveBeenCalledWith('/api/v3/mobile/izin-absen-luar/batal', {
      rule_id: 99,
    });
  });
});
