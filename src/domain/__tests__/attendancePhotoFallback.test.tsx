// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AttendanceCard } from '../../components/AttendanceCard';
import { AttendanceDetailSheet } from '../../components/AttendanceDetailSheet';
import { ImagePreviewModal } from '../../components/ImagePreviewModal';
import { StaffAttendancePage } from '../../pages/StaffAttendancePage';
import { DEFAULT_ATTENDANCE_PHOTO } from '../../config/env';
import * as menuService from '../../services/menuService';
import {
  AttendanceEligibility,
  AttendanceTodayStatus,
  resolveShiftOrGreeting,
} from '../attendanceEvaluator';

vi.mock('@ionic/react', async () => {
  const actual = await vi.importActual<typeof import('@ionic/react')>('@ionic/react');
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen?: boolean; children?: React.ReactNode }) =>
      isOpen ? <div data-testid="ion-modal-mock">{children}</div> : null,
  };
});

const defaultShiftResolution = resolveShiftOrGreeting(
  new Date('2026-12-08T08:00:00+07:00'),
  null
);

const makeEligibility = (overrides: Partial<AttendanceEligibility> = {}): AttendanceEligibility => ({
  action: 'checkIn',
  method: 'ABSEN',
  type: '1',
  canSubmit: true,
  isDone: false,
  buttonLabel: 'Presensi Masuk',
  disabledReason: '',
  ...overrides,
});

const makeTodayStatus = (overrides: Partial<AttendanceTodayStatus> = {}): AttendanceTodayStatus => ({
  absentStatus: 'Belum Absen',
  absentLemburStatus: 'Belum Absen',
  colorStatus: '219653',
  isInDone: false,
  isOutDone: false,
  isOvertimeInDone: false,
  isOvertimeOutDone: false,
  inpresent: '00:00:00',
  outpresent: '00:00:00',
  inphoto: '',
  outphoto: '',
  isAbsenInRaw: 0,
  isAbsenOutRaw: 0,
  ...overrides,
});

