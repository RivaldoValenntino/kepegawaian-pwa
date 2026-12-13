// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Select2Field } from '../../components/Select2Field';
import { IzinAttachmentField } from '../../components/IzinAttachmentField';
import { AnomaliSheet } from '../../components/AnomaliSheet';
import { IzinPage } from '../../pages/IzinPage';
import { apiClient } from '../../lib/apiClient';
import * as attendanceService from '../../services/attendanceService';
import * as menuService from '../../services/menuService';

vi.mock('@ionic/react', async () => {
  const actual = await vi.importActual<typeof import('@ionic/react')>('@ionic/react');
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen?: boolean; children?: React.ReactNode }) =>
      isOpen ? <div data-testid="ion-modal-mock">{children}</div> : null,
    IonToast: ({ isOpen, message }: { isOpen?: boolean; message?: string }) =>
      isOpen ? <div role="status">{message}</div> : null,
  };
});

describe('Select2Field & Izin Cuti + Optional Attachment Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-preview-url');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-preview-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    }
  });

  afterEach(() => {
    cleanup();
  });

  it('opens Select2Field searchable dropdown, filters options, selects item, and calls onChange', () => {
    const onChange = vi.fn();
    const { getByRole, getByPlaceholderText, getByText, queryByText } = render(
      <Select2Field
        id="test-select2"
        label="Alasan Izin / Cuti"
        value="Sakit"
        searchPlaceholder="Cari alasan..."
        onChange={onChange}
        options={[
          { value: 'Sakit', label: 'Sakit', sublabel: 'Non Potong Cuti' },
          { value: 'Cuti', label: 'Cuti', sublabel: 'Potong Cuti' },
          { value: 'Dinas Luar', label: 'Dinas Luar', keywords: 'tugas' },
        ]}
      />
    );

    const trigger = getByRole('combobox');
    fireEvent.click(trigger);

    const searchInput = getByPlaceholderText('Cari alasan...');
    fireEvent.change(searchInput, { target: { value: 'cuti' } });

    expect(getByText('Cuti')).toBeTruthy();
    expect(queryByText('Dinas Luar')).toBeNull();

    fireEvent.click(getByText('Cuti'));
    expect(onChange).toHaveBeenCalledWith('Cuti');
  });

  it('parses history and list shapes in fetchIzinList and uploads binary file in uploadIzinAttachment', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        history: [
          {
            id: 101,
            reason: 'Cuti',
            description: 'Urusan keluarga',
            submission_date: '2026-12-08',
            start_date: '2026-12-08',
            end_date: '2026-12-09',
            date: '08 Des 2026 - 09 Des 2026',
            status: 'pending',
            status_label: 'Menunggu',
            file: 'https://cdn.example.com/lampiran/surat.jpg',
          },
        ],
        list: [],
      },
    } as never);

    const list = await menuService.fetchIzinList('202612');
    expect(getSpy).toHaveBeenCalledWith('/api/v3/mobile/izin/list', { params: { period: '202612' } });
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(101);

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        mime: 'image/jpeg',
        filename: 'izin_foto_01.jpg',
        url: 'https://cdn.example.com/pengajuan_izin/izin_foto_01.jpg',
        filesize: 2048,
      },
    } as never);

    const sampleFile = new File(['hello-image'], 'foto-surat.jpg', { type: 'image/jpeg' });
    const uploaded = await menuService.uploadIzinAttachment(sampleFile);

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v3/files/upload/pengajuan_izin',
      sampleFile,
      expect.objectContaining({
        headers: { 'Content-Type': 'image/jpeg' },
      })
    );
    expect(uploaded.filename).toBe('izin_foto_01.jpg');
  });

  it('shows immediate preview card on image/PDF selection, uploads, and clears via IzinAttachmentField', async () => {
    vi.spyOn(menuService, 'uploadIzinAttachment').mockResolvedValueOnce({
      mime: 'application/pdf',
      filename: 'surat_dokter_99.pdf',
      url: 'https://cdn.example.com/surat_dokter_99.pdf',
      filesize: 5120,
    });

    const onFilenameChange = vi.fn();
    const { container, getByLabelText, getByTestId, getByText } = render(
      <IzinAttachmentField filename={null} onFilenameChange={onFilenameChange} />
    );

    expect(container.textContent).toContain('Ambil Foto');
    expect(container.textContent).toContain('Pilih File');

    const fileInput = getByLabelText('Input file lampiran izin') as HTMLInputElement;
    const pdfFile = new File(['%PDF-1.4'], 'surat-dokter.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(getByTestId('izin-attachment-preview')).toBeTruthy();
      expect(onFilenameChange).toHaveBeenCalledWith('surat_dokter_99.pdf');
    });

    expect(getByText('surat-dokter.pdf')).toBeTruthy();
    expect(getByText('Buka PDF')).toBeTruthy();

    fireEvent.click(getByText('Hapus'));
    expect(onFilenameChange).toHaveBeenCalledWith(null);
  });

  it('renders IzinPage without H-7 rule, displays sisa_kuota, uses Select2, and submits optional attachment', async () => {
    vi.spyOn(menuService, 'fetchIzinList').mockResolvedValue([
      {
        id: 1,
        reason: 'Cuti',
        description: 'Keperluan keluarga',
        submission_date: '2026-12-08',
        start_date: '2026-12-08',
        end_date: '2026-12-08',
        date: '08 Des 2026',
        status: 'pending',
        status_label: 'Menunggu',
        file: 'https://cdn.example.com/lampiran/foto-izin.jpg',
        can_cancel: true,
      },
    ]);
    vi.spyOn(menuService, 'fetchKuotaCuti').mockResolvedValue({
      kuota_awal: 12,
      sisa_kuota: 10,
      akhir_sisa_kuota: 9,
      total_cuti: 2,
    });
    vi.spyOn(menuService, 'fetchAlasanIzin').mockResolvedValue([
      {
        alasan_id: 1,
        is_potong_cuti: 1,
        label: 'Cuti',
        min_lead_days: 0,
        date_rule_hint: 'Pengajuan cuti berlaku untuk hari ini dan ke depan (mulai 8 Des 2026).',
      },
      {
        alasan_id: 2,
        is_potong_cuti: 0,
        label: 'Sakit',
      },
    ]);
    vi.spyOn(menuService, 'uploadIzinAttachment').mockResolvedValue({
      mime: 'image/png',
      filename: 'bukti_sakit.png',
      url: 'https://cdn.example.com/lampiran/bukti_sakit.png',
      filesize: 1024,
    });
    const submitSpy = vi.spyOn(menuService, 'submitIzinInsert').mockResolvedValue({
      message: 'Pengajuan berhasil',
    });

    const { container, getByText, getByRole, getByLabelText, getByPlaceholderText } = render(
      <MemoryRouter>
        <IzinPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getByText('10 Hari')).toBeTruthy();
      expect(getByText('Lihat Lampiran')).toBeTruthy();
    });

    // Open new form modal
    fireEvent.click(getByText('Buat Pengajuan Izin / Cuti'));

    await waitFor(() => {
      expect(getByRole('combobox')).toBeTruthy();
    });

    // Zero native <select> elements and zero H-7 restriction text
    expect(container.querySelectorAll('select')).toHaveLength(0);
    expect(container.textContent).not.toContain('H-7');

    // Fill description and attach optional image
    fireEvent.change(getByPlaceholderText('Tuliskan keterangan izin/cuti Anda...'), {
      target: { value: 'Keperluan mendadak hari ini' },
    });

    const imgFile = new File(['png-bytes'], 'lampiran.png', { type: 'image/png' });
    fireEvent.change(getByLabelText('Input file lampiran izin'), {
      target: { files: [imgFile] },
    });

    await waitFor(() => {
      expect(getByText('Siap dikirim')).toBeTruthy();
    });

    fireEvent.click(getByText('Kirim Pengajuan'));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          reason: 'Cuti',
          description: 'Keperluan mendadak hari ini',
          alasan_id: 1,
          is_potong_cuti: 1,
          filename: 'bukti_sakit.png',
        })
      );
    });
  });

  it('uses Select2Field instead of native select in AnomaliSheet', async () => {
    vi.spyOn(attendanceService, 'fetchRefKelainan').mockResolvedValue([
      'Tugas Luar Kantor',
      'Terlambat Macet',
    ]);

    const onConfirm = vi.fn();
    const { container, getByRole, getByText } = render(
      <AnomaliSheet
        isOpen
        isMasuk
        requireDropdown
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    await waitFor(() => {
      expect(getByRole('combobox')).toBeTruthy();
    });

    expect(container.querySelectorAll('select')).toHaveLength(0);

    fireEvent.click(getByRole('combobox'));
    fireEvent.click(getByText('Terlambat Macet'));
    fireEvent.click(getByText('Lanjutkan Presensi'));

    expect(onConfirm).toHaveBeenCalledWith('Terlambat Macet');
  });

  it('renders Diterima green badge, 3-level approval timeline, kuota summary, and enforces reason min_date & required attachment rules', async () => {
    vi.spyOn(menuService, 'fetchIzinList').mockResolvedValue([
      {
        id: 77,
        reason: 'Cuti Tahunan',
        description: 'Acara keluarga',
        submission_date: '10 Des 2026',
        start_date: '12 Des 2026',
        end_date: '13 Des 2026',
        date: '12 Des 2026 - 13 Des 2026',
        status: 1,
        status_label: 'Diterima',
        approved_3: 'Asisten Manajer berhalangan - langsung ke Manajer',
        catatan_3: null,
        approved_2: 'Disetujui Manajer oleh Budi Santoso pada 10 Des 2026',
        catatan_2: 'Disetujui sesuai jadwal tim',
        approved_1: 'Diproses SDM oleh Sari pada 10 Des 2026',
        catatan_1: null,
        butuh_asman: 0,
        can_cancel: false,
      },
    ]);
    vi.spyOn(menuService, 'fetchKuotaCuti').mockResolvedValue({
      kuota_awal: 12,
      total_cuti: 4,
      sisa_kuota: 8,
      akhir_sisa_kuota: 8,
    });
    vi.spyOn(menuService, 'fetchAlasanIzin').mockResolvedValue([
      {
        alasan_id: 7,
        is_potong_cuti: 0,
        alasan_group: 'SKT',
        label: 'Sakit Surat Dokter',
        min_date: '2026-12-08',
        date_rule_hint: 'Maksimal backdate 3 hari.',
        allow_camera: true,
        allow_gallery: false,
        allow_file: true,
        attachment_required: true,
      },
    ]);
    const submitSpy = vi.spyOn(menuService, 'submitIzinInsert').mockResolvedValue({
      message: 'Berhasil',
    });

    const { getByText, getByLabelText, getByPlaceholderText, queryByText } = render(
      <MemoryRouter>
        <IzinPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getByText('Diterima')).toBeTruthy();
      expect(getByText('12 Hari')).toBeTruthy();
      expect(getByText('4 Hari')).toBeTruthy();
      expect(getByText('8 Hari')).toBeTruthy();
    });

    const badge = getByText('Diterima') as HTMLElement;
    expect(badge.style.color).toContain('21, 128, 61');

    // Expand 3-level approval timeline
    fireEvent.click(getByText('Alur Persetujuan (3 Tahap)'));
    expect(getByText('Asisten Manajer berhalangan - langsung ke Manajer')).toBeTruthy();
    expect(getByText('Disetujui Manajer oleh Budi Santoso pada 10 Des 2026')).toBeTruthy();
    expect(getByText('Catatan: Disetujui sesuai jadwal tim')).toBeTruthy();
    expect(getByText('Diproses SDM oleh Sari pada 10 Des 2026')).toBeTruthy();

    // Open form and test required attachment + min_date enforcement
    fireEvent.click(getByText('Buat Pengajuan Izin / Cuti'));

    await waitFor(() => {
      expect(getByText('(Wajib)')).toBeTruthy();
    });

    const startInput = getByLabelText('Tanggal Mulai') as HTMLInputElement;
    expect(startInput.getAttribute('min')).toBe('2026-12-08');
    fireEvent.change(startInput, { target: { value: '2026-12-01' } });
    fireEvent.change(getByPlaceholderText('Tuliskan keterangan izin/cuti Anda...'), {
      target: { value: 'Demam tinggi' },
    });

    fireEvent.click(getByText('Kirim Pengajuan'));
    await waitFor(() => {
      expect(getByText(/Tanggal mulai minimal 2026-12-08/)).toBeTruthy();
    });
    expect(submitSpy).not.toHaveBeenCalled();

    // Fix date to valid min_date, still missing required attachment
    fireEvent.change(startInput, { target: { value: '2026-12-09' } });
    fireEvent.click(getByText('Kirim Pengajuan'));
    await waitFor(() => {
      expect(getByText('Lampiran dokumen wajib diunggah untuk alasan pengajuan ini.')).toBeTruthy();
    });
    expect(submitSpy).not.toHaveBeenCalled();

    // Also test IzinAttachmentField hiding camera button when allowCamera=false
    const fieldOnly = render(
      <IzinAttachmentField
        filename={null}
        allowCamera={false}
        allowGallery={false}
        allowFile
        required
        onFilenameChange={vi.fn()}
      />
    );
    const scopedField = within(fieldOnly.container);
    expect(scopedField.queryByText('Ambil Foto')).toBeNull();
    expect(scopedField.getByText('PDF maks. 10 MB')).toBeTruthy();
    expect(scopedField.getByText('(Wajib)')).toBeTruthy();
    expect(queryByText('Buka PDF')).toBeNull();
  });

  it('shows inline 3-stage approval progress, stage ratio badge, and notes on list cards without requiring expand click', async () => {
    vi.spyOn(menuService, 'fetchIzinList').mockResolvedValue([
      {
        id: 88,
        reason: 'CUTI',
        description: 'CUTI CAPEK AH',
        submission_date: '11 Desember 2026',
        start_date: '14 Desember 2026',
        end_date: '14 Desember 2026',
        date: '14 Desember 2026 - 14 Desember 2026',
        status: '2/3 (Menunggu)',
        status_label: 'Menunggu',
        approved_by: 'Dummy Manager QA',
        approved_dt: '11 Desember 2026',
        approved_1: 'Sedang Diproses SDM',
        approved_2: 'Disetujui Manajer oleh Dummy Manager QA pada 11 Desember 2026',
        approved_3: 'Disetujui Asisten Manajer oleh Dummy Asmen QA pada 11 Desember 2026',
        approve_1: null,
        approve_2: 1,
        approve_3: 1,
        catatan_3: 'Yasudah sana',
        butuh_asman: 1,
        can_cancel: false,
      },
    ]);
    vi.spyOn(menuService, 'fetchKuotaCuti').mockResolvedValue({
      sisa_kuota: 11,
    });

    const { getByText, getAllByText } = render(
      <MemoryRouter>
        <IzinPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getByText('Menunggu (2/3)')).toBeTruthy();
    });

    expect(getByText('Asmen')).toBeTruthy();
    expect(getByText('Manajer')).toBeTruthy();
    expect(getByText('SDM')).toBeTruthy();
    expect(getAllByText('Disetujui')).toHaveLength(2);
    expect(getByText('Diproses')).toBeTruthy();
    expect(
      getByText('Tahap saat ini: Sedang Diproses SDM · ACC terakhir: Dummy Manager QA (11 Desember 2026)')
    ).toBeTruthy();
    expect(getByText(/Yasudah sana/)).toBeTruthy();
  });
});
