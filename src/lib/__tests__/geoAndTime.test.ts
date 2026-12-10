import { describe, expect, it } from 'vitest';
import {
  evaluateGeofence,
  formatDistanceMeters,
  haversineDistanceMeters,
} from '../geo';
import {
  formatIndonesianShortDate,
  formatTimeNoSeconds,
  isMinutesInRange,
} from '../time';

describe('geo & time utilities', () => {
  it('computes Haversine distance accurately', () => {
    // Same point -> 0m
    expect(haversineDistanceMeters(-6.4797, 106.8249, -6.4797, 106.8249)).toBeCloseTo(0, 1);

    // ~111m per 0.001 deg latitude
    const d = haversineDistanceMeters(-6.4797, 106.8249, -6.4807, 106.8249);
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(120);
  });

  it('checks geofence across multiple offices, sorts nearest-first, and identifies main office', () => {
    const locations = [
      { off_id: 1, off_name: 'Pusat', latitude: -6.4797, longitude: 106.8249, radius: 45, is_main: 1 },
      { off_id: 2, off_name: 'Cabang Cibinong', latitude: -6.4900, longitude: 106.8350, radius: 150, is_main: 0 },
      { off_id: 3, off_name: 'Cabang Cileungsi', latitude: -6.4000, longitude: 106.9600, radius: 120, is_main: 0 },
    ];

    const inside = evaluateGeofence(-6.4898, 106.8350, locations);
    expect(inside.isWithinRadius).toBe(true);
    expect(inside.totalOffices).toBe(3);
    expect(inside.matchedOffice?.off_name).toBe('Cabang Cibinong');
    expect(inside.nearestOffice?.off_name).toBe('Cabang Cibinong');
    expect(inside.mainOffice?.offName).toBe('Pusat');
    expect(inside.evaluatedOffices.map((o) => o.offName)).toEqual([
      'Cabang Cibinong',
      'Pusat',
      'Cabang Cileungsi',
    ]);

    const outside = evaluateGeofence(-6.6000, 106.8000, locations);
    expect(outside.isWithinRadius).toBe(false);
    expect(outside.matchedOffice).toBeNull();
    expect(outside.nearestOffice?.off_name).toBe('Cabang Cibinong');
    expect(outside.mainOffice?.offName).toBe('Pusat');
    expect(outside.nearestDistanceMeters).toBeGreaterThan(10000);

    expect(formatDistanceMeters(42)).toBe('42 m');
    expect(formatDistanceMeters(103730)).toBe('103,7 km');
  });

  it('handles midnight-wrap time windows and time formatting', () => {
    expect(isMinutesInRange(23 * 60 + 30, '22:00:00', '02:00:00')).toBe(true);
    expect(isMinutesInRange(1 * 60 + 15, '22:00:00', '02:00:00')).toBe(true);
    expect(isMinutesInRange(12 * 60, '22:00:00', '02:00:00')).toBe(false);

    expect(formatTimeNoSeconds('07:35:19')).toBe('07:35');
    expect(formatTimeNoSeconds('00:00:00')).toBe('00:00');
    expect(formatTimeNoSeconds(null)).toBe('00:00');
    expect(formatIndonesianShortDate('2026-12-08')).toContain('Des 2026');
  });
});
