// @vitest-environment jsdom
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeroHeader } from '../../components/HeroHeader';
import { AttendanceCard } from '../../components/AttendanceCard';
import { WelcomePage } from '../../pages/WelcomePage';
import { evaluateGeofence } from '../../lib/geo';
import {
  AttendanceTodayStatus,
  evaluateAttendance,
  resolveShiftOrGreeting,
} from '../attendanceEvaluator';
import { AbsensiRulesData, GeoFix } from '../../types/api';

describe('UI Components - Shift Banner and Patriot Parity without Apel/Istirahat', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders employee shift schedule badge in HeroHeader when is_shift = 1', () => {
    const now = new Date('2026-12-08T08:00:00+07:00');
    const rules: AbsensiRulesData = {
      is_shift: 1,
      tanggal: '2026-12-08',
      is_absenluar: 1,
      is_already_in: 0,
      is_already_out: 0,
      is_already_lembur_in: 0,
      is_already_lembur_out: 0,
      locations: [],
      shift_list: [
        {
          tanggal: '2026-12-08',
          kd_shift_group: 'SHIFT_2',
          is_libur: 0,
          jam_mulai: '15:00',
          jam_selesai: '23:00',
        },
      ],
    };

    const shiftResolution = resolveShiftOrGreeting(now, rules);
    const { getByText } = render(
      <HeroHeader
        employeeName="Ahmad Fauzi"
        position="Operator IPA"
        department="Produksi"
        office="IPA Cibinong"
        shiftResolution={shiftResolution}
        onOpenShiftModal={vi.fn()}
      />
    );

    expect(getByText('Ahmad Fauzi')).toBeTruthy();
    expect(getByText('Shift 2 · 15:00-23:00')).toBeTruthy();
    expect(getByText('Jadwal')).toBeTruthy();
    expect(getByText('Operator IPA Produksi')).toBeTruthy();
  });

  it('renders only Masuk and Pulang in AttendanceCard (no Apel and no Istirahat)', () => {
    const now = new Date('2026-12-08T07:45:00+07:00');
    const rules: AbsensiRulesData = {
      is_shift: 0,
      tanggal: '2026-12-08',
      batas_masuk_1: '05:00:00',
      batas_masuk_2: '10:00:00',
      batas_pulang_1: '16:00:00',
      batas_pulang_2: '22:00:00',
      is_absenluar: 1,
      is_already_in: 0,
      is_already_out: 0,
      is_already_lembur_in: 0,
      is_already_lembur_out: 0,
      locations: [
        {
          off_id: 1,
          off_name: 'Kantor Pusat',
          latitude: -6.4797,
          longitude: 106.8249,
          radius: 100,
        },
      ],
    };
    const today: AttendanceTodayStatus = {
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
    };
    const geoFix: GeoFix = {
      latitude: -6.4797,
      longitude: 106.8249,
      accuracy: 10,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      headingAccuracy: null,
      speed: null,
      speedAccuracy: null,
      timestamp: Date.now(),
    };

    const checkInElig = evaluateAttendance({
      action: 'checkIn',
      now,
      today,
      rules,
      geoFix,
      requireTodayData: true,
    });
    const checkOutElig = evaluateAttendance({
      action: 'checkOut',
      now,
      today,
      rules,
      geoFix,
      requireTodayData: true,
    });

    const { container, getAllByText, getByText } = render(
      <AttendanceCard
        indonesianDate="Selasa, 08 Desember 2026"
        hhmm="07:45"
        todayStatus={today}
        rules={rules}
        shiftResolution={resolveShiftOrGreeting(now, rules)}
        geoFix={geoFix}
        locationEval={evaluateGeofence(geoFix.latitude, geoFix.longitude, rules.locations)}
        geoError={null}
        checkInElig={checkInElig}
        checkOutElig={checkOutElig}
        checkOutEmptyLabel="Diluar Waktu"
        onActionClick={vi.fn()}
        onPreviewPhoto={vi.fn()}
        onRetryLocation={vi.fn()}
      />
    );

    expect(getByText('Presensi Masuk')).toBeTruthy();
    expect(getByText('05:00 - 10:00 WIB')).toBeTruthy();
    expect(getByText('16:00 - 22:00 WIB')).toBeTruthy();
    expect(getAllByText('Diluar Waktu').length).toBeGreaterThanOrEqual(1);
    const text = container.textContent || '';
    expect(text).not.toContain('Jadwal & Batas Absen Hari Ini');
    expect(text).not.toContain('Hari ini dapat absen masuk pukul');
    expect(text.toLowerCase()).not.toContain('apel');
    expect(text.toLowerCase()).not.toContain('istirahat');
  });

  it('displays shift name and work hours inside AttendanceCard for shift employees', () => {
    const now = new Date('2026-12-08T15:10:00+07:00');
    const rules: AbsensiRulesData = {
      is_shift: 1,
      tanggal: '2026-12-08',
      batas_masuk_1: '13:00:00',
      batas_masuk_2: '17:00:00',
      batas_pulang_1: '22:00:00',
      batas_pulang_2: '01:00:00',
      is_absenluar: 1,
      is_already_in: 0,
      is_already_out: 0,
      is_already_lembur_in: 0,
      is_already_lembur_out: 0,
      locations: [],
      shift_list: [
        {
          tanggal: '2026-12-08',
          kd_shift_group: 'SHIFT_2',
          is_libur: 0,
          jam_mulai: '15:00',
          jam_selesai: '23:00',
        },
      ],
    };
    const today: AttendanceTodayStatus = {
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
    };

    const { container, getByText } = render(
      <AttendanceCard
        indonesianDate="Selasa, 08 Desember 2026"
        hhmm="15:10"
        todayStatus={today}
        rules={rules}
        shiftResolution={resolveShiftOrGreeting(now, rules)}
        geoFix={null}
        locationEval={null}
        geoError={null}
        checkInElig={evaluateAttendance({
          action: 'checkIn',
          now,
          today,
          rules,
          geoFix: null,
        })}
        checkOutElig={evaluateAttendance({
          action: 'checkOut',
          now,
          today,
          rules,
          geoFix: null,
        })}
        checkOutEmptyLabel="Diluar Waktu"
        onActionClick={vi.fn()}
        onPreviewPhoto={vi.fn()}
        onRetryLocation={vi.fn()}
        onOpenShiftModal={vi.fn()}
      />
    );

    expect(container.textContent).toContain('Shift 2 (15:00 - 23:00 WIB)');
    expect(getByText('Lihat Jadwal')).toBeTruthy();
    expect(getByText('13:00 - 17:00 WIB')).toBeTruthy();
    expect(getByText('22:00 - 01:00 WIB')).toBeTruthy();
  });

  it('renders WelcomePage cleanly at root base URL /', () => {
    const { getByText } = render(
      <MemoryRouter initialEntries={['/']}>
        <Route exact path="/" component={WelcomePage} />
      </MemoryRouter>
    );

    expect(getByText('Selamat Datang di aplikasi Presensi SITAMPAN')).toBeTruthy();
    expect(getByText('Silahkan masuk untuk menggunakan aplikasi presensi.')).toBeTruthy();
    expect(getByText('Masuk')).toBeTruthy();
  });
});
