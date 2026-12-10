import { GeoFix, RuleLocation } from '../types/api';

const EARTH_RADIUS_M = 6371000;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in meters.
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export function formatDistanceMeters(meters: number | null | undefined): string {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) {
    return '-';
  }
  const rounded = Math.max(0, Math.round(meters));
  if (rounded < 1000) {
    return `${rounded} m`;
  }
  const km = (rounded / 1000).toFixed(1).replace('.', ',');
  return `${km} km`;
}

export interface EvaluatedOffice {
  office: RuleLocation;
  offId: string;
  offName: string;
  radiusMeters: number;
  distanceMeters: number | null;
  isWithinRadius: boolean;
  isMain: boolean;
}

export interface EvaluatedLocation {
  isWithinRadius: boolean;
  totalOffices: number;
  nearestOffice: RuleLocation | null;
  nearestDistanceMeters: number | null;
  matchedOffice: RuleLocation | null;
  mainOffice: EvaluatedOffice | null;
  evaluatedOffices: EvaluatedOffice[];
}

export function listPermittedOffices(locations: RuleLocation[] = []): EvaluatedOffice[] {
  return locations.map((loc) => ({
    office: loc,
    offId: String(loc.off_id ?? ''),
    offName: loc.off_name?.trim() || 'Kantor',
    radiusMeters: Math.max(0, Number(loc.radius ?? 0) || 0),
    distanceMeters: null,
    isWithinRadius: false,
    isMain: Number(loc.is_main ?? 0) === 1,
  }));
}

export function evaluateGeofence(
  lat: number,
  lon: number,
  locations: RuleLocation[] = []
): EvaluatedLocation {
  if (!locations.length) {
    return {
      isWithinRadius: false,
      totalOffices: 0,
      nearestOffice: null,
      nearestDistanceMeters: null,
      matchedOffice: null,
      mainOffice: null,
      evaluatedOffices: [],
    };
  }

  const evaluatedOffices: EvaluatedOffice[] = [];

  for (const loc of locations) {
    const offLat = Number(loc.latitude);
    const offLon = Number(loc.longitude);
    const radius = Math.max(0, Number(loc.radius ?? 0) || 0);
    if (Number.isNaN(offLat) || Number.isNaN(offLon)) continue;

    const rawDist = haversineDistanceMeters(lat, lon, offLat, offLon);
    const distanceMeters = Math.round(rawDist);
    const isWithinRadius = radius > 0 && rawDist <= radius;
    const isMain = Number(loc.is_main ?? 0) === 1;

    evaluatedOffices.push({
      office: loc,
      offId: String(loc.off_id ?? ''),
      offName: loc.off_name?.trim() || 'Kantor',
      radiusMeters: radius,
      distanceMeters,
      isWithinRadius,
      isMain,
    });
  }

  // Sort nearest-first; if exact distance tie, prefer main office
  evaluatedOffices.sort((a, b) => {
    const da = a.distanceMeters ?? Infinity;
    const db = b.distanceMeters ?? Infinity;
    if (da !== db) return da - db;
    return Number(b.isMain) - Number(a.isMain);
  });

  const nearestEntry = evaluatedOffices[0] ?? null;
  const matchedEntry = evaluatedOffices.find((entry) => entry.isWithinRadius) ?? null;
  const mainOffice = evaluatedOffices.find((entry) => entry.isMain) ?? null;

  return {
    isWithinRadius: matchedEntry !== null,
    totalOffices: evaluatedOffices.length,
    nearestOffice: nearestEntry?.office ?? null,
    nearestDistanceMeters: nearestEntry?.distanceMeters ?? null,
    matchedOffice: matchedEntry?.office ?? null,
    mainOffice,
    evaluatedOffices,
  };
}

export async function getCurrentGeoFix(options?: {
  timeoutMs?: number;
  enableHighAccuracy?: boolean;
}): Promise<GeoFix> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Browser tidak mendukung layanan lokasi (GPS).');
  }

  return new Promise<GeoFix>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? 0,
          altitude: pos.coords.altitude ?? null,
          altitudeAccuracy: pos.coords.altitudeAccuracy ?? null,
          heading: pos.coords.heading ?? null,
          headingAccuracy: null,
          speed: pos.coords.speed ?? null,
          speedAccuracy: null,
          timestamp: Math.round(pos.timestamp || Date.now()),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Izin akses lokasi (GPS) ditolak. Mohon aktifkan izin lokasi di browser Anda.'));
          return;
        }
        if (err.code === err.TIMEOUT) {
          reject(new Error('Waktu pencarian lokasi GPS habis. Pastikan GPS aktif dan coba lagi.'));
          return;
        }
        reject(new Error('Gagal mendapatkan koordinat lokasi saat ini. Pastikan GPS aktif.'));
      },
      {
        enableHighAccuracy: options?.enableHighAccuracy ?? true,
        timeout: options?.timeoutMs ?? 15000,
        maximumAge: 0,
      }
    );
  });
}
