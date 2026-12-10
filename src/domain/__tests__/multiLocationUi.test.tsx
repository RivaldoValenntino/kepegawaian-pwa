// @vitest-environment jsdom
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocationSummaryBanner } from '../../components/LocationSummaryBanner';
import { LocationListModal } from '../../components/LocationListModal';
import { evaluateGeofence } from '../../lib/geo';
import { AbsensiRulesData, GeoFix } from '../../types/api';

vi.mock('@ionic/react', async () => {
  const actual = await vi.importActual<typeof import('@ionic/react')>('@ionic/react');
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen?: boolean; children?: React.ReactNode }) =>
      isOpen ? <div data-testid="ion-modal-mock">{children}</div> : null,
  };
});

const makeRules = (): AbsensiRulesData => ({
  is_shift: 0,
  tanggal: '2026-12-08',
  is_absenluar: 1,
  is_already_in: 0,
  is_already_out: 0,
  is_already_lembur_in: 0,
  is_already_lembur_out: 0,
  locations: [
    { off_id: '1', off_name: 'Pusat', latitude: -6.4819, longitude: 106.817, radius: 45, is_main: 1 },
    { off_id: '2', off_name: 'Cabang Cibinong', latitude: -6.4900, longitude: 106.835, radius: 150, is_main: 0 },
    { off_id: '3', off_name: 'Cabang Ciawi', latitude: -6.6500, longitude: 106.850, radius: 100, is_main: 0 },
  ],
});

const makeGeo = (lat: number, lon: number): GeoFix => ({
  latitude: lat,
  longitude: lon,
  accuracy: 12,
  altitude: null,
  altitudeAccuracy: null,
  heading: null,
  headingAccuracy: null,
  speed: null,
  speedAccuracy: null,
  timestamp: Date.now(),
});

describe('Multi-location summary banner and modal', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows matched nearest branch and identifies Kantor Utama separately when user has multiple offices', () => {
    const rules = makeRules();
    const fix = makeGeo(-6.4900, 106.8350); // right at Cabang Cibinong
    const evalRes = evaluateGeofence(fix.latitude, fix.longitude, rules.locations);

    const { container } = render(
      <LocationSummaryBanner
        rules={rules}
        geoFix={fix}
        locationEval={evalRes}
        geoError={null}
        onRetryLocation={vi.fn()}
      />
    );

    const text = container.textContent || '';
    expect(text).toContain('Dalam radius Cabang Cibinong');
    expect(text).toContain('Kantor Utama: Pusat');
    expect(text).toContain('3 Lokasi');
  });

  it('shows nearest office and Kantor Utama when user is outside all permitted offices', () => {
    const rules = makeRules();
    const fix = makeGeo(-6.6000, 106.8000);
    const evalRes = evaluateGeofence(fix.latitude, fix.longitude, rules.locations);

    const { container } = render(
      <LocationSummaryBanner
        rules={rules}
        geoFix={fix}
        locationEval={evalRes}
        geoError={null}
        onRetryLocation={vi.fn()}
      />
    );

    const text = container.textContent || '';
    expect(text).toContain('Di luar 3 area · Terdekat: Cabang Ciawi');
    expect(text).toContain('Kantor Utama: Pusat');
    expect(text).toContain('3 Lokasi');
    expect(text).toContain('Diizinkan presensi di luar kantor');
  });

  it('shows API outside-office message on home banner when is_absenluar=1 and hides permission badge when 0', () => {
    const fix = makeGeo(-6.6000, 106.8000);
    const rulesAllowed: AbsensiRulesData = {
      ...makeRules(),
      is_absenluar: 1,
      message_isabsenluar: 'Anda diizinkan melakukan absen di luar kantor.',
    };
    const evalAllowed = evaluateGeofence(fix.latitude, fix.longitude, rulesAllowed.locations);

    const allowedView = render(
      <LocationSummaryBanner
        rules={rulesAllowed}
        geoFix={fix}
        locationEval={evalAllowed}
        geoError={null}
        onRetryLocation={vi.fn()}
      />
    );
    expect(allowedView.container.textContent).toContain('Diizinkan presensi di luar kantor');
    expect(allowedView.container.textContent).toContain('Anda diizinkan melakukan absen di luar kantor.');
    cleanup();

    const rulesStrict: AbsensiRulesData = {
      ...makeRules(),
      is_absenluar: 0,
      message_isabsenluar: '',
    };
    const strictView = render(
      <LocationSummaryBanner
        rules={rulesStrict}
        geoFix={fix}
        locationEval={evaluateGeofence(fix.latitude, fix.longitude, rulesStrict.locations)}
        geoError={null}
        onRetryLocation={vi.fn()}
      />
    );
    expect(strictView.container.textContent).not.toContain('Diizinkan presensi di luar kantor');
  });

  it('renders ordered offices in LocationListModal with Kantor Utama and Terdekat dari Anda badges', () => {
    const rules = makeRules();
    const fix = makeGeo(-6.4900, 106.8350);
    const evalRes = evaluateGeofence(fix.latitude, fix.longitude, rules.locations);

    const { container } = render(
      <LocationListModal
        isOpen={true}
        onDismiss={vi.fn()}
        rules={rules}
        geoFix={fix}
        locationEval={evalRes}
      />
    );

    const text = container.textContent || '';
    expect(text).toContain('Lokasi Diizinkan (3 Kantor)');
    expect(text).toContain('Kantor Utama');
    expect(text).toContain('Terdekat dari Anda');
    expect(text).toContain('Dalam Radius');
    expect(text).toContain('Di Luar Radius');
  });
});
