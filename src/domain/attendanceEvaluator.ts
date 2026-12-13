import {
  AbsensiRulesData,
  AbsentInformationResponse,
  AttendanceMethod,
  AttendanceTypeCode,
  GeoFix,
  ShiftItem,
} from '../types/api';
import {
  getWibComponents,
  parseTimeToMinutes,
} from '../lib/time';

export type UIAttendanceAction =
  | 'checkIn'
  | 'checkOut'
  | 'overtimeIn'
  | 'overtimeOut';

export type AttendanceBlockReason =
  | 'alreadyDone'
  | 'loading'
  | 'refreshing'
  | 'waitingLocation'
  | 'blockedHolidayOrLeave'
  | 'outOfWindow'
  | 'noOvertimeAllocation'
  | 'requiresOvertimeInFirst';

export interface AttendanceTodayStatus {
  absentStatus: string;
  absentLemburStatus: string;
  colorStatus: string;
  isInDone: boolean;
  isOutDone: boolean;
  isOvertimeInDone: boolean;
  isOvertimeOutDone: boolean;
  inpresent: string;
  outpresent: string;
  inphoto: string;
  outphoto: string;
  isAbsenInRaw: number;
  isAbsenOutRaw: number;
  isRejected?: boolean;
  catatanVerifikasi?: string | null;
  isRejectedLembur?: boolean;
  catatanVerifikasiLembur?: string | null;
}

export interface AttendanceEligibility {
  action: UIAttendanceAction;
  method: AttendanceMethod;
  type: AttendanceTypeCode;
  canSubmit: boolean;
  isDone: boolean;
  buttonLabel: string;
  blockReason?: AttendanceBlockReason;
  disabledReason: string;
}

export function getActionMeta(action: UIAttendanceAction): {
  method: AttendanceMethod;
  type: AttendanceTypeCode;
  checkLate: boolean;
  label: string;
} {
  switch (action) {
    case 'checkIn':
      return { method: 'ABSEN', type: '1', checkLate: true, label: 'Presensi Masuk' };
    case 'checkOut':
      return { method: 'ABSEN', type: '0', checkLate: false, label: 'Presensi Pulang' };
    case 'overtimeIn':
      return { method: 'LEMBUR', type: '1', checkLate: false, label: 'Presensi Masuk' };
    case 'overtimeOut':
      return { method: 'LEMBUR', type: '0', checkLate: false, label: 'Presensi Pulang' };
  }
}

export function deriveTodayStatus(
  info: AbsentInformationResponse | null,
  rules: AbsensiRulesData | null
): AttendanceTodayStatus | null {
  if (!info && !rules) return null;

  const isInDone = Boolean(
    (info?.is_absen_in ?? 0) === 1 || (rules?.is_already_in ?? 0) === 1
  );
  const isOutDone = Boolean(
    (info?.is_absen_out ?? 0) === 1 || (rules?.is_already_out ?? 0) === 1
  );
  const isOvertimeInDone = Boolean(
    (info?.is_absen_lembur_in ?? 0) === 1 || (rules?.is_already_lembur_in ?? 0) === 1
  );
  const isOvertimeOutDone = Boolean(
    (info?.is_absen_lembur_out ?? 0) === 1 || (rules?.is_already_lembur_out ?? 0) === 1
  );

  return {
    absentStatus: info?.absent_status ?? 'Belum Presensi',
    absentLemburStatus: info?.absent_lembur_status ?? 'Belum Presensi',
    colorStatus: info?.color_status ?? '219653',
    isInDone,
    isOutDone,
    isOvertimeInDone,
    isOvertimeOutDone,
    inpresent: info?.inpresent ?? '00:00:00',
    outpresent: info?.outpresent ?? '00:00:00',
    inphoto: info?.inphoto ?? '',
    outphoto: info?.outphoto ?? '',
    isAbsenInRaw: isInDone ? 1 : 0,
    isAbsenOutRaw: isOutDone ? 1 : 0,
    isRejected: Number(info?.is_rejected ?? 0) === 1,
    catatanVerifikasi: info?.catatan_verifikasi ?? null,
    isRejectedLembur: Number(info?.is_rejected_lembur ?? 0) === 1,
    catatanVerifikasiLembur: info?.catatan_verifikasi_lembur ?? null,
  };
}

