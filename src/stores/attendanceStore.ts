import { create } from 'zustand';
import {
  AbsensiRulesData,
  AbsentInformationResponse,
  AbsenUploadResult,
  GeoFix,
  PengumumanItem,
  RekapKehadiranData,
} from '../types/api';
import {
  computeServerClockOffsetMs,
  formatPeriodYYYYMM,
  getWibComponents,
} from '../lib/time';
import {
  evaluateGeofence,
  EvaluatedLocation,
  getCurrentGeoFix,
} from '../lib/geo';
import {
  AttendanceTodayStatus,
  deriveTodayStatus,
} from '../domain/attendanceEvaluator';
import {
  fetchAbsensiRules,
  fetchAbsentInformation,
} from '../services/attendanceService';
import { fetchRekapKehadiran } from '../services/historyService';
import { fetchDashboardInfoPerusahaan } from '../services/menuService';
import { fetchUnreadNotificationCount } from '../services/notificationService';
import { useAuthStore } from './authStore';

interface AttendanceState {
  rules: AbsensiRulesData | null;
  info: AbsentInformationResponse | null;
  infoVersion: number;
  todayStatus: AttendanceTodayStatus | null;
  rekapKehadiran: RekapKehadiranData | null;
  rekapLoading: boolean;
  announcements: PengumumanItem[] | null;
  unreadNotifCount: number;
  geoFix: GeoFix | null;
  locationEval: EvaluatedLocation | null;
  geoError: string | null;
  clockOffsetMs: number;
  isLoading: boolean;
  isRefreshing: boolean;
  isInfoRefreshing: boolean;
  errorMessage: string | null;
  lastUploadResult: AbsenUploadResult | null;

  loadInitial: () => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshLocation: () => Promise<GeoFix | null>;
  refreshRulesOnly: () => Promise<AbsensiRulesData | null>;
  refreshInfoOnly: () => Promise<AbsentInformationResponse | null>;
  refreshRekapOnly: () => Promise<RekapKehadiranData | null>;
  refreshNotificationsCount: () => Promise<number>;
  setUnreadNotifCount: (count: number) => void;
  setLastUploadResult: (result: AbsenUploadResult | null) => void;
  reset: () => void;
}

let inFlightInfoPromise: Promise<AbsentInformationResponse | null> | null = null;

function resolveCurrentPeriode(rules?: AbsensiRulesData | null, offsetMs = 0): string {
  const tgl = rules?.tanggal?.trim();
  const match = tgl?.match(/^(\d{4})-(\d{2})/);
  if (match) {
    return `${match[1]}${match[2]}`;
  }
  const wib = getWibComponents(new Date(Date.now() + offsetMs));
  return formatPeriodYYYYMM(wib.year, wib.month);
}

