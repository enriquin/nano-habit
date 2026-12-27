import app from '../../app.json';

import { compareVersions, releases, releasesSince } from '@/domain/releases';

const all = ['1.10.0', '1.9.0', '1.0.0'].map((version) => ({ version, changes: [version] }));
const since = (seen: string, current: string) => releasesSince(seen, current, 'android', all).map(({ version }) => version);

it('la versión de app.json tiene sus novedades escritas', () => {
  expect(releases[0].version).toBe(app.expo.version);
});

it('las novedades van de la más reciente a la más antigua y ninguna está vacía', () => {
  const versions = releases.map(({ version }) => version);
  expect(versions).toEqual([...versions].sort((a, b) => compareVersions(b, a)));
  expect(new Set(versions).size).toBe(versions.length);
  for (const { changes } of releases) {
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((change) => (typeof change === 'string' ? change : change.text).trim() !== '')).toBe(true);
  }
});

it('lo que es de una plataforma solo se lee en ella', () => {
  const mixed = [{ version: '1.1.0', changes: ['Para todos', { text: 'Solo Android', only: 'android' as const }] }];
  expect(releasesSince('1.0.0', '1.1.0', 'android', mixed)[0].changes).toEqual(['Para todos', 'Solo Android']);
  expect(releasesSince('1.0.0', '1.1.0', 'ios', mixed)[0].changes).toEqual(['Para todos']);
});

it('solo cuentan las versiones posteriores a la última vista', () => {
  expect(since('1.0.0', '1.10.0')).toEqual(['1.10.0', '1.9.0']);
  expect(since('1.9.0', '1.10.0')).toEqual(['1.10.0']);
  expect(since('1.10.0', '1.10.0')).toEqual([]);
  expect(since('1.0.0', '1.9.0')).toEqual(['1.9.0']);
  expect(since('1.10.0', '1.9.0')).toEqual([]);
});