/**
 * Checks HH:mm(:ss) range with seconds precision & midnight-wrap support (22:00 - 06:00).
 */
export function isWibTimeInRange(
  hours: number,
  minutes: number,
  seconds: number,
  startRaw?: string | null,
  endRaw?: string | null
): boolean {
  const parseHMS = (raw?: string | null): number | null => {
    if (!raw) return null;
    const parts = raw.trim().split(':');
    if (parts.length < 2) return null;
    const h = Number.parseInt(parts[0], 10);
    const m = Number.parseInt(parts[1], 10);
    const s = parts.length > 2 ? Number.parseInt(parts[2].split('.')[0], 10) : 0;
    if (Number.isNaN(h) || Number.isNaN(m) || Number.isNaN(s)) return null;
    return h * 3600 + m * 60 + s;
  };

  const startSec = parseHMS(startRaw);
  const endSec = parseHMS(endRaw);
  if (startSec === null || endSec === null) return false;

  const nowSec = hours * 3600 + minutes * 60 + seconds;
  if (startSec <= endSec) {
    return nowSec >= startSec && nowSec <= endSec;
  }
  return nowSec >= startSec || nowSec <= endSec;
}

export function getShiftOnDate(
  rules: AbsensiRulesData | null | undefined,
  isoDate: string
): ShiftItem | null {
  if (!rules?.shift_list?.length) return null;
  return (
    rules.shift_list.find((item) => item.tanggal?.slice(0, 10) === isoDate.slice(0, 10)) ?? null
  );
}

