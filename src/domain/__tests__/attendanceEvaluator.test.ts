import { describe, expect, it } from 'vitest';
import {
  AttendanceTodayStatus,
  checkOutEmptyText,
  deriveTodayStatus,
  evaluateAttendance,
  formatShiftInfo,
  resolveShiftOrGreeting,
} from '../attendanceEvaluator';
import { AbsensiRulesData, AbsentInformationResponse, GeoFix } from '../../types/api';

const makeGeo = (): GeoFix => ({
  latitude: -6.4797,
  longitude: 106.8249,
  accuracy: 15,
  altitude: null,
  altitudeAccuracy: null,
  heading: null,
  headingAccuracy: null,
  speed: null,
  speedAccuracy: null,
  timestamp: Date.now(),
});

const makeInfo = (overrides: Partial<AbsentInformationResponse> = {}): AbsentInformationResponse => ({
  name: 'Budi Santoso',
  nup: '12345',
  department: 'TI',
  office: 'Kantor Pusat Cibinong',
  position: 'Staff IT',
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
  ...overrides,
});

const makeRules = (overrides: Partial<AbsensiRulesData> = {}): AbsensiRulesData => ({
  is_shift: 0,
  tanggal: '2026-12-08',
  waktu_sekarang: '07:45:00',
  batas_masuk_1: '05:00:00',
  batas_masuk_2: '10:00:00',
  batas_pulang_1: '16:00:00',
  batas_pulang_2: '22:00:00',
  is_absenluar: 1,
  is_late: 0,
  is_regular_absen_blocked: 0,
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
      is_main: 1,
    },
  ],
  ...overrides,
});

