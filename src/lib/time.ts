const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_SINGKAT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const HARI_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

/**
 * Parse "HH:mm" or "HH:mm:ss" into minutes since 00:00 (0..1439).
 */
export function parseTimeToMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(':');
  if (parts.length < 2) return null;
  const hh = Number.parseInt(parts[0], 10);
  const mm = Number.parseInt(parts[1], 10);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Midnight-wrap safe check mirroring AttendanceEvaluator::_inRange in Patriot.
 * Supports normal range (e.g. 07:00 - 15:00) and overnight wrap (e.g. 22:00 - 06:00).
 */
export function isMinutesInRange(nowMinutes: number, startRaw?: string | null, endRaw?: string | null): boolean {
  const start = parseTimeToMinutes(startRaw);
  const end = parseTimeToMinutes(endRaw);
  if (start === null || end === null) return false;

  if (start <= end) {
    return nowMinutes >= start && nowMinutes <= end;
  }
  return nowMinutes >= start || nowMinutes <= end;
}

/**
 * Format "07:30:12" or "07:30" into "07:30". Returns "00:00" when empty/midnight placeholder.
 */
export function formatTimeNoSeconds(raw?: string | null): string {
  if (!raw) return '00:00';
  const cleaned = raw.trim();
  if (!cleaned) return '00:00';
  const match = cleaned.match(/(\d{1,2}):(\d{2})/);
  if (!match) return '00:00';
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function hasRealAttendanceTime(raw?: string | null): boolean {
  const formatted = formatTimeNoSeconds(raw);
  return Boolean(raw && raw.trim() && raw.trim() !== '00:00:00' && formatted !== '00:00');
}

/**
 * Get a Date object representing current Asia/Jakarta (WIB, UTC+7) wall clock using an optional server offset (ms).
 */
export function getWibComponents(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hours: number;
  minutes: number;
  seconds: number;
  isoDate: string;
  hhmm: string;
  hhmmss: string;
  capturedAtWib: string;
  indonesianDate: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const lookup = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const year = Number(lookup('year'));
  const month = Number(lookup('month'));
  const day = Number(lookup('day'));
  const rawHour = Number(lookup('hour'));
  const hours = rawHour === 24 ? 0 : rawHour;
  const minutes = Number(lookup('minute'));
  const seconds = Number(lookup('second'));

  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const weekday = utcDate.getUTCDay();

  const mmStr = String(month).padStart(2, '0');
  const ddStr = String(day).padStart(2, '0');
  const hhStr = String(hours).padStart(2, '0');
  const minStr = String(minutes).padStart(2, '0');
  const secStr = String(seconds).padStart(2, '0');

  return {
    year,
    month,
    day,
    weekday,
    hours,
    minutes,
    seconds,
    isoDate: `${year}-${mmStr}-${ddStr}`,
    hhmm: `${hhStr}:${minStr}`,
    hhmmss: `${hhStr}:${minStr}:${secStr}`,
    capturedAtWib: `${year}-${mmStr}-${ddStr} ${hhStr}:${minStr}:${secStr}`,
    indonesianDate: `${HARI_ID[weekday]}, ${ddStr} ${BULAN_ID[month - 1]} ${year}`,
  };
}

/**
 * Parse server "YYYY-MM-DD HH:mm:ss" string (WIB) and return clock offset vs local Date.now().
 */
export function computeServerClockOffsetMs(waktuSekarang?: string | null, tanggal?: string | null): number {
  if (!waktuSekarang) return 0;
  const trimmed = waktuSekarang.trim();
  const fullMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2}:\d{2})/);
  let isoString = '';
  if (fullMatch) {
    isoString = `${fullMatch[1]}T${fullMatch[2]}+07:00`;
  } else if (tanggal && /^\d{4}-\d{2}-\d{2}/.test(tanggal.trim()) && /^\d{2}:\d{2}(:\d{2})?/.test(trimmed)) {
    const timePart = trimmed.length === 5 ? `${trimmed}:00` : trimmed.slice(0, 8);
    isoString = `${tanggal.trim().slice(0, 10)}T${timePart}+07:00`;
  }
  if (!isoString) return 0;
  const serverMs = Date.parse(isoString);
  if (Number.isNaN(serverMs)) return 0;
  return serverMs - Date.now();
}

export function formatIndonesianShortDate(rawDate?: string | null): string {
  if (!rawDate) return '-';
  const match = rawDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return rawDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const dayName = HARI_ID[dt.getUTCDay()];
  return `${dayName}, ${String(day).padStart(2, '0')} ${BULAN_SINGKAT_ID[month - 1]} ${year}`;
}

export function formatPeriodYYYYMM(year: number, month: number): string {
  return `${year}${String(month).padStart(2, '0')}`;
}

export function formatMonthYearLabel(year: number, month: number): string {
  if (month === 0) {
    return `Semua Bulan ${year}`;
  }
  return `${BULAN_ID[month - 1] ?? ''} ${year}`.trim();
}