export function formatShiftName(rawGroup?: string | null, isLibur?: number): string {
  if (Number(isLibur ?? 0) === 1) {
    return 'Libur hari ini';
  }
  const raw = (rawGroup ?? '').replace(/_/g, ' ').trim();
  if (!raw) return 'Shift';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

export function formatTimeRangeWib(startRaw?: string | null, endRaw?: string | null): string | null {
  const s = startRaw?.trim() ? startRaw.trim().slice(0, 5) : '';
  const e = endRaw?.trim() ? endRaw.trim().slice(0, 5) : '';
  if (!s || !e) return null;
  return `${s} - ${e} WIB`;
}

/**
 * Formats e.g. "Shift 1 · 07:00-15:00", or "Libur hari ini" when is_libur === 1.
 */
export function formatShiftInfo(item: ShiftItem): string {
  if (Number(item.is_libur ?? 0) === 1) {
    return 'Libur hari ini';
  }
  const name = formatShiftName(item.kd_shift_group, item.is_libur);
  const start = item.jam_mulai?.trim() ? item.jam_mulai.trim().slice(0, 5) : '';
  const end = item.jam_selesai?.trim() ? item.jam_selesai.trim().slice(0, 5) : '';
  if (!start || !end) return name;
  return `${name} · ${start}-${end}`;
}

export function greetingMessageForHour(hour: number): string {
  if (hour >= 5 && hour <= 10) return 'Halo, Selamat Pagi';
  if (hour >= 11 && hour <= 14) return 'Halo, Selamat Siang';
  if (hour >= 15 && hour <= 17) return 'Halo, Selamat Sore';
  return 'Halo, Selamat Malam';
}

export interface HeaderShiftResolution {
  text: string;
  greetingText: string;
  isShiftEmployee: boolean;
  isKnownScheduleType: boolean;
  categoryLabel: 'Shift' | 'Non-Shift' | 'Memuat...';
  shiftName: string | null;
  shiftWorkHours: string | null;
  entryWindow: string | null;
  exitWindow: string | null;
  isEntryOpenNow: boolean;
  isExitOpenNow: boolean;
  isLiburToday: boolean;
  todayShift: ShiftItem | null;
  hasOpenOvernightCheckout: boolean;
}

/**
 * Resolves the hero header & schedule summary:
 * identifies Shift vs Non-Shift, shift name & work hours, plus entry/exit attendance windows.
 */
export function resolveShiftOrGreeting(
  nowDate: Date,
  rules: AbsensiRulesData | null | undefined
): HeaderShiftResolution {
  const wib = getWibComponents(nowDate);
  const greetingText = greetingMessageForHour(wib.hours);
  const isKnownScheduleType = Boolean(rules);
  const isShiftEmployee = Number(rules?.is_shift ?? 0) === 1;
  const isBlocked = Number(rules?.is_regular_absen_blocked ?? 0) === 1;
  const hasOpenOvernightCheckout = Boolean(
    isShiftEmployee &&
      Number(rules?.is_already_in ?? 0) === 1 &&
      Number(rules?.is_already_out ?? 0) === 0
  );

  const entryWindow = !isBlocked ? formatTimeRangeWib(rules?.batas_masuk_1, rules?.batas_masuk_2) : null;
  const exitWindow = !isBlocked ? formatTimeRangeWib(rules?.batas_pulang_1, rules?.batas_pulang_2) : null;
  const isEntryOpenNow = Boolean(
    !isBlocked &&
      rules &&
      isWibTimeInRange(wib.hours, wib.minutes, wib.seconds, rules.batas_masuk_1, rules.batas_masuk_2)
  );
  const isExitOpenNow = Boolean(
    !isBlocked &&
      rules &&
      isWibTimeInRange(wib.hours, wib.minutes, wib.seconds, rules.batas_pulang_1, rules.batas_pulang_2)
  );

  if (isShiftEmployee && rules) {
    const todayShift = getShiftOnDate(rules, wib.isoDate);
    if (todayShift) {
      const isLibur = Number(todayShift.is_libur ?? 0) === 1;
      return {
        text: formatShiftInfo(todayShift),
        greetingText,
        isShiftEmployee: true,
        isKnownScheduleType: true,
        categoryLabel: 'Shift',
        shiftName: formatShiftName(todayShift.kd_shift_group, todayShift.is_libur),
        shiftWorkHours: isLibur ? null : formatTimeRangeWib(todayShift.jam_mulai, todayShift.jam_selesai),
        entryWindow:
          entryWindow ??
          (!isLibur ? formatTimeRangeWib(todayShift.batas_masuk_1, todayShift.batas_masuk_2) : null),
        exitWindow:
          exitWindow ??
          (!isLibur ? formatTimeRangeWib(todayShift.batas_pulang_1, todayShift.batas_pulang_2) : null),
        isEntryOpenNow,
        isExitOpenNow,
        isLiburToday: isLibur,
        todayShift,
        hasOpenOvernightCheckout,
      };
    }
    if (Number(rules.is_libur ?? 0) === 1) {
      return {
        text: 'Libur hari ini',
        greetingText,
        isShiftEmployee: true,
        isKnownScheduleType: true,
        categoryLabel: 'Shift',
        shiftName: 'Libur hari ini',
        shiftWorkHours: null,
        entryWindow,
        exitWindow,
        isEntryOpenNow,
        isExitOpenNow,
        isLiburToday: true,
        todayShift: null,
        hasOpenOvernightCheckout,
      };
    }
    const shiftLabel = rules.emp_group?.trim() || 'Jadwal Shift Aktif';
    return {
      text: shiftLabel,
      greetingText,
      isShiftEmployee: true,
      isKnownScheduleType: true,
      categoryLabel: 'Shift',
      shiftName: shiftLabel,
      shiftWorkHours: null,
      entryWindow,
      exitWindow,
      isEntryOpenNow,
      isExitOpenNow,
      isLiburToday: false,
      todayShift: null,
      hasOpenOvernightCheckout,
    };
  }

  return {
    text: greetingText,
    greetingText,
    isShiftEmployee: false,
    isKnownScheduleType,
    categoryLabel: isKnownScheduleType ? 'Non-Shift' : 'Memuat...',
    shiftName: isKnownScheduleType ? 'Non-Shift (Reguler)' : null,
    shiftWorkHours: null,
    entryWindow,
    exitWindow,
    isEntryOpenNow,
    isExitOpenNow,
    isLiburToday: Number(rules?.is_libur ?? 0) === 1,
    todayShift: null,
    hasOpenOvernightCheckout: false,
  };
}

export function canUseDailyButton(
  nowDate: Date,
  rules: AbsensiRulesData | null | undefined,
  isMasuk: boolean,
  absentInformationFlag?: number
): boolean {
  if (!rules) return false;
  const wib = getWibComponents(nowDate);
  if (rules.tanggal && rules.tanggal.slice(0, 10) !== wib.isoDate) {
    return false;
  }
  if ((absentInformationFlag ?? 0) !== 0) {
    return false;
  }
  if (Number(rules.is_regular_absen_blocked ?? 0) === 1) {
    return false;
  }
  const start = isMasuk ? rules.batas_masuk_1 : rules.batas_pulang_1;
  const end = isMasuk ? rules.batas_masuk_2 : rules.batas_pulang_2;
  return isWibTimeInRange(wib.hours, wib.minutes, wib.seconds, start, end);
}

export function getDailyDisabledMessage(
  rules: AbsensiRulesData | null | undefined,
  isMasuk: boolean
): string {
  if (!rules) return 'Memuat aturan presensi...';
  if (Number(rules.is_regular_absen_blocked ?? 0) === 1 && rules.regular_absen_block_reason?.trim()) {
    return rules.regular_absen_block_reason.trim();
  }
  const msg = isMasuk ? rules.message_absen_in : rules.message_absen_out;
  if (msg && msg.trim()) return msg.trim();
  return 'Diluar Waktu';
}

export function checkOutEmptyText(
  nowDate: Date,
  today: AttendanceTodayStatus | null,
  rules: AbsensiRulesData | null
): string {
  if (!rules) return 'Belum Presensi';
  const canPulang = canUseDailyButton(nowDate, rules, false, today?.isAbsenOutRaw);
  return canPulang ? 'Belum Presensi' : 'Diluar Waktu';
}

export function evaluateAttendance(params: {
  action: UIAttendanceAction;
  now: Date;
  today: AttendanceTodayStatus | null;
  rules: AbsensiRulesData | null;
  geoFix: GeoFix | null;
  isLoading?: boolean;
  isRefreshing?: boolean;
  requireTodayData?: boolean;
}): AttendanceEligibility {
  const {
    action,
    now,
    today,
    rules,
    geoFix,
    isLoading = false,
    isRefreshing = false,
    requireTodayData = false,
  } = params;

  const meta = getActionMeta(action);

  if (action === 'checkIn' || action === 'checkOut') {
    const isMasuk = action === 'checkIn';
    const isDone = Boolean(today && (isMasuk ? today.isInDone : today.isOutDone));

    if (isDone) {
      return {
        action,
        method: meta.method,
        type: meta.type,
        canSubmit: false,
        isDone: true,
        blockReason: 'alreadyDone',
        buttonLabel: 'Sudah Presensi',
        disabledReason: `Anda sudah melakukan presensi ${isMasuk ? 'masuk' : 'pulang'} hari ini.`,
      };
    }

    if (!geoFix) {
      return {
        action,
        method: meta.method,
        type: meta.type,
        canSubmit: false,
        isDone: false,
        blockReason: 'waitingLocation',
        buttonLabel: 'Menunggu Lokasi',
        disabledReason: 'Lokasi GPS belum ditemukan. Pastikan GPS aktif dan izinkan akses lokasi browser.',
      };
    }

    if (isRefreshing) {
      return {
        action,
        method: meta.method,
        type: meta.type,
        canSubmit: false,
        isDone: false,
        blockReason: 'refreshing',
        buttonLabel: 'Memperbarui...',
        disabledReason: 'Memperbarui status presensi...',
      };
    }

    if (isLoading || (requireTodayData && !today) || !rules) {
      return {
        action,
        method: meta.method,
        type: meta.type,
        canSubmit: false,
        isDone: false,
        blockReason: 'loading',
        buttonLabel: 'Memuat...',
        disabledReason: 'Sedang memuat data presensi. Mohon tunggu sebentar.',
      };
    }

    if (Number(rules.is_regular_absen_blocked ?? 0) === 1) {
      const reason =
        rules.regular_absen_block_reason?.trim() ||
        getDailyDisabledMessage(rules, isMasuk);
      return {
        action,
        method: meta.method,
        type: meta.type,
        canSubmit: false,
        isDone: false,
        blockReason: 'blockedHolidayOrLeave',
        buttonLabel: 'Libur / Tidak Jadwal',
        disabledReason: reason,
      };
    }

    const infoFlag = isMasuk ? today?.isAbsenInRaw : today?.isAbsenOutRaw;
    const inWindow = canUseDailyButton(now, rules, isMasuk, infoFlag);
    if (!inWindow) {
      return {
        action,
        method: meta.method,
        type: meta.type,
        canSubmit: false,
        isDone: false,
        blockReason: 'outOfWindow',
        buttonLabel: 'Diluar Waktu',
        disabledReason: getDailyDisabledMessage(rules, isMasuk),
      };
    }

    return {
      action,
      method: meta.method,
      type: meta.type,
      canSubmit: true,
      isDone: false,
      buttonLabel: meta.label,
      disabledReason: '',
    };
  }

  // OVERTIME (LEMBUR)
  const isMasuk = action === 'overtimeIn';
  const isInDone = Boolean(today?.isOvertimeInDone);
  const isOutDone = Boolean(today?.isOvertimeOutDone);
  const isDone = isMasuk ? isInDone : isOutDone;
  const label = isMasuk
    ? isDone
      ? 'Sudah Presensi Masuk'
      : 'Presensi Masuk'
    : isDone
      ? 'Sudah Presensi Pulang'
      : 'Presensi Pulang';

  if (isDone) {
    return {
      action,
      method: 'LEMBUR',
      type: meta.type,
      canSubmit: false,
      isDone: true,
      blockReason: 'alreadyDone',
      buttonLabel: label,
      disabledReason: `Anda sudah presensi ${isMasuk ? 'masuk' : 'pulang'} lembur hari ini.`,
    };
  }

  if (!isMasuk && !isInDone) {
    return {
      action,
      method: 'LEMBUR',
      type: '0',
      canSubmit: false,
      isDone: false,
      blockReason: 'requiresOvertimeInFirst',
      buttonLabel: label,
      disabledReason: 'Presensi pulang lembur baru bisa dilakukan setelah presensi masuk lembur.',
    };
  }

  if (isRefreshing) {
    return {
      action,
      method: 'LEMBUR',
      type: meta.type,
      canSubmit: false,
      isDone: false,
      blockReason: 'refreshing',
      buttonLabel: label,
      disabledReason: 'Memperbarui status presensi...',
    };
  }

  if (isLoading || !today || !rules) {
    return {
      action,
      method: 'LEMBUR',
      type: meta.type,
      canSubmit: false,
      isDone: false,
      blockReason: 'loading',
      buttonLabel: label,
      disabledReason: 'Data presensi belum siap, silakan refresh halaman.',
    };
  }

  if (!geoFix) {
    return {
      action,
      method: 'LEMBUR',
      type: meta.type,
      canSubmit: false,
      isDone: false,
      blockReason: 'waitingLocation',
      buttonLabel: label,
      disabledReason: 'Lokasi GPS belum ditemukan. Pastikan GPS aktif dan tunggu beberapa detik.',
    };
  }

  const wajibAlokasi = Number(rules.is_lembur_wajib_alokasi ?? 0) === 1;
  const hasLembur = Number(rules.has_lembur_today ?? 0) === 1;
  if (isMasuk && wajibAlokasi && !hasLembur) {
    return {
      action,
      method: 'LEMBUR',
      type: '1',
      canSubmit: false,
      isDone: false,
      blockReason: 'noOvertimeAllocation',
      buttonLabel: label,
      disabledReason: 'Anda tidak memiliki alokasi jadwal lembur hari ini.',
    };
  }

  return {
    action,
    method: 'LEMBUR',
    type: meta.type,
    canSubmit: true,
    isDone: false,
    buttonLabel: label,
    disabledReason: '',
  };
}

export function formatShiftWindowSummary(item: ShiftItem | null): string {
  if (!item) return '-';
  if (Number(item.is_libur ?? 0) === 1) return 'Libur';
  const start = item.jam_mulai?.slice(0, 5) ?? '';
  const end = item.jam_selesai?.slice(0, 5) ?? '';
  if (start && end) return `${start} - ${end}`;
  const m1 = item.batas_masuk_1?.slice(0, 5);
  const p2 = item.batas_pulang_2?.slice(0, 5);
  if (m1 && p2) return `${m1} - ${p2}`;
  return '-';
}

export function parseMinTimeMinutes(raw?: string | null): number | null {
  return parseTimeToMinutes(raw);
}
