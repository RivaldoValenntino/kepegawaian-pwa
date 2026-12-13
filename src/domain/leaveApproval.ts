import { ApiErrorTone, VerifikasiPengajuanItem } from '../types/api';

export type LeaveBadgeTone = 'approved' | 'rejected' | 'pending';
export type ApprovalStepTone = 'approved' | 'rejected' | 'skipped' | 'in_progress' | 'pending';

export interface LeaveStatusVisual {
  label: string;
  tone: LeaveBadgeTone;
  background: string;
  color: string;
}

export interface LeaveApprovalSource {
  approved_1?: string | null;
  approved_2?: string | null;
  approved_3?: string | null;
  approve_1?: number | null;
  approve_1_dt?: string | null;
  approve_1_user?: string | null;
  approve_1_nama?: string | null;
  approve_2?: number | null;
  approve_2_dt?: string | null;
  approve_2_user?: string | null;
  approve_2_nama?: string | null;
  approve_3?: number | null;
  approve_3_dt?: string | null;
  approve_3_user?: string | null;
  approve_3_nama?: string | null;
  catatan_1?: string | null;
  catatan_2?: string | null;
  catatan_3?: string | null;
}

export interface LeaveApprovalStep {
  level: 3 | 2 | 1;
  shortLabel: 'Asmen' | 'Manajer' | 'SDM';
  shortStatus: string;
  title: string;
  text: string;
  note?: string | null;
  tone: ApprovalStepTone;
}

/**
 * Resolves unified badge colors for applicant and approver leave status labels.
 * Supports `"Diterima"`, `"Disetujui"`, `"Ditolak"`, `"Menunggu"`, and numeric status codes.
 */
export function resolveLeaveStatusVisual(
  statusLabel?: string | null,
  statusCode?: number | string | null
): LeaveStatusVisual {
  const rawLabel = (statusLabel ?? '').trim();
  const normalizedCode =
    statusCode === null || statusCode === undefined ? '' : String(statusCode).trim().toLowerCase();
  const lower = (rawLabel || normalizedCode).toLowerCase();

  if (lower.includes('tolak') || normalizedCode === '2') {
    return {
      label: rawLabel || 'Ditolak',
      tone: 'rejected',
      background: '#FEE2E2',
      color: '#DC2626',
    };
  }

  if (lower.includes('terima') || lower.includes('setuju') || normalizedCode === '1') {
    return {
      label: rawLabel || 'Diterima',
      tone: 'approved',
      background: '#DCFCE7',
      color: '#15803D',
    };
  }

  return {
    label: rawLabel || 'Menunggu',
    tone: 'pending',
    background: '#FEF3C7',
    color: '#B45309',
  };
}

/**
 * Enhances a pending badge label with progress ratio like `"Menunggu (2/3)"` when present in `statusRaw`.
 */
export function formatLeaveBadgeWithProgress(
  visual: LeaveStatusVisual,
  statusRaw?: number | string | null
): string {
  if (visual.tone !== 'pending' || statusRaw === null || statusRaw === undefined) {
    return visual.label;
  }
  const match = String(statusRaw).match(/(\d+\/\d+)/);
  if (!match || visual.label.includes(match[1])) {
    return visual.label;
  }
  return `${visual.label} (${match[1]})`;
}

function resolveShortStepStatus(tone: ApprovalStepTone, isSdm = false): string {
  switch (tone) {
    case 'approved':
      return isSdm ? 'Diproses' : 'Disetujui';
    case 'rejected':
      return 'Ditolak';
    case 'skipped':
      return 'Dilewati';
    case 'in_progress':
      return 'Diproses';
    default:
      return 'Menunggu';
  }
}

function resolveStepTone(decision: number | null | undefined, rawText: string): ApprovalStepTone {
  const lower = rawText.trim().toLowerCase();
  if (decision === 0 || lower.startsWith('ditolak')) {
    return 'rejected';
  }
  if (
    lower.includes('tidak memerlukan') ||
    lower.includes('berhalangan') ||
    lower.includes('dilewati')
  ) {
    return 'skipped';
  }
  if (
    decision === 1 ||
    lower.startsWith('disetujui') ||
    lower.startsWith('diproses ')
  ) {
    return 'approved';
  }
  if (lower.startsWith('sedang diproses')) {
    return 'in_progress';
  }
  return 'pending';
}

function formatFallbackStepText(
  role: string,
  decision: number | null | undefined,
  actor?: string | null,
  dt?: string | null,
  isSdm = false
): string {
  if (dt && decision === 0) {
    return `Ditolak ${role} oleh ${actor || '-'} pada ${dt}`;
  }
  if (dt && decision === 1) {
    return isSdm
      ? `Diproses ${role} oleh ${actor || '-'} pada ${dt}`
      : `Disetujui ${role} oleh ${actor || '-'} pada ${dt}`;
  }
  return isSdm ? `Menunggu Diproses ${role}` : `Menunggu Persetujuan ${role}`;
}

/**
 * Builds the ordered 3-level approval timeline matching backend `LeaveApprovalFormatter`:
 * Level 3 (Asisten Manajer) -> Level 2 (Manajer) -> Level 1 (SDM).
 */
