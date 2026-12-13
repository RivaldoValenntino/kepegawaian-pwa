export type AttendanceBadgeTone = 'approved' | 'pending' | 'rejected' | 'danger' | 'neutral';

export interface AttendanceStatusBadgeVisual {
  label: string;
  background: string;
  color: string;
  tone: AttendanceBadgeTone;
  isRejected: boolean;
  isPendingVerification: boolean;
}

export function resolveAttendanceStatusBadge(params: {
  status?: string | null;
  color?: string | null;
  isApprove?: number | null;
  isRejected?: number | null;
  fallbackLabel?: string;
}): AttendanceStatusBadgeVisual {
  const rawStatus = params.status?.trim() || '';
  const upperStatus = rawStatus.toUpperCase();
  const colorUpper = params.color?.trim().toUpperCase() || '';

  const rejected =
    Number(params.isRejected ?? 0) === 1 ||
    upperStatus.includes('DITOLAK') ||
    upperStatus.includes('TIDAK SAH');

  if (rejected) {
    return {
      label: rawStatus || 'Ditolak (Absen Tidak Sah)',
      background: '#FEE2E2',
      color: '#B91C1C',
      tone: 'rejected',
      isRejected: true,
      isPendingVerification: false,
    };
  }

  const pending =
    (params.isApprove !== undefined && params.isApprove !== null && Number(params.isApprove) === 0) ||
    colorUpper === 'F2994A' ||
    upperStatus.includes('MENUNGGU VERIFIKASI');

  if (pending) {
    return {
      label: rawStatus || 'Menunggu Verifikasi',
      background: '#FEF3C7',
      color: '#B45309',
      tone: 'pending',
      isRejected: false,
      isPendingVerification: true,
    };
  }

  if (
    colorUpper === 'EB5757' ||
    upperStatus.includes('TIDAK') ||
    upperStatus.includes('ALPA') ||
    upperStatus.includes('TERLAMBAT') ||
    upperStatus.includes('PULANG CPT') ||
    upperStatus.includes('PULANG CEPAT')
  ) {
    return {
      label: rawStatus || params.fallbackLabel || '-',
      background: '#FEE2E2',
      color: '#DC2626',
      tone: 'danger',
      isRejected: false,
      isPendingVerification: false,
    };
  }

  if (!rawStatus) {
    return {
      label: params.fallbackLabel || '-',
      background: '#F1F5F9',
      color: '#475569',
      tone: 'neutral',
      isRejected: false,
      isPendingVerification: false,
    };
  }

  return {
    label: rawStatus,
    background: '#DCFCE7',
    color: '#15803D',
    tone: 'approved',
    isRejected: false,
    isPendingVerification: false,
  };
}
