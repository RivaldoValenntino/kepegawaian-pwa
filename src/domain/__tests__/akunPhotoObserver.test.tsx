// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AkunPage } from '../../pages/AkunPage';
import { useAttendanceStore } from '../../stores/attendanceStore';
import { useAuthStore } from '../../stores/authStore';
import * as attendanceService from '../../services/attendanceService';
import { AbsentInformationResponse } from '../../types/api';

vi.mock('@ionic/react', async () => {
  const actual = await vi.importActual<typeof import('@ionic/react')>('@ionic/react');
  return {
    ...actual,
    useIonViewWillEnter: vi.fn(),
  };
});

const makeInfo = (emp_photo: string): AbsentInformationResponse => ({
  name: 'Agus Wahid, S.E.',
  nup: '19960633',
  department: 'Layanan Pelanggan',
  office: 'Pusat',
  position: 'Asmen',
  emp_photo,
  absent_status: 'Belum Absen',
  absent_lembur_status: 'Belum Absen',
  color_status: '219653',
  is_absen_in: 0,
  is_absen_out: 0,
  is_absen_lembur_in: 0,
  is_absen_lembur_out: 0,
  inpresent: '00:00:00',
  outpresent: '00:00:00',
  inphoto: '',
  outphoto: '',
});

describe('AkunPage absent-information photo observer', () => {
  beforeEach(() => {
    useAttendanceStore.getState().reset();
    useAuthStore.setState({
      token: 'test-token',
      user: {
        emp_id: 14,
        name: 'Agus Wahid, S.E.',
        nup: '19960633',
        emp_photo: 'https://stale-login-cache.example.com/old.jpg',
      },
      mustChangePassword: false,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAttendanceStore.getState().reset();
    useAuthStore.getState().logout();
  });

  it('always sources emp_photo from absent-information and reacts via watcher when photo changes', async () => {
    const fetchMock = vi
      .spyOn(attendanceService, 'fetchAbsentInformation')
      .mockResolvedValueOnce(
        makeInfo('https://kahuripan.erpsystempdam.com/kepegawaian-v2/public/Load/image/pegawai/14.jpg')
      )
      .mockResolvedValueOnce(
        makeInfo('https://kahuripan.erpsystempdam.com/kepegawaian-v2/public/Load/image/pegawai/14.jpg')
      );

    const { getByAltText } = render(
      <MemoryRouter>
        <AkunPage />
      </MemoryRouter>
    );

    // Must ignore stale login user.emp_photo and show absent-information photo once resolved
    await waitFor(() => {
      const img = getByAltText('Foto Pegawai') as HTMLImageElement;
      expect(img.getAttribute('src')).toBe(
        'https://kahuripan.erpsystempdam.com/kepegawaian-v2/public/Load/image/pegawai/14.jpg?v=1'
      );
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Simulate photo update on server observed via refreshInfoOnly()
    await act(async () => {
      await useAttendanceStore.getState().refreshInfoOnly();
    });

    await waitFor(() => {
      const img = getByAltText('Foto Pegawai') as HTMLImageElement;
      expect(img.getAttribute('src')).toBe(
        'https://kahuripan.erpsystempdam.com/kepegawaian-v2/public/Load/image/pegawai/14.jpg?v=2'
      );
    });

    // Verify graceful fallback from ?v=2 -> raw URL -> default SVG avatar if image fails to load
    const imgEl = getByAltText('Foto Pegawai') as HTMLImageElement;
    fireEvent.error(imgEl);
    expect(imgEl.getAttribute('src')).toBe(
      'https://kahuripan.erpsystempdam.com/kepegawaian-v2/public/Load/image/pegawai/14.jpg'
    );
    fireEvent.error(imgEl);
    expect(imgEl.getAttribute('src')).toBe('/assets/ic_akun_avatar.svg');
  });
});