describe('Attendance Photo Fallback (/assets/person-circle-outline.png)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps pre-attendance SVG illustrations in AttendanceCard when user has not clocked in', () => {
    const { getByAltText, queryByAltText } = render(
      <AttendanceCard
        indonesianDate="Selasa, 8 Des 2026"
        hhmm="07:45"
        todayStatus={makeTodayStatus()}
        rules={null}
        shiftResolution={defaultShiftResolution}
        geoFix={null}
        locationEval={null}
        geoError={null}
        checkInElig={makeEligibility({ action: 'checkIn', isDone: false })}
        checkOutElig={makeEligibility({ action: 'checkOut', type: '0', buttonLabel: 'Presensi Pulang', isDone: false })}
        checkOutEmptyLabel="Belum Presensi"
        onActionClick={vi.fn()}
        onPreviewPhoto={vi.fn()}
        onRetryLocation={vi.fn()}
      />
    );

    const masukImg = getByAltText('Belum Presensi Masuk') as HTMLImageElement;
    const keluarImg = getByAltText('Belum Presensi Pulang') as HTMLImageElement;
    expect(masukImg.getAttribute('src')).toBe('/assets/ic_absen_masuk.svg');
    expect(keluarImg.getAttribute('src')).toBe('/assets/ic_absen_keluar.svg');
    expect(queryByAltText('Foto Presensi Masuk')).toBeNull();
  });

  it('uses person-circle-outline.png when already clocked in but photo column is null/empty or broken on load', () => {
    const onPreviewPhoto = vi.fn();
    const { getByAltText } = render(
      <AttendanceCard
        indonesianDate="Selasa, 8 Des 2026"
        hhmm="16:30"
        todayStatus={makeTodayStatus({
          isInDone: true,
          isOutDone: true,
          inpresent: '08:01:00',
          outpresent: '16:30:00',
          inphoto: 'null',
          outphoto: 'https://cdn.example.com/broken-out.jpg',
        })}
        rules={null}
        shiftResolution={defaultShiftResolution}
        geoFix={null}
        locationEval={null}
        geoError={null}
        checkInElig={makeEligibility({ action: 'checkIn', isDone: true })}
        checkOutElig={makeEligibility({ action: 'checkOut', type: '0', buttonLabel: 'Presensi Pulang', isDone: true })}
        checkOutEmptyLabel="Belum Presensi"
        onActionClick={vi.fn()}
        onPreviewPhoto={onPreviewPhoto}
        onRetryLocation={vi.fn()}
      />
    );

    const inImg = getByAltText('Foto Presensi Masuk') as HTMLImageElement;
    expect(inImg.getAttribute('src')).toBe(DEFAULT_ATTENDANCE_PHOTO);

    const outImg = getByAltText('Foto Presensi Pulang') as HTMLImageElement;
    expect(outImg.getAttribute('src')).toBe('https://cdn.example.com/broken-out.jpg');

    // Simulate broken remote image response
    fireEvent.error(outImg);
    expect(outImg.getAttribute('src')).toBe(DEFAULT_ATTENDANCE_PHOTO);

    // Clicking fallback photo should not open zoom modal
    fireEvent.click(outImg);
    expect(onPreviewPhoto).not.toHaveBeenCalled();
  });

  it('uses person-circle-outline.png in AttendanceDetailSheet for missing and broken history photos', () => {
    const { getByAltText } = render(
      <AttendanceDetailSheet
        detail={{
          kind: 'ABSEN',
          item: {
            date: '08 Des 2026',
            status: 'Hadir',
            inpresent: '08:00:00',
            outpresent: '17:00:00',
            inphoto: '',
            outphoto: 'https://cdn.example.com/broken-history.jpg',
            color: '219653',
          },
        }}
        onDismiss={vi.fn()}
        onPreviewPhoto={vi.fn()}
      />
    );

    const inImg = getByAltText('Foto Masuk') as HTMLImageElement;
    expect(inImg.getAttribute('src')).toBe(DEFAULT_ATTENDANCE_PHOTO);

    const outImg = getByAltText('Foto Pulang') as HTMLImageElement;
    expect(outImg.getAttribute('src')).toBe('https://cdn.example.com/broken-history.jpg');

    fireEvent.error(outImg);
    expect(outImg.getAttribute('src')).toBe(DEFAULT_ATTENDANCE_PHOTO);
  });

  it('uses person-circle-outline.png in StaffAttendancePage detail modal for missing and broken photos', async () => {
    vi.spyOn(menuService, 'fetchStaffAttendance').mockResolvedValue([
      {
        name: 'Budi Santoso',
        nup: '12345',
        occupation: 'Staf IT',
        date: '08 Des 2026',
        status: 'Hadir',
        inpresent: '08:00:00',
        outpresent: '17:00:00',
        inphoto: '',
        outphoto: 'https://cdn.example.com/broken-staff.jpg',
        color: '219653',
        detail_items: [{ label: 'Status', value: 'Hadir' }],
      },
    ]);

    const { getByText, getByAltText } = render(
      <MemoryRouter>
        <StaffAttendancePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getByText('Budi Santoso')).toBeTruthy();
    });

    fireEvent.click(getByText('Budi Santoso'));

    await waitFor(() => {
      expect(getByAltText('Foto Masuk')).toBeTruthy();
      expect(getByAltText('Foto Pulang')).toBeTruthy();
    });

    expect((getByAltText('Foto Masuk') as HTMLImageElement).getAttribute('src')).toBe(
      DEFAULT_ATTENDANCE_PHOTO
    );

    const outImg = getByAltText('Foto Pulang') as HTMLImageElement;
    expect(outImg.getAttribute('src')).toBe('https://cdn.example.com/broken-staff.jpg');
    fireEvent.error(outImg);
    expect(outImg.getAttribute('src')).toBe(DEFAULT_ATTENDANCE_PHOTO);
  });

  it('falls back to person-circle-outline.png inside ImagePreviewModal when full preview image errors', () => {
    const { getByAltText } = render(
      <ImagePreviewModal
        isOpen
        imageUrl="https://cdn.example.com/corrupt-zoom.jpg"
        title="Foto Presensi Masuk"
        onDismiss={vi.fn()}
      />
    );

    const zoomImg = getByAltText('Foto Presensi Masuk') as HTMLImageElement;
    expect(zoomImg.getAttribute('src')).toBe('https://cdn.example.com/corrupt-zoom.jpg');

    fireEvent.error(zoomImg);
    expect(zoomImg.getAttribute('src')).toBe(DEFAULT_ATTENDANCE_PHOTO);
  });
});