describe('attendanceEvaluator', () => {
  it('formats shift info and libur cleanly', () => {
    expect(
      formatShiftInfo({
        tanggal: '2026-12-08',
        kd_shift_group: 'SHIFT_1',
        is_libur: 0,
        jam_mulai: '07:00',
        jam_selesai: '15:00',
      })
    ).toBe('Shift 1 · 07:00-15:00');

    expect(
      formatShiftInfo({
        tanggal: '2026-12-08',
        kd_shift_group: 'LIBUR',
        is_libur: 1,
      })
    ).toBe('Libur hari ini');
  });

  it('resolves greeting for non-shift and today shift badge for shift employee', () => {
    const wibMorning = new Date('2026-12-08T08:00:00+07:00');
    const nonShift = resolveShiftOrGreeting(wibMorning, makeRules({ is_shift: 0 }));
    expect(nonShift.isShiftEmployee).toBe(false);
    expect(nonShift.text).toBe('Halo, Selamat Pagi');

    const shiftRules = makeRules({
      is_shift: 1,
      shift_list: [
        {
          tanggal: '2026-12-08',
          kd_shift_group: 'SHIFT 2',
          is_libur: 0,
          jam_mulai: '15:00',
          jam_selesai: '23:00',
        },
      ],
    });
    const shiftHeader = resolveShiftOrGreeting(wibMorning, shiftRules);
    expect(shiftHeader.isShiftEmployee).toBe(true);
    expect(shiftHeader.text).toBe('Shift 2 · 15:00-23:00');
  });

  it('evaluates non-shift check-in and check-out windows accurately', () => {
    const nowInWindow = new Date('2026-12-08T07:30:00+07:00');
    const rules = makeRules();
    const today = deriveTodayStatus(makeInfo(), rules) as AttendanceTodayStatus;

    const masuk = evaluateAttendance({
      action: 'checkIn',
      now: nowInWindow,
      today,
      rules,
      geoFix: makeGeo(),
      requireTodayData: true,
    });
    expect(masuk.canSubmit).toBe(true);
    expect(masuk.buttonLabel).toBe('Presensi Masuk');

    const pulangEarly = evaluateAttendance({
      action: 'checkOut',
      now: nowInWindow,
      today,
      rules,
      geoFix: makeGeo(),
      requireTodayData: true,
    });
    expect(pulangEarly.canSubmit).toBe(false);
    expect(pulangEarly.buttonLabel).toBe('Diluar Waktu');
    expect(checkOutEmptyText(nowInWindow, today, rules)).toBe('Diluar Waktu');
  });

  it('supports Shift 3 overnight checkout even when today is libur in shift_list', () => {
    const morningAfterShift3 = new Date('2026-12-09T07:10:00+07:00');
    const rules = makeRules({
      is_shift: 1,
      tanggal: '2026-12-09',
      is_already_in: 1,
      is_already_out: 0,
      batas_masuk_1: '22:00:00',
      batas_masuk_2: '02:00:00',
      batas_pulang_1: '06:00:00',
      batas_pulang_2: '10:00:00',
      shift_list: [
        {
          tanggal: '2026-12-09',
          kd_shift_group: 'LIBUR',
          is_libur: 1,
        },
      ],
    });
    const today = deriveTodayStatus(
      makeInfo({ is_absen_in: 0, is_absen_out: 0 }),
      rules
    ) as AttendanceTodayStatus;

    expect(today.isInDone).toBe(true);
    expect(today.isOutDone).toBe(false);

    const header = resolveShiftOrGreeting(morningAfterShift3, rules);
    expect(header.text).toBe('Libur hari ini');
    expect(header.hasOpenOvernightCheckout).toBe(true);

    const checkout = evaluateAttendance({
      action: 'checkOut',
      now: morningAfterShift3,
      today,
      rules,
      geoFix: makeGeo(),
      requireTodayData: true,
    });
    expect(checkout.canSubmit).toBe(true);
    expect(checkout.buttonLabel).toBe('Presensi Pulang');
  });

  it('blocks non-shift regular attendance when is_regular_absen_blocked is 1', () => {
    const weekend = new Date('2026-12-12T08:00:00+07:00');
    const rules = makeRules({
      is_shift: 0,
      tanggal: '2026-12-12',
      is_regular_absen_blocked: 1,
      regular_absen_block_reason: 'Hari ini adalah akhir pekan (Sabtu/Minggu). Gunakan Presensi Lembur jika Anda bertugas.',
    });
    const today = deriveTodayStatus(makeInfo(), rules) as AttendanceTodayStatus;

    const checkin = evaluateAttendance({
      action: 'checkIn',
      now: weekend,
      today,
      rules,
      geoFix: makeGeo(),
      requireTodayData: true,
    });
    expect(checkin.canSubmit).toBe(false);
    expect(checkin.blockReason).toBe('blockedHolidayOrLeave');
    expect(checkin.disabledReason).toContain('akhir pekan');
  });

  it('evaluates overtime allocation and check-out dependency', () => {
    const now = new Date('2026-12-08T19:00:00+07:00');
    const rulesNoAlloc = makeRules({
      is_lembur_wajib_alokasi: 1,
      has_lembur_today: 0,
    });
    const today = deriveTodayStatus(makeInfo(), rulesNoAlloc) as AttendanceTodayStatus;

    const blockedIn = evaluateAttendance({
      action: 'overtimeIn',
      now,
      today,
      rules: rulesNoAlloc,
      geoFix: makeGeo(),
    });
    expect(blockedIn.canSubmit).toBe(false);
    expect(blockedIn.blockReason).toBe('noOvertimeAllocation');

    const rulesAlloc = makeRules({
      is_lembur_wajib_alokasi: 1,
      has_lembur_today: 1,
    });
    const allowedIn = evaluateAttendance({
      action: 'overtimeIn',
      now,
      today,
      rules: rulesAlloc,
      geoFix: makeGeo(),
    });
    expect(allowedIn.canSubmit).toBe(true);

    const blockedOut = evaluateAttendance({
      action: 'overtimeOut',
      now,
      today,
      rules: rulesAlloc,
      geoFix: makeGeo(),
    });
    expect(blockedOut.canSubmit).toBe(false);
    expect(blockedOut.blockReason).toBe('requiresOvertimeInFirst');

    const todayAfterIn = deriveTodayStatus(
      makeInfo({ is_absen_lembur_in: 1 }),
      rulesAlloc
    ) as AttendanceTodayStatus;
    const allowedOut = evaluateAttendance({
      action: 'overtimeOut',
      now,
      today: todayAfterIn,
      rules: rulesAlloc,
      geoFix: makeGeo(),
    });
    expect(allowedOut.canSubmit).toBe(true);
  });
});