function syncAuthFromAbsentInfo(info: AbsentInformationResponse | null): void {
  if (!info) return;
  const auth = useAuthStore.getState();
  if (info.token) {
    auth.updateToken(info.token);
  }
  auth.updateUser({
    name: info.name,
    nup: info.nup,
    position: info.position,
    office: info.office,
    department: info.department,
    ...(info.emp_photo ? { emp_photo: info.emp_photo } : {}),
  });
}

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  rules: null,
  info: null,
  infoVersion: 0,
  todayStatus: null,
  rekapKehadiran: null,
  rekapLoading: false,
  announcements: null,
  unreadNotifCount: 0,
  geoFix: null,
  locationEval: null,
  geoError: null,
  clockOffsetMs: 0,
  isLoading: false,
  isRefreshing: false,
  isInfoRefreshing: false,
  errorMessage: null,
  lastUploadResult: null,

  setLastUploadResult: (result) => set({ lastUploadResult: result }),
  setUnreadNotifCount: (count) => set({ unreadNotifCount: Math.max(0, count) }),

  reset: () => {
    inFlightInfoPromise = null;
    set({
      rules: null,
      info: null,
      infoVersion: 0,
      todayStatus: null,
      rekapKehadiran: null,
      rekapLoading: false,
      announcements: null,
      unreadNotifCount: 0,
      geoFix: null,
      locationEval: null,
      geoError: null,
      clockOffsetMs: 0,
      isLoading: false,
      isRefreshing: false,
      isInfoRefreshing: false,
      errorMessage: null,
      lastUploadResult: null,
    });
  },

  refreshLocation: async () => {
    try {
      const fix = await getCurrentGeoFix({ timeoutMs: 15000, enableHighAccuracy: true });
      const rules = get().rules;
      const evaluated = evaluateGeofence(fix.latitude, fix.longitude, rules?.locations ?? []);
      set({ geoFix: fix, locationEval: evaluated, geoError: null });
      return fix;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membaca GPS.';
      set({ geoError: message });
      return null;
    }
  },

  refreshRulesOnly: async () => {
    try {
      const rules = await fetchAbsensiRules();
      const info = get().info;
      const fix = get().geoFix;
      const offset = computeServerClockOffsetMs(rules.waktu_sekarang, rules.tanggal);
      const evaluated = fix
        ? evaluateGeofence(fix.latitude, fix.longitude, rules.locations ?? [])
        : get().locationEval;
      set({
        rules,
        todayStatus: deriveTodayStatus(info, rules),
        clockOffsetMs: offset,
        locationEval: evaluated,
      });
      return rules;
    } catch {
      return get().rules;
    }
  },

  refreshInfoOnly: async () => {
    if (inFlightInfoPromise) {
      return inFlightInfoPromise;
    }

    set({ isInfoRefreshing: true });
    inFlightInfoPromise = fetchAbsentInformation()
      .then((freshInfo) => {
        syncAuthFromAbsentInfo(freshInfo);
        const rules = get().rules;
        set((state) => ({
          info: freshInfo,
          infoVersion: state.infoVersion + 1,
          todayStatus: deriveTodayStatus(freshInfo, rules),
          isInfoRefreshing: false,
        }));
        return freshInfo;
      })
      .catch(() => {
        set({ isInfoRefreshing: false });
        return get().info;
      })
      .finally(() => {
        inFlightInfoPromise = null;
      });

    return inFlightInfoPromise;
  },

  refreshRekapOnly: async () => {
    set({ rekapLoading: true });
    try {
      const periode = resolveCurrentPeriode(get().rules, get().clockOffsetMs);
      const rekap = await fetchRekapKehadiran(periode);
      set({ rekapKehadiran: rekap, rekapLoading: false });
      return rekap;
    } catch {
      set({ rekapLoading: false });
      return get().rekapKehadiran;
    }
  },

  refreshNotificationsCount: async () => {
    const count = await fetchUnreadNotificationCount();
    set({ unreadNotifCount: count });
    return count;
  },

  loadInitial: async () => {
    if (get().isLoading) return;
    set((state) => ({
      isLoading: true,
      rekapLoading: state.rekapKehadiran === null,
      errorMessage: null,
    }));

    try {
      const initialPeriode = resolveCurrentPeriode(get().rules, get().clockOffsetMs);
      const [rulesRes, infoRes, geoRes, rekapRes, infoPerusahaanRes, unreadRes] =
        await Promise.allSettled([
          fetchAbsensiRules(),
          fetchAbsentInformation(),
          getCurrentGeoFix({ timeoutMs: 15000, enableHighAccuracy: true }),
          fetchRekapKehadiran(initialPeriode),
          fetchDashboardInfoPerusahaan(),
          fetchUnreadNotificationCount(),
        ]);

      const rules = rulesRes.status === 'fulfilled' ? rulesRes.value : get().rules;
      const freshInfo = infoRes.status === 'fulfilled' ? infoRes.value : null;
      const info = freshInfo ?? get().info;
      const geoFix = geoRes.status === 'fulfilled' ? geoRes.value : get().geoFix;
      const geoError =
        geoRes.status === 'rejected'
          ? geoRes.reason instanceof Error
            ? geoRes.reason.message
            : 'Gagal memperoleh lokasi GPS.'
          : null;

      if (freshInfo) {
        syncAuthFromAbsentInfo(freshInfo);
      }

      const errMessages: string[] = [];
      if (rulesRes.status === 'rejected') {
        errMessages.push(
          rulesRes.reason instanceof Error ? rulesRes.reason.message : 'Gagal memuat aturan.'
        );
      }
      if (infoRes.status === 'rejected') {
        errMessages.push(
          infoRes.reason instanceof Error ? infoRes.reason.message : 'Gagal memuat status.'
        );
      }

      const clockOffsetMs = rules
        ? computeServerClockOffsetMs(rules.waktu_sekarang, rules.tanggal)
        : get().clockOffsetMs;

      const locationEval =
        geoFix && rules
          ? evaluateGeofence(geoFix.latitude, geoFix.longitude, rules.locations ?? [])
          : get().locationEval;

      const serverPeriode = resolveCurrentPeriode(rules, clockOffsetMs);
      let rekapKehadiran =
        rekapRes.status === 'fulfilled' ? rekapRes.value : get().rekapKehadiran;
      if (rules && serverPeriode !== initialPeriode) {
        try {
          rekapKehadiran = await fetchRekapKehadiran(serverPeriode);
        } catch {
          // Pertahankan hasil sebelumnya
        }
      }

      const announcements =
        infoPerusahaanRes.status === 'fulfilled'
          ? infoPerusahaanRes.value
          : get().announcements ?? [];

      const unreadNotifCount =
        unreadRes.status === 'fulfilled' ? unreadRes.value : get().unreadNotifCount;

      set((state) => ({
        rules,
        info,
        infoVersion: freshInfo ? state.infoVersion + 1 : state.infoVersion,
        todayStatus: deriveTodayStatus(info, rules),
        rekapKehadiran,
        rekapLoading: false,
        announcements,
        unreadNotifCount,
        geoFix,
        locationEval,
        geoError,
        clockOffsetMs,
        isLoading: false,
        errorMessage: errMessages.length ? errMessages[0] : null,
      }));
    } catch (err) {
      set({
        isLoading: false,
        rekapLoading: false,
        errorMessage: err instanceof Error ? err.message : 'Gagal memuat data presensi.',
      });
    }
  },

  refreshAll: async () => {
    if (get().isRefreshing) return;
    set({ isRefreshing: true, errorMessage: null });
    try {
      const initialPeriode = resolveCurrentPeriode(get().rules, get().clockOffsetMs);
      const [rulesRes, infoRes, geoRes, rekapRes, infoPerusahaanRes, unreadRes] =
        await Promise.allSettled([
          fetchAbsensiRules(),
          fetchAbsentInformation(),
          getCurrentGeoFix({ timeoutMs: 15000, enableHighAccuracy: true }),
          fetchRekapKehadiran(initialPeriode),
          fetchDashboardInfoPerusahaan(),
          fetchUnreadNotificationCount(),
        ]);

      const rules = rulesRes.status === 'fulfilled' ? rulesRes.value : get().rules;
      const freshInfo = infoRes.status === 'fulfilled' ? infoRes.value : null;
      const info = freshInfo ?? get().info;
      const geoFix = geoRes.status === 'fulfilled' ? geoRes.value : get().geoFix;
      const geoError =
        geoRes.status === 'rejected'
          ? geoRes.reason instanceof Error
            ? geoRes.reason.message
            : 'Gagal memperoleh lokasi GPS.'
          : get().geoFix
            ? null
            : 'Lokasi belum ditemukan.';

      if (freshInfo) {
        syncAuthFromAbsentInfo(freshInfo);
      }

      const clockOffsetMs = rules
        ? computeServerClockOffsetMs(rules.waktu_sekarang, rules.tanggal)
        : get().clockOffsetMs;

      const locationEval =
        geoFix && rules
          ? evaluateGeofence(geoFix.latitude, geoFix.longitude, rules.locations ?? [])
          : get().locationEval;

      const serverPeriode = resolveCurrentPeriode(rules, clockOffsetMs);
      let rekapKehadiran =
        rekapRes.status === 'fulfilled' ? rekapRes.value : get().rekapKehadiran;
      if (rules && serverPeriode !== initialPeriode) {
        try {
          rekapKehadiran = await fetchRekapKehadiran(serverPeriode);
        } catch {
          // Pertahankan hasil sebelumnya
        }
      }

      const announcements =
        infoPerusahaanRes.status === 'fulfilled'
          ? infoPerusahaanRes.value
          : get().announcements ?? [];

      const unreadNotifCount =
        unreadRes.status === 'fulfilled' ? unreadRes.value : get().unreadNotifCount;

      set((state) => ({
        rules,
        info,
        infoVersion: freshInfo ? state.infoVersion + 1 : state.infoVersion,
        todayStatus: deriveTodayStatus(info, rules),
        rekapKehadiran,
        rekapLoading: false,
        announcements,
        unreadNotifCount,
        geoFix,
        locationEval,
        geoError,
        clockOffsetMs,
        isRefreshing: false,
        errorMessage:
          rulesRes.status === 'rejected'
            ? rulesRes.reason instanceof Error
              ? rulesRes.reason.message
              : 'Gagal memuat aturan.'
            : infoRes.status === 'rejected'
              ? infoRes.reason instanceof Error
                ? infoRes.reason.message
                : 'Gagal memuat informasi.'
              : null,
      }));
    } catch (err) {
      set({
        isRefreshing: false,
        rekapLoading: false,
        errorMessage: err instanceof Error ? err.message : 'Gagal memperbarui data.',
      });
    }
  },
}));