export function buildLeaveApprovalSteps(item: LeaveApprovalSource): LeaveApprovalStep[] {
  const step3Text =
    item.approved_3?.trim() ||
    formatFallbackStepText(
      'Asisten Manajer',
      item.approve_3,
      item.approve_3_nama ?? item.approve_3_user,
      item.approve_3_dt
    );
  const step2Text =
    item.approved_2?.trim() ||
    formatFallbackStepText(
      'Manajer',
      item.approve_2,
      item.approve_2_nama ?? item.approve_2_user,
      item.approve_2_dt
    );
  const step1Text =
    item.approved_1?.trim() ||
    formatFallbackStepText(
      'SDM',
      item.approve_1,
      item.approve_1_nama ?? item.approve_1_user,
      item.approve_1_dt,
      true
    );

  const tone3 = resolveStepTone(item.approve_3, step3Text);
  const tone2 = resolveStepTone(item.approve_2, step2Text);
  const tone1 = resolveStepTone(item.approve_1, step1Text);

  return [
    {
      level: 3,
      shortLabel: 'Asmen',
      shortStatus: resolveShortStepStatus(tone3),
      title: 'Tahap 1 — Asisten Manajer',
      text: step3Text,
      note: item.catatan_3?.trim() || null,
      tone: tone3,
    },
    {
      level: 2,
      shortLabel: 'Manajer',
      shortStatus: resolveShortStepStatus(tone2),
      title: 'Tahap 2 — Manajer',
      text: step2Text,
      note: item.catatan_2?.trim() || null,
      tone: tone2,
    },
    {
      level: 1,
      shortLabel: 'SDM',
      shortStatus: resolveShortStepStatus(tone1, true),
      title: 'Tahap 3 — SDM',
      text: step1Text,
      note: item.catatan_1?.trim() || null,
      tone: tone1,
    },
  ];
}

/**
 * Produces a concise single-line summary of the active or latest approval stage for list cards.
 */
export function buildLeaveProgressSummary(
  source: LeaveApprovalSource & { approved_by?: string | null; approved_dt?: string | null },
  tone: LeaveBadgeTone
): string | null {
  const steps = buildLeaveApprovalSteps(source);
  const rejectedStep = steps.find((s) => s.tone === 'rejected');
  if (rejectedStep) {
    return `Ditolak pada tahap ${rejectedStep.shortLabel}`;
  }

  const approverSuffix = source.approved_by?.trim()
    ? `ACC terakhir: ${source.approved_by.trim()}${source.approved_dt ? ` (${source.approved_dt})` : ''}`
    : null;

  if (tone === 'approved') {
    return approverSuffix
      ? `Disetujui lengkap · ${approverSuffix}`
      : 'Seluruh tahap persetujuan selesai';
  }

  const sdmStep = steps.find((s) => s.level === 1);
  if (sdmStep?.tone === 'in_progress') {
    return approverSuffix
      ? `Tahap saat ini: Sedang Diproses SDM · ${approverSuffix}`
      : 'Tahap saat ini: Sedang Diproses SDM';
  }

  const nextPending = steps.find((s) => s.tone === 'pending');
  if (nextPending) {
    return approverSuffix
      ? `Tahap saat ini: ${nextPending.text} · ${approverSuffix}`
      : `Tahap saat ini: ${nextPending.text}`;
  }

  return approverSuffix;
}

/**
 * Checks whether the current approver can revoke (`unverify`) their decision on an item.
 */
export function getUnverifyEligibility(
  item: Pick<
    VerifikasiPengajuanItem,
    'state_button' | 'is_final_approved' | 'approval_level' | 'approve_1' | 'approve_2' | 'approve_3'
  >
): { canUnverify: boolean; lockedReason: string | null } {
  if (item.state_button !== 1) {
    return { canUnverify: false, lockedReason: null };
  }

  if (item.is_final_approved === 1) {
    return {
      canUnverify: false,
      lockedReason: 'Keputusan sudah final diproses oleh SDM.',
    };
  }

  if (item.approval_level === 3) {
    if (item.approve_3 !== null && item.approve_3 !== undefined) {
      if (
        (item.approve_2 === null || item.approve_2 === undefined) &&
        (item.approve_1 === null || item.approve_1 === undefined)
      ) {
        return { canUnverify: true, lockedReason: null };
      }
      return {
        canUnverify: false,
        lockedReason: 'Keputusan Asisten Manajer terkunci karena sudah diproses Manajer atau SDM.',
      };
    }
    return { canUnverify: false, lockedReason: null };
  }

  if (item.approval_level === 2 && item.approve_2 !== null && item.approve_2 !== undefined) {
    if (item.approve_1 === null || item.approve_1 === undefined) {
      return { canUnverify: true, lockedReason: null };
    }
    return {
      canUnverify: false,
      lockedReason: 'Keputusan Manajer terkunci karena sudah diproses SDM.',
    };
  }

  return { canUnverify: false, lockedReason: null };
}

/**
 * Maps backend `reason` and `type` codes into clear Indonesian alert titles.
 */
export function resolveVerifikasiErrorHeader(reason?: string, type?: ApiErrorTone): string {
  switch (reason) {
    case 'WAITING_ASMAN':
      return 'Menunggu Persetujuan Asisten Manajer';
    case 'DECIDED_BY_MANAGER':
      return 'Sudah Diputuskan Manajer';
    case 'FINAL_REJECTED':
      return 'Pengajuan Sudah Ditolak';
    case 'LOCKED_BY_NEXT_LEVEL':
      return 'Pembatalan Terkunci';
    case 'LOCKED_BY_SDM':
      return 'Sudah Diproses SDM';
    default:
      if (type === 'warning') return 'Perhatian';
      if (type === 'info') return 'Informasi';
      return 'Proses Verifikasi Gagal';
  }
}
